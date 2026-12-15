import type { Client, Contract, Owner, OwnerAgreement, Payment, Reservation, Unit } from '../types/models';
import { buildAging, officeReceivable, ownerUnitNet, type AgingEntry } from './analytics';
import { buildOwnerDirectory } from './owners';
import { keyHolderFeeCharges } from './stays';
import { unitCode } from './codes';
import { daysBetween } from './format';

/* ============================================================
   ACCOUNTS RECEIVABLE — every unpaid / part-paid / overdue charge:
     · rent instalments and short-stay balances (late rent included)
     · tenant-borne charges (cleaning, maintenance, damages …)
     · key-holder fees an owner still owes the office
   One row per charge; the same rows feed the AR report and the
   Dashboard KPI so both always agree.
   ============================================================ */

export type ARType = 'rent' | 'reservation' | 'tenant_charge' | 'key_holder';
export type ARStatus = 'unpaid' | 'partial' | 'overdue';

export interface ARRow {
  key: string;
  type: ARType;
  /** tenant / client / owner the charge is owed by */
  party: string;
  phone: string;
  clientId?: string | null;
  unitId: string;
  unitCode: string;
  ref: string;
  /** oldest due date of the charge */
  dueDate: string;
  total: number;
  paid: number;
  remaining: number;
  /** 0 when not yet due */
  daysOverdue: number;
  /** partial wins over overdue as the primary label; `overdue` flag stays separate */
  status: ARStatus;
  overdue: boolean;
}

export interface ARParams {
  contracts: Contract[];
  reservations: Reservation[];
  payments: Payment[];
  units: Unit[];
  clients: Client[];
  agreements: OwnerAgreement[];
  owners?: Owner[];
  asOf: string;
}

const statusOf = (paid: number, overdue: boolean): ARStatus => (paid > 0.005 ? 'partial' : overdue ? 'overdue' : 'unpaid');

