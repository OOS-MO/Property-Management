import type { Clause, Client, Contract, OwnerAgreement, Payment, Reservation, Unit } from '../types/models';
import { daysBetween } from './format';
import { unitAddress, unitCode } from './codes';

/* ============================================================
   SHARED LOOKUPS — single source of truth used by the Reservation
   Grid, the Reservations Report, the Owner Statement and the
   read-only Owner Portal, so every screen shows the same figures.
   ============================================================ */

export type PaymentStatus = 'paid' | 'partial' | 'unpaid';

/** Consistent stay payment status from booked amount vs. recorded payments.
 *  Deposits are NEVER revenue, so they are excluded by the callers. */
export function paymentStatusOf(total: number, paid: number): PaymentStatus {
  const t = Number(total) || 0;
  const p = Number(paid) || 0;
  if (t <= 0) return p > 0 ? 'paid' : 'unpaid';
  if (p <= 0) return 'unpaid';
  return p + 0.005 >= t ? 'paid' : 'partial';
}

/** rent/fee payments collected for a reservation (deposits excluded) */
export function reservationPaidAmount(reservationId: string, payments: Payment[]): number {
  return payments
    .filter((p) => p.reservationId === reservationId && p.type === 'income' && (p.category || 'Rent') !== 'Deposit')
    .reduce((a, p) => a + Number(p.amount || 0), 0);
}

/** rent/fee payments collected for a contract (deposits excluded) */
export function contractPaidAmount(contractId: string, payments: Payment[]): number {
  return payments
    .filter((p) => p.contractId === contractId && p.type === 'income' && (p.category || 'Rent') !== 'Deposit')
    .reduce((a, p) => a + Number(p.amount || 0), 0);
}

export function reservationPaymentStatus(r: Reservation, payments: Payment[]): PaymentStatus {
  return paymentStatusOf(Number(r.total || 0), reservationPaidAmount(r.id, payments));
}

/* ---------------- key holder fee ---------------- */

/** configured Key Holder Fee for a unit (active key-holder agreement wins) */
export function keyHolderFeeForUnit(unitId: string, agreements: OwnerAgreement[]): number {
  const active = agreements.find((a) => a.unitId === unitId && a.status === 'active' && a.managementType === 'key_holder');
  const source = active || agreements.find((a) => a.unitId === unitId && a.managementType === 'key_holder');
  return Number(source?.keyHolderFee || 0) || 0;
}

/** one DR movement per key-holder agreement that carries a fee — referenced to
 *  the agreement + unit so the owner statement stays auditable. */
export interface KeyHolderFeeCharge {
  agreementId: string;
  agreementNo: string;
  unitId: string;
  unitCode: string;
  date: string;
  amount: number;
}

/** monthly key-holder fee charges from agreement startDate up to `to` (inclusive).
 *  Each month generates one charge on the paymentDay (clamped to month end).
 *  If paymentDay is 0 or missing, the charge date = startDate day-of-month each month.
 *  If paymentDay > daysInMonth → clamped to last day of that month. */
export function keyHolderFeeCharges(
  agreements: OwnerAgreement[],
  units: Unit[],
  unitIds?: string[],
  to?: string
): KeyHolderFeeCharge[] {
  const ids = unitIds ? new Set(unitIds) : null;
  const out: KeyHolderFeeCharge[] = [];
  const end = to ? new Date(to + 'T00:00:00') : new Date();
  // ensure end is month-end for correct iteration
  end.setHours(12, 0, 0, 0);

  agreements.forEach((a) => {
    if (a.managementType !== 'key_holder') return;
    const fee = Number(a.keyHolderFee || 0);
    if (fee <= 0) return;
    if (ids && !ids.has(a.unitId)) return;
    const u = units.find((x) => x.id === a.unitId);
    const start = a.startDate ? new Date(a.startDate + 'T00:00:00') : new Date();
    start.setHours(12, 0, 0, 0);
    if (start > end) return;

    const paymentDay = a.paymentDay && a.paymentDay > 0 ? a.paymentDay : start.getDate();
    let cur = new Date(start.getFullYear(), start.getMonth(), paymentDay);
    cur.setHours(12, 0, 0, 0);
    // clamp to month end if paymentDay exceeds days in month
    const clamp = (d: Date) => {
      const last = new Date(d.getFullYear(), d.getMonth() + 1, 0);
      return d > last ? last : d;
    };
    cur = clamp(cur);
    // if clamped day < start day and we're in the first month, move to next month
    if (cur < start) {
      cur = new Date(cur.getFullYear(), cur.getMonth() + 1, paymentDay);
      cur.setHours(12, 0, 0, 0);
      cur = clamp(cur);
    }

    while (cur <= end) {
      const iso = cur.toISOString().slice(0, 10);
      out.push({
        agreementId: a.id,
        agreementNo: a.agreementNo || '—',
        unitId: a.unitId,
        unitCode: u ? unitCode(u) : '—',
        date: iso,
        amount: fee,
      });
      cur = new Date(cur.getFullYear(), cur.getMonth() + 1, paymentDay);
      cur.setHours(12, 0, 0, 0);
      cur = clamp(cur);
    }
  });
  return out.sort((x, y) => x.date.localeCompare(y.date));
}

