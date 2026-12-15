import type { Client, ExpenseCategory, OwnerAgreement, Payment, Reservation, Unit } from '../types/models';
import { unitCode } from './codes';
import type { Contract } from '../types/models';
import { commissionForPayment, commissionPctFor } from './schedule';
import { catLabel, expenseCategoryName } from '../services/payments';
import { isDeposit, isDepositSettlement, isDepositTransfer } from './analytics';
import { keyHolderFeeCharges } from './stays';

/* ============================================================
   OWNER STATEMENT BUILDER — shared by the Owner Statement page,
   the Owner Portal and the balance-sheet cross-check so every
   screen agrees on the same DR / CR movements.

   CR: collected rent / credits attributable to the owner
   DR: office commission on collected rent, owner-borne expenses,
       owner payouts (TRF), owner advances and the Key Holder Fee
       of key-holder agreements (office income, never owner income)
   Deposits and their settlements never touch the owner P&L.
   ============================================================ */

export interface StatementMovementRow {
  date: string;
  dueDate: string | null;
  receipt: string;
  type: string;
  unit: string;
  method: string;
  /** what kind of movement it is (Rent, Commission 10%, expense category, payout…) */
  movement: string;
  /** free description: notes + the linked reservation / contract reference */
  desc: string;
  dr: number;
  cr: number;
  balance: number | null;
  balanceSide: 'DR' | 'CR' | null;
  cls: 'green' | 'red' | 'amber' | 'blue';
}

export interface OwnerStatementTotals {
  totalIncome: number;
  totalExpense: number;
  commission: number;
  transferred: number;
  keyHolderFees: number;
  netBalance: number;
  depositsHeld: number;
}

export interface BuildOwnerStatementParams {
  payments: Payment[];
  units: Unit[];
  agreements: OwnerAgreement[];
  /** contracts (optional) — lets a contract-level commission % override the agreement/unit rate */
  contracts?: Contract[];
  /** reservations + clients (optional) — used to show the linked guest / stay in Description */
  reservations?: Reservation[];
  clients?: Client[];
  expenseCategories: ExpenseCategory[];
  /** unit ids in scope — empty array means "no units" */
  unitIds: string[];
  from?: string;
  to?: string;
  lang: 'ar' | 'en';
  t: (key: string) => string;
}