export function buildReceivables(p: ARParams): { rows: ARRow[]; aging: AgingEntry[] } {
  const { contracts, reservations, payments, units, clients, agreements, asOf } = p;
  const aging = buildAging(contracts, reservations, payments, units, clients, asOf);
  const rows: ARRow[] = [];

  // 1 — rent instalments + reservation balances (future instalments are not receivables yet)
  aging.forEach((e) => {
    if (e.isFuture) return;
    const con = e.contractId ? contracts.find((c) => c.id === e.contractId) : undefined;
    const res = e.reservationId ? reservations.find((r) => r.id === e.reservationId) : undefined;
    const overdue = e.daysOverdue > 0;
    rows.push({
      key: e.key,
      type: e.kind === 'contract' ? 'rent' : 'reservation',
      party: e.tenantName,
      phone: e.tenantPhone || '',
      clientId: e.clientId,
      unitId: e.unitId,
      unitCode: e.unitCode,
      ref: con?.contractNo || (res ? 'RES-' + res.id.slice(0, 6) : ''),
      dueDate: e.dueDate,
      total: e.booked,
      paid: e.paid,
      remaining: e.amount,
      daysOverdue: e.daysOverdue,
      status: statusOf(e.paid, overdue),
      overdue,
    });
  });

  // 2 — tenant-borne charges not yet covered by payments beyond the rent due
  contracts.forEach((c) => {
    if (c.status === 'cancelled' || c.status === 'draft') return;
    const charges = payments.filter(
      (x) => x.type === 'expense' && x.payer === 'tenant' && x.contractId === c.id && x.date <= asOf && !(x.category === 'Deposit Refund' || x.category === 'Deposit Applied'),
    );
    const chargeTotal = charges.reduce((a, x) => a + Number(x.amount || 0), 0);
    if (chargeTotal <= 0.005) return;
    const credited = payments
      .filter((x) => x.contractId === c.id && x.date <= asOf && ((x.type === 'income' && (x.category || 'Rent') !== 'Deposit') || (x.type === 'expense' && x.category === 'Deposit Applied')))
      .reduce((a, x) => a + Number(x.amount || 0), 0);
    const rentDue = (c.schedule || []).filter((i) => i.dueDate <= asOf).reduce((a, i) => a + Number(i.amount || 0), 0);
    const covered = Math.min(chargeTotal, Math.max(0, credited - rentDue)); // only the excess reaches the charges
    const remaining = chargeTotal - covered;
    if (remaining <= 0.005) return;
    const first = charges.map((x) => x.date).sort()[0];
    const unit = units.find((u) => u.id === c.unitId);
    const days = daysBetween(first, asOf);
    const cats = [...new Set(charges.map((x) => x.category || 'Expense'))].join(', ');
    rows.push({
      key: `charge:${c.id}`,
      type: 'tenant_charge',
      party: c.tenantName || '—',
      phone: c.tenantPhone || '',
      clientId: c.clientId || null,
      unitId: c.unitId,
      unitCode: unit ? unitCode(unit) : '—',
      ref: `${c.contractNo || ''} · ${cats}`,
      dueDate: first,
      total: chargeTotal,
      paid: covered,
      remaining,
      daysOverdue: days,
      status: statusOf(covered, days > 0),
      overdue: days > 0,
    });
  });

  // 3 — key-holder fees the owner still owes (fees are first netted against the owner's balance)
  const dir = buildOwnerDirectory(agreements, units, p.owners || []);
  dir.forEach((o) => {
    const charges = keyHolderFeeCharges(agreements, units, o.unitIds, asOf).filter((c) => c.date);
    if (!charges.length) return;
    const feeTotal = charges.reduce((a, c) => a + c.amount, 0);
    const paidCash = payments
      .filter((x) => x.type === 'income' && x.category === 'Key Holder Fee' && x.unitId && o.unitIds.includes(x.unitId) && x.date <= asOf)
      .reduce((a, x) => a + Number(x.amount || 0), 0);
    const net = ownerUnitNet(o.unitIds, payments, units, [...contracts], agreements, asOf).net;
    const shortfall = Math.max(0, -net); // the owner owes money only when the statement is negative
    const unpaidFees = Math.max(0, feeTotal - paidCash);
    const remaining = Math.min(unpaidFees, shortfall);
    if (remaining <= 0.005) return;
    // oldest charge that is not covered by cash received
    let left = paidCash;
    let oldest = charges[0].date;
    for (const c of charges) {
      if (left + 0.005 >= c.amount) left -= c.amount;
      else {
        oldest = c.date;
        break;
      }
    }
    const days = daysBetween(oldest, asOf);
    rows.push({
      key: `kh:${o.key}`,
      type: 'key_holder',
      party: o.name,
      phone: o.phones[0] || '',
      unitId: o.unitIds[0] || '',
      unitCode: o.unitIds.map((id) => units.find((u) => u.id === id)).filter(Boolean).map((u) => unitCode(u!)).join(' · '),
      ref: charges[0].agreementNo,
      dueDate: oldest,
      total: feeTotal,
      paid: feeTotal - remaining,
      remaining,
      daysOverdue: days,
      status: statusOf(feeTotal - remaining > 0 ? feeTotal - remaining : 0, days > 0),
      overdue: days > 0,
    });
  });

  rows.sort((a, b) => b.daysOverdue - a.daysOverdue || a.dueDate.localeCompare(b.dueDate));
  return { rows, aging };
}

export interface ARSummary {
  total: number;
  overdueTotal: number;
  overdueCount: number;
  count: number;
  /** the part of the total that is the office's own money (commission slice) */
  officeShare: number;
}

export function summarizeAR(rows: ARRow[], aging: AgingEntry[], units: Unit[], contracts: Contract[], agreements: OwnerAgreement[]): ARSummary {
  const total = rows.reduce((a, r) => a + r.remaining, 0);
  const od = rows.filter((r) => r.overdue);
  // office share: commission slice of unpaid rent + 100% of key-holder fees and office-billed items
  const rentShare = officeReceivable(aging.filter((e) => !e.isFuture), units, contracts, agreements);
  const feeShare = rows.filter((r) => r.type === 'key_holder').reduce((a, r) => a + r.remaining, 0);
  return {
    total,
    overdueTotal: od.reduce((a, r) => a + r.remaining, 0),
    overdueCount: od.length,
    count: rows.length,
    officeShare: rentShare + feeShare,
  };
}