/** total Key Holder Fee configured on active key-holder agreements (accrued memo) */
export function keyHolderFeesAccrued(agreements: OwnerAgreement[], units: Unit[]): number {
  return keyHolderFeeCharges(
    agreements.filter((a) => a.status === 'active'),
    units,
  ).reduce((a, c) => a + c.amount, 0);
}

/* ---------------- occupancy rows (report + portal) ---------------- */

export type OccupancyKind = 'reservation' | 'contract' | 'owner';

export interface OccupancyRow {
  key: string;
  kind: OccupancyKind;
  unitId: string;
  unitCode: string;
  unitAddress: string;
  occupant: string;
  contact: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  /** reservation | long-term contract | owner stay */
  typeLabel: string;
  /** booking source (Airbnb, Booking.com, Manual) or contract number */
  source: string;
  /** confirmed | tentative | checked-in | completed | cancelled */
  status: string;
  amount: number;
  paid: number;
  balance: number;
  paymentStatus: PaymentStatus;
}

/** unified occupancy schedule: reservations + long-term contracts + owner stays */
export function occupancyRows(
  units: Unit[],
  reservations: Reservation[],
  contracts: Contract[],
  clients: Client[],
  payments: Payment[],
  unitIds?: string[],
): OccupancyRow[] {
  const ids = unitIds ? new Set(unitIds) : null;
  const out: OccupancyRow[] = [];

  reservations.forEach((r) => {
    if (ids && !ids.has(r.unitId)) return;
    const u = units.find((x) => x.id === r.unitId);
    const c = clients.find((x) => x.id === r.clientId);
    const paid = reservationPaidAmount(r.id, payments);
    const total = Number(r.total || 0);
    out.push({
      key: 'r-' + r.id,
      kind: 'reservation',
      unitId: r.unitId,
      unitCode: u ? unitCode(u) : '—',
      unitAddress: u ? unitAddress(u) : '',
      occupant: c?.name || '',
      contact: [c?.phone, c?.clientCode].filter(Boolean).join(' · '),
      checkIn: r.checkIn,
      checkOut: r.checkOut,
      nights: Math.max(0, daysBetween(r.checkIn, r.checkOut)),
      typeLabel: 'reservation',
      source: r.source || 'Manual',
      status: r.status || 'confirmed',
      amount: total,
      paid,
      balance: Math.max(0, total - paid),
      paymentStatus: paymentStatusOf(total, paid),
    });
  });

  contracts.forEach((c) => {
    if (ids && !ids.has(c.unitId)) return;
    if (c.status === 'cancelled' || c.status === 'draft') return;
    const u = units.find((x) => x.id === c.unitId);
    const total = (c.schedule || []).reduce((a, i) => a + Number(i.amount || 0), 0) || Number(c.total || 0);
    const paid = contractPaidAmount(c.id, payments);
    const end = c.endedEarly && c.actualEndDate ? c.actualEndDate : c.dateTo || '';
    out.push({
      key: 'c-' + c.id,
      kind: 'contract',
      unitId: c.unitId,
      unitCode: u ? unitCode(u) : '—',
      unitAddress: u ? unitAddress(u) : '',
      occupant: c.tenantName || '',
      contact: [c.tenantPhone, c.contractNo].filter(Boolean).join(' · '),
      checkIn: c.dateFrom || '',
      checkOut: end,
      nights: c.dateFrom && end ? Math.max(0, daysBetween(c.dateFrom, end)) : 0,
      typeLabel: 'contract',
      source: c.contractNo || 'Contract',
      status: c.status === 'active' ? 'checked-in' : c.status === 'ended' ? 'completed' : c.status || 'active',
      amount: total,
      paid,
      balance: Math.max(0, total - paid),
      paymentStatus: paymentStatusOf(total, paid),
    });
  });

  units.forEach((u) => {
    if (u.status !== 'owner_stay') return;
    if (ids && !ids.has(u.id)) return;
    out.push({
      key: 'o-' + u.id,
      kind: 'owner',
      unitId: u.id,
      unitCode: unitCode(u),
      unitAddress: unitAddress(u),
      occupant: u.ownerName || u.owner || '',
      contact: u.ownerPhone || '',
      checkIn: '',
      checkOut: '',
      nights: 0,
      typeLabel: 'owner',
      source: 'Owner',
      status: 'confirmed',
      amount: 0,
      paid: 0,
      balance: 0,
      paymentStatus: 'paid',
    });
  });

  return out.sort((a, b) => a.checkIn.localeCompare(b.checkIn));
}

/** status label keys for occupancy rows (translated by the caller) */
export function occupancyStatusKey(status: string): string {
  switch (status) {
    case 'tentative':
      return 'tentative';
    case 'checked-in':
      return 'checkedInL';
    case 'completed':
      return 'completed';
    case 'cancelled':
      return 'cancelledLbl';
    default:
      return 'confirmed';
  }
}