export function buildOwnerStatement(p: BuildOwnerStatementParams): { rows: StatementMovementRow[]; totals: OwnerStatementTotals } {
  const { payments, units, agreements, contracts = [], reservations = [], clients = [], expenseCategories, unitIds, from, to, lang, t } = p;
  const ids = new Set(unitIds);

  /** linked reservation / contract reference shown in the Description column */
  const linkRef = (pay: Payment): string => {
    const parts: string[] = [];
    const res = pay.reservationId ? reservations.find((r) => r.id === pay.reservationId) : undefined;
    if (res) {
      const guest = clients.find((c) => c.id === res.clientId)?.name || '';
      parts.push([guest, `${res.checkIn} → ${res.checkOut}`].filter(Boolean).join(' · '));
    }
    const con = pay.contractId ? contracts.find((c) => c.id === pay.contractId) : undefined;
    if (con) parts.push([con.contractNo, con.tenantName].filter(Boolean).join(' · '));
    return parts.join(' | ');
  };
  const descOf = (pay: Payment, fallback = ''): string => [pay.notes, linkRef(pay)].filter(Boolean).join(' — ') || fallback;

  const movs: {
    date: string; receipt: string; type: 'Income' | 'Commission' | 'Expense' | 'Transfer' | 'KeyHolderFee';
    unit: string; method: string; movement: string; desc: string; dr: number; cr: number; sortKey: string;
  }[] = [];

  payments.forEach((pay) => {
    if (from && pay.date < from) return;
    if (to && pay.date > to) return;
    // unit scope: a payment tagged to a unit outside the selection is not part
    // of this statement (owner-level movements without a unit stay visible)
    if (pay.unitId && unitIds.length && !ids.has(pay.unitId)) return;
    const u = pay.unitId ? units.find((x) => x.id === pay.unitId) : undefined;
    const code = u ? unitCode(u) : '—';

    // deposit custody movements never touch the owner P&L (held liability)
    if (isDeposit(pay) || isDepositSettlement(pay)) return;

    if (pay.type === 'income') {
      const cat = pay.category || 'Rent';
      if (cat === 'Commission') return; // office service income
      if (cat === 'Key Holder Fee') {
        // the owner paid a key-holder fee in cash → CR against the DR charges
        movs.push({
          date: pay.date, receipt: pay.receiptNo || '', type: 'KeyHolderFee', unit: code, method: pay.method || '',
          movement: t('keyHolderFeeCharged') + ' ✓', desc: descOf(pay), dr: 0, cr: Number(pay.amount || 0),
          sortKey: pay.date + '_5_' + (pay.receiptNo || ''),
        });
        return;
      }
      movs.push({
        date: pay.date, receipt: pay.receiptNo || '', type: 'Income', unit: code, method: pay.method || '',
        movement: catLabel(cat, t), desc: descOf(pay), dr: 0, cr: Number(pay.amount || 0),
        sortKey: pay.date + '_1_' + (pay.receiptNo || ''),
      });
      const con = pay.contractId ? contracts.find((x) => x.id === pay.contractId) : undefined;
      const comm = commissionForPayment(pay, u, con, agreements);
      if (comm > 0) {
        movs.push({
          date: pay.date, receipt: pay.receiptNo || '', type: 'Commission', unit: code, method: pay.method || '',
          movement: `${t('commissionI')} (${commissionPctFor(pay, u, con, agreements).toFixed(1)}%)`, desc: linkRef(pay), dr: comm, cr: 0,
          sortKey: pay.date + '_2_' + (pay.receiptNo || ''),
        });
      }
    } else if (pay.type === 'expense') {
      // payer routing: only owner-borne expenses reach the owner statement
      if (pay.payer && pay.payer !== 'owner') return;
      movs.push({
        date: pay.date, receipt: pay.receiptNo || '', type: 'Expense', unit: code, method: pay.method || '',
        movement: expenseCategoryName(pay, expenseCategories, lang), desc: descOf(pay), dr: Number(pay.amount || 0), cr: 0,
        sortKey: pay.date + '_3_' + (pay.receiptNo || ''),
      });
    } else if (pay.type === 'owner_share') {
      if (pay.category === 'Deposit') return; // deposit custody transfer — not a payout
      movs.push({
        date: pay.date, receipt: pay.receiptNo || '', type: 'Transfer', unit: code, method: pay.method || '',
        movement: catLabel(pay.category || 'Payout to Owner', t), desc: descOf(pay), dr: Number(pay.amount || 0), cr: 0,
        sortKey: pay.date + '_4_' + (pay.receiptNo || ''),
      });
    }
  });

  // Key Holder Fee — office income for key-holder agreements, posted as an
  // owner-borne management fee (DR) referenced to the agreement + unit
  keyHolderFeeCharges(agreements, units, unitIds, to || undefined).forEach((c) => {
    if (from && c.date && c.date < from) return;
    if (to && c.date && c.date > to) return;
    movs.push({
      date: c.date || to || '',
      receipt: c.agreementNo,
      type: 'KeyHolderFee',
      unit: c.unitCode,
      method: '',
      movement: t('keyHolderFeeCharged'),
      desc: `${c.unitCode} · ${c.agreementNo}`,
      dr: c.amount,
      cr: 0,
      sortKey: (c.date || '') + '_5_' + c.agreementId,
    });
  });

  movs.sort((a, b) => a.sortKey.localeCompare(b.sortKey));

  let run = 0;
  const rows: StatementMovementRow[] = movs.map((m) => {
    run += m.cr - m.dr;
    return {
      date: m.date,
      dueDate: null,
      receipt: m.receipt,
      type:
        m.type === 'Income'
          ? t('incomeT')
          : m.type === 'Commission'
            ? t('commissionI')
            : m.type === 'Transfer'
              ? t('payoutToOwner')
              : m.type === 'KeyHolderFee'
                ? t('keyHolderFeeCharged')
                : t('expense'),
      unit: m.unit,
      method: m.method,
      movement: m.movement,
      desc: m.desc,
      dr: m.dr,
      cr: m.cr,
      balance: run,
      balanceSide: run >= 0 ? 'CR' : 'DR',
      cls: m.cr > 0 ? 'green' : m.type === 'Commission' || m.type === 'KeyHolderFee' ? 'amber' : 'red',
    };
  });

  const sum = (k: 'Income' | 'Commission' | 'Expense' | 'Transfer' | 'KeyHolderFee') =>
    movs.filter((m) => m.type === k).reduce((a, m) => a + m.dr - m.cr, 0);
  const totalIncome = movs.filter((m) => m.type === 'Income').reduce((a, m) => a + m.cr, 0);
  const totalExpense = Math.abs(sum('Expense'));
  const commission = sum('Commission');
  const transferred = sum('Transfer');
  const keyHolderFees = sum('KeyHolderFee');
  const netBalance = totalIncome - totalExpense - commission - transferred - keyHolderFees;

  // deposits still held by the OFFICE for the units in scope
  let depositsHeld = 0;
  payments.forEach((pay) => {
    if (!pay.unitId || !ids.has(pay.unitId)) return;
    if (isDeposit(pay)) depositsHeld += Number(pay.amount || 0);
    else if (isDepositTransfer(pay)) depositsHeld -= Number(pay.amount || 0);
    else if (pay.type === 'expense' && (pay.category || '') === 'Deposit Refund') depositsHeld -= Number(pay.amount || 0);
  });

  return { rows, totals: { totalIncome, totalExpense, commission, transferred, keyHolderFees, netBalance, depositsHeld } };
}
