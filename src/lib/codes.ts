import { isBetween } from './format';
import type { Contract, OwnerAgreement, Payment, Unit } from '../types/models';

/* ============================================================
   CODES & NUMBERING — same formats as rental.html
   Unit code MB1-2-15 · contracts C-00001 · agreements OA-0001
   receipts INC-0001 / EXP-0001 / TRF-0001 · clients CL-00001
   ============================================================ */

/** MB1-2-15 = Building MB1 - Floor 2 - Unit 15 */
export function makeUnitCode(building?: string, floor?: string, unitNo?: string): string {
  return [String(building || '').trim(), String(floor || '').trim(), String(unitNo || '').trim()]
    .filter((x) => x !== '')
    .join('-');
}

export function unitCode(u?: Unit | null): string {
  return (u && (u.code || u.name)) || '—';
}

export function unitAddress(u?: Unit | null): string {
  if (!u) return '—';
  if (u.governorate || u.location || u.building) {
    return [u.governorate, u.areaName, u.location, u.building, u.floor, u.unitNo]
      .filter((x) => x !== undefined && x !== null && String(x).trim() !== '')
      .join(' - ');
  }
  return u.name || '—';
}

export function unitAmenities(u?: Unit | null): string[] {
  if (!u || !Array.isArray(u.amenities)) return [];
  return u.amenities;
}

export const AMENITIES = ['AC', 'WiFi', 'Furnished', 'Sea View', 'Pool View', 'Balcony', 'Parking', 'Elevator', 'Washer', 'Kitchen Equipped'];

export function amenityLabel(a: string, lang: 'ar' | 'en'): string {
  const ar: Record<string, string> = {
    AC: 'تكييف', WiFi: 'واي فاي', Furnished: 'مفروشة', 'Sea View': 'إطلالة بحرية', 'Pool View': 'إطلالة مسبح',
    Balcony: 'بلكونة', Parking: 'جراج', Elevator: 'مصعد', Washer: 'غسالة', 'Kitchen Equipped': 'مطبخ مجهز',
  };
  return lang === 'ar' ? ar[a] || a : a;
}

export function nextContractNo(contracts: Contract[]): string {
  let maxN = 0;
  contracts.forEach((c) => {
    const m = String(c.contractNo || '').match(/C-(\d+)/);
    if (m) {
      const v = parseInt(m[1], 10);
      if (v > maxN) maxN = v;
    }
  });
  return 'C-' + String(maxN + 1).padStart(5, '0');
}

export function nextAgreementNo(agreements: OwnerAgreement[]): string {
  let maxN = 0;
  agreements.forEach((a) => {
    const m = String(a.agreementNo || '').match(/OA-(\d+)/);
    if (m) {
      const v = parseInt(m[1], 10);
      if (v > maxN) maxN = v;
    }
  });
  return 'OA-' + String(maxN + 1).padStart(4, '0');
}

/** next client code CL-00001 */
export function nextClientCode(clients: { clientCode?: string }[]): string {
  let maxN = 0;
  clients.forEach((c) => {
    const m = String(c.clientCode || '').match(/CL-(\d+)/);
    if (m) {
      const v = parseInt(m[1], 10);
      if (v > maxN) maxN = v;
    }
  });
  return 'CL-' + String(maxN + 1).padStart(5, '0');
}

/** next receipt number from an in-memory list (used with recently loaded payments) */
export function nextReceiptNoFrom(prefix: string, payments: Payment[]): string {
  const rx = new RegExp('^' + prefix + '-(\\d+)');
  let maxN = 0;
  payments.forEach((p) => {
    const m = String(p.receiptNo || '').match(rx);
    if (m) {
      const v = parseInt(m[1], 10);
      if (v > maxN) maxN = v;
    }
  });
  return prefix + '-' + String(maxN + 1).padStart(4, '0');
}

/** unit status auto: Available / Long Term Rented / Short Term Rented / Maintenance / Owner Stay */
export function contractOnDate(unitId: string, iso: string, contracts: Contract[]): Contract | undefined {
  return contracts.find((c) => {
    if (c.unitId !== unitId) return false;
    if (c.status === 'cancelled' || c.status === 'ended' || c.status === 'draft') return false;
    return !!(c.dateFrom && c.dateTo && iso >= c.dateFrom && iso <= c.dateTo);
  });
}

export type UnitLiveStatus = 'available' | 'long_rented' | 'short_rented' | 'maintenance' | 'owner_stay' | 'inactive';

export function unitStatusToday(
  u: Unit | undefined,
  contracts: Contract[],
  reservations: { unitId: string; checkIn: string; checkOut: string; status?: string }[],
  today: string,
): UnitLiveStatus {
  if (!u) return 'available';
  if (u.status === 'maintenance') return 'maintenance';
  if (u.status === 'owner_stay') return 'owner_stay';
  if (u.status === 'inactive') return 'inactive';
  const c = contractOnDate(u.id, today, contracts);
  if (c) return c.type === 'short' ? 'short_rented' : 'long_rented';
  const r = (reservations || []).find((x) => x.unitId === u.id && x.status !== 'cancelled' && isBetween(today, x.checkIn, x.checkOut));
  if (r) return 'short_rented';
  return 'available';
}

/** active owner agreement for a unit on a given date (no tenant contract without one) */
export function activeAgreementForUnit(
  unitId: string,
  agreements: OwnerAgreement[],
  iso?: string,
): OwnerAgreement | undefined {
  const day = iso || new Date().toISOString().slice(0, 10);
  return agreements.find((a) => {
    if (a.unitId !== unitId) return false;
    if (a.status !== 'active') return false;
    if (a.startDate && day < a.startDate) return false;
    if (a.endDate && day > a.endDate) return false;
    return true;
  });
}

/** no two ACTIVE agreements may overlap on the same unit */
export function agreementOverlaps(
  agreements: OwnerAgreement[],
  unitId: string,
  startDate: string,
  endDate: string,
  excludeId?: string,
): OwnerAgreement | undefined {
  return agreements.find((a) => {
    if (a.id === excludeId) return false;
    if (a.unitId !== unitId || a.status !== 'active') return false;
    const s2 = a.startDate || '';
    const e2 = a.endDate || '9999-12-31';
    return !((endDate && endDate < s2) || startDate > e2);
  });
}

/** no overlapping contracts on the same unit (draft/active both block) */
export function contractOverlaps(
  contracts: Contract[],
  unitId: string,
  dateFrom: string,
  dateTo: string,
  excludeId?: string,
): Contract | undefined {
  return contracts.find((c) => {
    if (c.id === excludeId) return false;
    if (c.unitId !== unitId) return false;
    if (c.status === 'cancelled' || c.status === 'ended') return false;
    if (!c.dateFrom || !c.dateTo) return false;
    return !(dateTo < c.dateFrom || dateFrom > c.dateTo);
  });
}

/** unit commission pct by contract type (short vs long) */
export function unitCommissionPct(unit: Unit | undefined, contractType?: 'long' | 'short' | null): number {
  if (!unit) return 0;
  if (contractType === 'short') return Number(unit.commissionShort ?? unit.commissionPct ?? 0);
  if (contractType === 'long') return Number(unit.commissionLong ?? unit.commissionPct ?? 0);
  return Number(unit.commissionPct ?? unit.commissionLong ?? 0);
}
