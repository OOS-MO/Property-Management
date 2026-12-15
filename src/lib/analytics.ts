import type { Client, Contract, ExpenseCategory, OwnerAgreement, Payment, Reservation, Unit } from '../types/models';
import { daysBetween, monthKey } from './format';
import { unitCode } from './codes';
import { markSchedulePaid, scheduleTotal } from './schedule';
import { commissionForPayment } from './schedule';
import { keyHolderFeeCharges } from './stays';

/* ============================================================
   ANALYTICS — single source of truth for Dashboard, Reports,
   Aging and the Client report. Every figure is derived from the
   same receipts (INC / EXP / TRF) used by the statements.

   Accounting rules (locked in Phase 1):
   · Deposit (income category "Deposit") is a held liability —
     never revenue, never owner income, never profit.
   · Net profit (cash basis) = income excl. deposits
                              − expenses − owner payouts (TRF)
   · Revenue (accrued) = rent schedule due in the period
                         + reservations checked in (not cancelled)
   · Outstanding = unpaid schedule installments + unpaid
                    reservations, bucketed by days overdue.
   ============================================================ */

export interface Period {
  from: string;
  to: string;
}

export type RangePreset = 'month' | '90' | 'year' | 'all';

export function monthStartISO(iso: string): string {
  return iso.slice(0, 7) + '-01';
}

function localISO(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function presetRange(kind: RangePreset, today: string): Period {
  if (kind === 'month') return { from: monthStartISO(today), to: today };
  if (kind === '90') {
    const d = new Date(today + 'T00:00:00');
    d.setDate(d.getDate() - 89);
    return { from: localISO(d), to: today };
  }
  if (kind === 'year') return { from: today.slice(0, 4) + '-01-01', to: today };
  return { from: '', to: today };
}

export function inPeriod(date: string, p: Period): boolean {
  if (p.from && date < p.from) return false;
  if (p.to && date > p.to) return false;
  return true;
}

export function isDeposit(p: Payment): boolean {
  return p.type === 'income' && (p.category || '') === 'Deposit';
}

/** expense/owner_share movements that SETTLE a held deposit liability
 *  (never an expense of the office, owner or tenant P&L) */
export function isDepositSettlement(p: Payment): boolean {
  if (p.type === 'expense') return (p.category || '') === 'Deposit Refund' || (p.category || '') === 'Deposit Applied';
  if (p.type === 'owner_share') return (p.category || '') === 'Deposit';
  return false;
}

/** custody transfer of a deposit from the Office to the Owner */
export function isDepositTransfer(p: Payment): boolean {
  return p.type === 'owner_share' && (p.category || '') === 'Deposit';
}

/** accounting entries without a cash movement (e.g. deposit applied to damages/arrears) */
export function isNonCashAdjustment(p: Payment): boolean {
  return (p.method || '') === 'Adjustment — No Cash';
}

export function isRentIncome(p: Payment): boolean {
  return p.type === 'income' && (p.category || 'Rent') === 'Rent';
}

export function incomeExclDeposit(p: Payment): boolean {
  return p.type === 'income' && !isDeposit(p);
}

/* ---------------- aging ---------------- */

export interface AgingEntry {
  key: string;
  kind: 'contract' | 'reservation';
  contractId?: string;
  reservationId?: string;
  unitId: string;
  unitCode: string;
  clientId?: string | null;
  tenantName: string;
  tenantPhone?: string;
  dueDate: string;
  amount: number; // outstanding
  paid: number;
  /** booked amount of the charge (installment / stay) */
  booked: number;
  /** Paid / Partial Pay / Unpaid — consistent with the Reservations Report */
  paymentStatus: 'paid' | 'partial' | 'unpaid';
  daysOverdue: number; // 0 when not yet due
  /** true when the charge is not yet due/billed as of the as-of date (future installment) */
  isFuture: boolean;
  lastPaymentDate?: string | null;
}

export interface AgingBuckets {
  current: number;
  d30: number;
  d60: number;
  d90: number;
  d120: number;
  future: number;
  currentCount: number;
  d30Count: number;
  d60Count: number;
  d90Count: number;
  d120Count: number;
  futureCount: number;
  total: number; // due total (current + overdue buckets, future excluded)
}

function emptyBuckets(): AgingBuckets {
  return { current: 0, d30: 0, d60: 0, d90: 0, d120: 0, future: 0, currentCount: 0, d30Count: 0, d60Count: 0, d90Count: 0, d120Count: 0, futureCount: 0, total: 0 };
}

export function bucketKey(days: number, isFuture?: boolean): 'current' | 'd30' | 'd60' | 'd90' | 'd120' | 'future' {
  if (isFuture) return 'future';
  if (days <= 0) return 'current';
  if (days <= 30) return 'd30';
  if (days <= 60) return 'd60';
  if (days <= 90) return 'd90';
  return 'd120';
}

/** every unpaid charge as of a date — contracts (schedule) + reservations */
export function buildAging(
  contracts: Contract[],
  reservations: Reservation[],
  payments: Payment[],
  units: Unit[],
  clients: Client[],
  asOf: string,
): AgingEntry[] {
  const byContract = new Map<string, Payment[]>();
  const byReservation = new Map<string, Payment[]>();
  payments.forEach((p) => {
    if (p.type !== 'income' || isDeposit(p)) {
      // deposit amounts applied to arrears also credit the schedule (non-cash)
      if (!(p.type === 'expense' && (p.category || '') === 'Deposit Applied')) return;
    }
    if (p.date > asOf) return;
    if (p.contractId) {
      const arr = byContract.get(p.contractId) || [];
      arr.push(p);
      byContract.set(p.contractId, arr);
    }
    if (p.reservationId) {
      const arr = byReservation.get(p.reservationId) || [];
      arr.push(p);
      byReservation.set(p.reservationId, arr);
    }
  });

  const out: AgingEntry[] = [];

  contracts.forEach((c) => {
    if (c.status === 'cancelled' || c.status === 'draft') return;
    const sched = markSchedulePaid(c, byContract.get(c.id) || []);
    const unit = units.find((u) => u.id === c.unitId);
    const pays = byContract.get(c.id) || [];
    const last = pays.length ? pays.slice().sort((a, b) => b.date.localeCompare(a.date))[0].date : null;
    sched.forEach((inst, idx) => {
      const unpaid = Number(inst.amount || 0) - Number(inst.paidAmount || 0);
      if (unpaid <= 0.005) return;
      // future unbilled installments are kept, but clearly separated:
      // they are never counted as due/overdue receivables.
      const isFuture = inst.dueDate > asOf;
      const booked = Number(inst.amount || 0);
      const paidAmt = Number(inst.paidAmount || 0);
      out.push({
        key: `contract:${c.id}:${idx}`,
        kind: 'contract',
        contractId: c.id,
        unitId: c.unitId,
        unitCode: unit ? unitCode(unit) : '—',
        clientId: c.clientId || null,
        tenantName: c.tenantName || unit?.ownerName || '—',
        tenantPhone: c.tenantPhone || unit?.ownerPhone || '',
        dueDate: inst.dueDate,
        amount: unpaid,
        paid: paidAmt,
        booked,
        paymentStatus: booked <= 0 ? 'paid' : paidAmt <= 0 ? 'unpaid' : paidAmt + 0.005 >= booked ? 'paid' : 'partial',
        daysOverdue: isFuture ? 0 : Math.max(0, daysBetween(inst.dueDate, asOf)),
        isFuture,
        lastPaymentDate: last,
      });
    });
  });

  reservations.forEach((r) => {
    if (r.status === 'cancelled') return;
    const paid = (byReservation.get(r.id) || []).reduce((a, p) => a + Number(p.amount || 0), 0);
    const bal = Number(r.total || 0) - paid;
    if (bal <= 0.005) return;
    const client = clients.find((x) => x.id === r.clientId);
    const booked = Number(r.total || 0);
    const pays = byReservation.get(r.id) || [];
    const last = pays.length ? pays.slice().sort((a, b) => b.date.localeCompare(a.date))[0].date : null;
    const isFuture = r.checkIn > asOf;
    out.push({
      key: `reservation:${r.id}`,
      kind: 'reservation',
      reservationId: r.id,
      unitId: r.unitId,
      unitCode: unitCode(units.find((u) => u.id === r.unitId)),
      clientId: r.clientId,
      tenantName: client?.name || '—',
      tenantPhone: client?.phone || '',
      dueDate: r.checkIn,
      amount: bal,
      paid,
      booked,
      paymentStatus: booked <= 0 ? 'paid' : paid <= 0 ? 'unpaid' : paid + 0.005 >= booked ? 'paid' : 'partial',
      daysOverdue: isFuture ? 0 : Math.max(0, daysBetween(r.checkIn, asOf)),
      isFuture,
      lastPaymentDate: last,
    });
  });

  return out.sort(
    (a, b) => Number(a.isFuture) - Number(b.isFuture) || b.daysOverdue - a.daysOverdue || a.dueDate.localeCompare(b.dueDate),
  );
}

export function agingBuckets(entries: AgingEntry[]): AgingBuckets {
  const b = emptyBuckets();
  entries.forEach((e) => {
    const k = bucketKey(e.daysOverdue, e.isFuture);
    b[k] += e.amount;
    b[(k + 'Count') as 'currentCount'] += 1;
    if (k !== 'future') b.total += e.amount;
  });
  return b;
}

/* ---------------- figures ---------------- */

export interface DashboardFigures {
  collectedRent: number;
  collectedCash: number; // income incl. deposits (physical cash in)
  revenueCash: number; // income excl. deposits
  expenses: number;
  payouts: number;
  commission: number;
  netProfit: number;
  accrued: number;
  outstanding: number;
  cashBalance: number; // as of `to`, incl. deposits held, net of withholding tax
  /** tax withheld by payers — a tax credit (asset) until offset */
  withholdingCredit: number;
  depositsHeld: number; // as of `to`
  activeContracts: number;
}

export function accruedInPeriod(contracts: Contract[], reservations: Reservation[], p: Period): number {
  let acc = 0;
  contracts.forEach((c) => {
    if (c.status === 'cancelled' || c.status === 'draft') return;
    (c.schedule || []).forEach((inst) => {
      if (inPeriod(inst.dueDate, p)) acc += Number(inst.amount || 0);
    });
  });
  reservations.forEach((r) => {
    if (r.status === 'cancelled') return;
    if (inPeriod(r.checkIn, p)) acc += Number(r.total || 0);
  });
  return acc;
}

export function figures(
  contracts: Contract[],
  reservations: Reservation[],
  payments: Payment[],
  units: Unit[],
  p: Period,
): DashboardFigures {
  let collectedRent = 0;
  let collectedCash = 0;
  let revenueCash = 0;
  let expenses = 0;
  let payouts = 0;
  let commission = 0;

  payments.forEach((pay) => {
    if (!inPeriod(pay.date, p)) return;
    const amt = Number(pay.amount || 0);
    if (pay.type === 'income') {
      collectedCash += amt;
      if (!isDeposit(pay)) revenueCash += amt;
      if (isRentIncome(pay)) {
        collectedRent += amt;
        const unit = pay.unitId ? units.find((u) => u.id === pay.unitId) : undefined;
        const con = pay.contractId ? contracts.find((c) => c.id === pay.contractId) : undefined;
        commission += commissionForPayment(pay, unit, con);
      } else if ((pay.category || '') === 'Commission') {
        commission += amt;
      }
    } else if (pay.type === 'expense') {
      // deposit settlements are liability movements, never expenses
      if (!isDepositSettlement(pay)) expenses += amt;
    } else if (pay.type === 'owner_share') {
      // deposit custody transfers are not owner-share payouts
      if (!isDepositTransfer(pay)) payouts += amt;
    }
  });

  const accrued = accruedInPeriod(contracts, reservations, p);
  const aging = buildAging(contracts, reservations, payments, units, [], p.to);
  const outstanding = aging.reduce((a, e) => a + e.amount, 0);
  // cash balance is point-in-time: every movement up to `to` (the cache
  // already holds exactly that range), deposits included as held cash.
  let cashIn = 0;
  let cashOut = 0;
  let depositsHeld = 0;
  let withholdingCredit = 0;
  payments.forEach((pay) => {
    const amt = Number(pay.amount || 0);
    // deposit liability = received − refunded − applied − handed to the owner
    if (isDeposit(pay)) depositsHeld += amt;
    else if (isDepositSettlement(pay) || isDepositTransfer(pay)) depositsHeld -= amt;
    // "Adjustment — No Cash" entries (e.g. deposit applied to damages) never move cash
    if (isNonCashAdjustment(pay)) return;
    if (pay.type === 'income') {
      cashIn += amt - Number(pay.withholdingAmount || 0); // cash received is net of tax withheld
      withholdingCredit += Number(pay.withholdingAmount || 0);
    } else cashOut += amt;
  });

  const activeContracts = contracts.filter((c) => c.status === 'active').length;

  return {
    collectedRent,
    collectedCash,
    revenueCash,
    expenses,
    payouts,
    commission,
    netProfit: revenueCash - expenses - payouts,
    accrued,
    outstanding,
    cashBalance: cashIn - cashOut,
    withholdingCredit,
    depositsHeld,
    activeContracts,
  };
}

/* ---------------- office account figures (Reports tab) ---------------- */

/** income categories that are the OFFICE's own revenue (not owner pass-through) */
// 'Key Holder Fee' receipts are NOT revenue: the monthly fee accrues as revenue and
// the receipt only settles it (see keyHolderFeeCharges)
const OFFICE_INCOME_CATS = ['Commission', 'Cleaning Fee', 'Other'];

export function isOfficeIncomeCat(cat: string): boolean {
  return OFFICE_INCOME_CATS.includes(cat);
}

export interface OfficeFigures {
  /** commissions computed on collected rent (unit commission %) */
  commissionOnRent: number;
  /** explicit Commission receipts */
  commissionReceipts: number;
  /** office fee income (Cleaning, Other) */
  feeIncome: number;
  /** Key Holder Fee receipts (cash collected from owners — settles the accrued fee) */
  keyHolderFeesCollected: number;
  /** Key Holder Fees configured on active key-holder agreements (accrued memo) */
  keyHolderFeesAccrued: number;
  /** monthly key-holder fees accrued in the period (part of office revenue) */
  keyHolderFeeIncome: number;
  officeRevenue: number;
  /** expenses charged to the Office account (payer = office) */
  officeExpenses: number;
  /** owner share payouts (pass-through of owner money — memo only) */
  ownerPayouts: number;
  /** rent collected on behalf of owners (pass-through — memo only) */
  passThroughRent: number;
  /** deposits held as liability (memo only, never revenue) */
  depositsHeld: number;
  officeNetProfit: number;
}

/** OFFICE ACCOUNT performance: only commissions, office fees and
 *  office-payer expenses. Rent collected for owners and tenant/owner-borne
 *  expenses are pass-throughs excluded from office performance. */
export function officeFigures(
  contracts: Contract[],
  payments: Payment[],
  units: Unit[],
  p: Period,
  agreements: OwnerAgreement[] = [],
): OfficeFigures {
  let commissionOnRent = 0;
  let commissionReceipts = 0;
  let feeIncome = 0;
  let keyHolderFeesCollected = 0;
  let officeExpenses = 0;
  let ownerPayouts = 0;
  let passThroughRent = 0;
  let depositsHeld = 0;

  payments.forEach((pay) => {
    const amt = Number(pay.amount || 0);
    if (pay.type === 'income') {
      if (isDeposit(pay)) {
        if (!p.to || pay.date <= p.to) depositsHeld += amt;
        return;
      }
      if (!inPeriod(pay.date, p)) return;
      const cat = pay.category || 'Rent';
      if (cat === 'Rent') {
        passThroughRent += amt;
        const unit = pay.unitId ? units.find((u) => u.id === pay.unitId) : undefined;
        const con = pay.contractId ? contracts.find((c) => c.id === pay.contractId) : undefined;
        commissionOnRent += commissionForPayment(pay, unit, con);
      } else if (cat === 'Commission') {
        commissionReceipts += amt;
      } else if (cat === 'Key Holder Fee') {
        // cash paid by the owner SETTLES the monthly fee (revenue is the accrual below)
        keyHolderFeesCollected += amt;
      } else {
        feeIncome += amt;
      }
    } else if (pay.type === 'expense') {
      if (isDepositSettlement(pay)) {
        if (!p.to || pay.date <= p.to) depositsHeld -= amt; // liability settlement
        return;
      }
      if (!inPeriod(pay.date, p)) return;
      if (pay.payer === 'office') officeExpenses += amt;
    } else if (pay.type === 'owner_share') {
      if (isDepositTransfer(pay)) {
        if (!p.to || pay.date <= p.to) depositsHeld -= amt;
        return;
      }
      if (!inPeriod(pay.date, p)) return;
      ownerPayouts += amt;
    }
  });

  // fixed MONTHLY key-holder fee accrues as office revenue month by month
  const keyHolderFeeIncome = keyHolderFeeCharges(agreements, units, undefined, p.to || undefined)
    .filter((c) => c.date && inPeriod(c.date, p))
    .reduce((a, c) => a + c.amount, 0);
  const officeRevenue = commissionOnRent + commissionReceipts + feeIncome + keyHolderFeeIncome;
  return {
    commissionOnRent,
    commissionReceipts,
    feeIncome,
    keyHolderFeesCollected,
    keyHolderFeesAccrued: keyHolderFeeIncome,
    keyHolderFeeIncome,
    officeRevenue,
    officeExpenses,
    ownerPayouts,
    passThroughRent,
    depositsHeld,
    officeNetProfit: officeRevenue - officeExpenses,
  };
}


/* ---------------- office share helpers ---------------- */

/** the office's (commission) share of an amount tied to a unit/contract */
export function officeShare(
  amount: number,
  unit: Unit | undefined,
  contract: Contract | undefined,
  date: string,
  agreements?: OwnerAgreement[],
): number {
  if (!unit && !contract) return 0;
  const fake = { amount, date, unitId: unit?.id || contract?.unitId || '', contractId: contract?.id, type: 'income', category: 'Rent' } as unknown as Payment;
  return commissionForPayment(fake, unit, contract, agreements);
}

/** receivables that belong to the OFFICE: the commission slice of unpaid rent */
export function officeReceivable(
  aging: AgingEntry[],
  units: Unit[],
  contracts: Contract[],
  agreements?: OwnerAgreement[],
): number {
  return aging.reduce((sum, e) => {
    if (e.isFuture) return sum; // not billed yet — not a receivable
    const unit = units.find((u) => u.id === e.unitId);
    const con = e.contractId ? contracts.find((c) => c.id === e.contractId) : undefined;
    return sum + officeShare(e.amount, unit, con, e.dueDate, agreements);
  }, 0);
}

/* ---------------- charts ---------------- */

export interface TrendPoint {
  key: string;
  label: string;
  accrued: number;
  collected: number;
  expenses: number;
}

export function cashTrend(contracts: Contract[], reservations: Reservation[], payments: Payment[], to: string, months = 6, units: Unit[] = [], agreements: OwnerAgreement[] = []): TrendPoint[] {
  const out: TrendPoint[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(to + 'T00:00:00');
    d.setDate(1);
    d.setMonth(d.getMonth() - i);
    const key = localISO(d).slice(0, 7);
    let accrued = 0;
    contracts.forEach((c) => {
      if (c.status === 'cancelled' || c.status === 'draft') return;
      (c.schedule || []).forEach((inst) => {
        if (monthKey(inst.dueDate) === key)
          accrued += officeShare(Number(inst.amount || 0), units.find((u) => u.id === c.unitId), c, inst.dueDate);
      });
    });
    reservations.forEach((r) => {
      if (r.status !== 'cancelled' && monthKey(r.checkIn) === key)
        accrued += officeShare(Number(r.total || 0), units.find((u) => u.id === r.unitId), undefined, r.checkIn);
    });
    let collected = 0;
    let expenses = 0;
    // monthly key-holder fee accrues as office revenue
    keyHolderFeeCharges(agreements, units, undefined, to).forEach((c) => {
      if (c.date && monthKey(c.date) === key) {
        accrued += c.amount;
        collected += c.amount;
      }
    });
    payments.forEach((p) => {
      if (monthKey(p.date) !== key) return;
      if (p.type === 'income' && !isDeposit(p)) {
        const cat = p.category || 'Rent';
        if (cat === 'Rent') {
          const con = p.contractId ? contracts.find((c) => c.id === p.contractId) : undefined;
          collected += commissionForPayment(p, p.unitId ? units.find((u) => u.id === p.unitId) : undefined, con);
        } else if (isOfficeIncomeCat(cat)) collected += Number(p.amount || 0);
      } else if (p.type === 'expense' && !isDepositSettlement(p) && p.payer === 'office') expenses += Number(p.amount || 0);
    });
    out.push({
      key,
      label: new Date(key + '-01T00:00:00').toLocaleDateString('en-GB', { month: 'short', year: '2-digit' }),
      accrued,
      collected,
      expenses,
    });
  }
  return out;
}

export interface UnitPerformanceRow {
  unit: Unit;
  code: string;
  accrued: number;
  collected: number;
  expenses: number;
  commission: number;
  profit: number;
  margin: number;
  outstanding: number;
  contracts: number;
}

export function unitPerformance(
  contracts: Contract[],
  reservations: Reservation[],
  payments: Payment[],
  units: Unit[],
  p: Period,
  agreements: OwnerAgreement[] = [],
): UnitPerformanceRow[] {
  const aging = buildAging(contracts, reservations, payments, units, [], p.to);
  return units
    .map((u) => {
      const cs = contracts.filter((c) => c.unitId === u.id);
      // OFFICE view per unit: commission + office fees − office-paid expenses
      let accrued = 0;
      cs.forEach((c) => {
        if (c.status === 'cancelled' || c.status === 'draft') return;
        (c.schedule || []).forEach((inst) => {
          if (inPeriod(inst.dueDate, p)) accrued += officeShare(Number(inst.amount || 0), u, c, inst.dueDate);
        });
      });
      reservations.forEach((r) => {
        if (r.unitId === u.id && r.status !== 'cancelled' && inPeriod(r.checkIn, p)) accrued += officeShare(Number(r.total || 0), u, undefined, r.checkIn);
      });

      let collected = 0;
      let expenses = 0;
      let commission = 0;
      keyHolderFeeCharges(agreements, units, [u.id], p.to || undefined).forEach((c) => {
        if (c.date && inPeriod(c.date, p)) {
          collected += c.amount;
          accrued += c.amount;
        }
      });
      payments.forEach((pay) => {
        if (pay.unitId !== u.id || !inPeriod(pay.date, p)) return;
        if (pay.type === 'income' && !isDeposit(pay)) {
          const cat = pay.category || 'Rent';
          if (cat === 'Rent') {
            const con = pay.contractId ? contracts.find((c) => c.id === pay.contractId) : undefined;
            const cm = commissionForPayment(pay, u, con);
            commission += cm;
            collected += cm;
          } else if (isOfficeIncomeCat(cat)) {
            collected += Number(pay.amount || 0);
            if (cat === 'Commission') commission += Number(pay.amount || 0);
          }
        } else if (pay.type === 'expense' && !isDepositSettlement(pay) && pay.payer === 'office') {
          expenses += Number(pay.amount || 0);
        }
      });

      const outstanding = officeReceivable(aging.filter((e) => e.unitId === u.id), units, contracts);
      const profit = collected - expenses;
      return {
        unit: u,
        code: unitCode(u),
        accrued,
        collected,
        expenses,
        commission,
        profit,
        margin: collected > 0 ? (profit * 100) / collected : 0,
        outstanding,
        contracts: cs.filter((c) => c.status === 'active').length,
      };
    })
    .sort((a, b) => b.collected - a.collected);
}

export interface CategoryTotal {
  name: string;
  amount: number;
  count: number;
}

export function incomeByCategory(payments: Payment[], p: Period, label: (cat: string) => string): CategoryTotal[] {
  const m = new Map<string, { amount: number; count: number }>();
  payments.forEach((pay) => {
    if (pay.type !== 'income' || isDeposit(pay) || !inPeriod(pay.date, p)) return;
    const k = label(pay.category || 'Rent');
    const v = m.get(k) || { amount: 0, count: 0 };
    v.amount += Number(pay.amount || 0);
    v.count += 1;
    m.set(k, v);
  });
  return [...m.entries()].map(([name, v]) => ({ name, amount: v.amount, count: v.count })).sort((a, b) => b.amount - a.amount);
}

export function expensesByCategory(payments: Payment[], p: Period, label: (pay: Payment) => string): CategoryTotal[] {
  const m = new Map<string, { amount: number; count: number }>();
  payments.forEach((pay) => {
    if (pay.type !== 'expense' || isDepositSettlement(pay) || pay.payer !== 'office' || !inPeriod(pay.date, p)) return;
    const k = label(pay) || '—';
    const v = m.get(k) || { amount: 0, count: 0 };
    v.amount += Number(pay.amount || 0);
    v.count += 1;
    m.set(k, v);
  });
  return [...m.entries()].map(([name, v]) => ({ name, amount: v.amount, count: v.count })).sort((a, b) => b.amount - a.amount);
}

/** office revenue (commission + fees) per unit */
export function collectionsByUnit(payments: Payment[], units: Unit[], p: Period, limit = 8, contracts: Contract[] = [], agreements: OwnerAgreement[] = []): [string, number][] {
  const m = new Map<string, number>();
  keyHolderFeeCharges(agreements, units, undefined, p.to || undefined).forEach((c) => {
    if (c.date && inPeriod(c.date, p)) m.set(c.unitCode, (m.get(c.unitCode) || 0) + c.amount);
  });
  payments.forEach((pay) => {
    if (pay.type !== 'income' || isDeposit(pay) || !inPeriod(pay.date, p)) return;
    const u = pay.unitId ? units.find((x) => x.id === pay.unitId) : undefined;
    if (!u) return;
    const cat = pay.category || 'Rent';
    let amt = 0;
    if (cat === 'Rent') {
      const con = pay.contractId ? contracts.find((c) => c.id === pay.contractId) : undefined;
      amt = commissionForPayment(pay, u, con);
    } else if (isOfficeIncomeCat(cat)) amt = Number(pay.amount || 0);
    if (!amt) return;
    const code = unitCode(u);
    m.set(code, (m.get(code) || 0) + amt);
  });
  return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit);
}

/* ---------------- clients ---------------- */

function normPhone(v?: string | null): string {
  return String(v || '').replace(/[^0-9]/g, '');
}

export function clientContracts(client: Client, contracts: Contract[]): Contract[] {
  const phone = normPhone(client.phone);
  return contracts.filter((c) => {
    if (c.clientId && c.clientId === client.id) return true;
    if (phone && normPhone(c.tenantPhone) === phone) return true;
    return !!client.name && !!c.tenantName && c.tenantName.trim().toLowerCase() === client.name.trim().toLowerCase();
  });
}

export interface ClientReportRow {
  client: Client;
  contracts: number;
  reservations: number;
  booked: number;
  paid: number;
  outstanding: number;
  /** office commission earned from this client's payments */
  commission: number;
}

export function clientReport(
  clients: Client[],
  contracts: Contract[],
  reservations: Reservation[],
  payments: Payment[],
  units: Unit[],
  p: Period,
): ClientReportRow[] {
  const aging = buildAging(contracts, reservations, payments, [], clients, p.to);
  return clients
    .map((client) => {
      const cs = clientContracts(client, contracts);
      const csIds = new Set(cs.map((c) => c.id));
      const rs = reservations.filter((r) => r.clientId === client.id && r.status !== 'cancelled');
      const rsIds = new Set(rs.map((r) => r.id));

      let booked = 0;
      cs.forEach((c) => {
        if (c.status === 'cancelled') return;
        booked += scheduleTotal(c) || (c.type === 'short' ? Number(c.total || 0) : 0);
      });
      rs.forEach((r) => (booked += Number(r.total || 0)));

      let paid = 0;
      let commission = 0;
      payments.forEach((pay) => {
        if (!inPeriod(pay.date, p) || pay.type !== 'income' || isDeposit(pay)) return;
        const owns =
          pay.clientId === client.id ||
          (pay.contractId && csIds.has(pay.contractId)) ||
          (pay.reservationId && rsIds.has(pay.reservationId));
        if (!owns) return;
        paid += Number(pay.amount || 0);
        if (isRentIncome(pay)) {
          const unit = pay.unitId ? units.find((u) => u.id === pay.unitId) : undefined;
          const con = pay.contractId ? contracts.find((c) => c.id === pay.contractId) : undefined;
          commission += commissionForPayment(pay, unit, con);
        } else if ((pay.category || '') === 'Commission') {
          commission += Number(pay.amount || 0);
        }
      });

      const outstanding = aging
        .filter((e) => e.clientId === client.id || (e.contractId && csIds.has(e.contractId)) || (e.reservationId && rsIds.has(e.reservationId)))
        .reduce((a, e) => a + e.amount, 0);

      return {
        client,
        contracts: cs.filter((c) => c.status === 'active').length,
        reservations: rs.length,
        booked,
        paid,
        outstanding,
        commission,
      };
    })
    .sort((a, b) => b.paid - a.paid || b.booked - a.booked);
}

/* ---------------- statements helper ---------------- */

/** statement figures per owner unit set — used to cross-check reports.
 *  Office-payer/tenant-payer expenses and deposit settlements never
 *  touch the owner account; Commission receipts are office income. */
export function ownerUnitNet(
  ownerUnits: string[],
  payments: Payment[],
  units: Unit[],
  contracts: Contract[],
  agreements: OwnerAgreement[] = [],
  asOf?: string,
): { income: number; expenses: number; commission: number; transferred: number; keyHolderFees: number; net: number } {
  let income = 0;
  let expenses = 0;
  let commission = 0;
  let transferred = 0;
  let keyHolderPaid = 0;
  const ids = new Set(ownerUnits);
  payments.forEach((pay) => {
    if (!pay.unitId || !ids.has(pay.unitId)) return;
    if (isDepositSettlement(pay)) return;
    const amt = Number(pay.amount || 0);
    if (pay.type === 'income') {
      if (isDeposit(pay)) return;
      const cat = pay.category || 'Rent';
      if (cat === 'Commission') return; // office service income
      if (cat === 'Key Holder Fee') {
        keyHolderPaid += amt; // the owner paid a monthly fee in cash
        return;
      }
      income += amt;
      const u = units.find((x) => x.id === pay.unitId);
      const con = pay.contractId ? contracts.find((c) => c.id === pay.contractId) : undefined;
      commission += commissionForPayment(pay, u, con);
    } else if (pay.type === 'expense') {
      // legacy records without payer default to the owner account
      if (!pay.payer || pay.payer === 'owner') expenses += amt;
    } else if (pay.type === 'owner_share') {
      transferred += amt;
    }
  });
  const keyHolderFees = keyHolderFeeCharges(agreements, units, ownerUnits, asOf).reduce((a, c) => a + c.amount, 0) - keyHolderPaid;
  return { income, expenses, commission, transferred, keyHolderFees, net: income - expenses - commission - transferred - keyHolderFees };
}

export type { ExpenseCategory };
