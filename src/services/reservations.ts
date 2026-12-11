import { collection, getDocs, query, where } from 'firebase/firestore';
import { db, isLocalMode, NS } from '../firebase/client';
import { readLocalCollection } from '../lib/localDatabase';
import type { Contract, Reservation } from '../types/models';
import { contractOverlaps } from '../lib/codes';

/* ============================================================
   RESERVATIONS — same collection/fields as rental.html.
   Rules: unit + client + valid dates, no overlap with other
   reservations or active/draft contracts on the same unit.
   ============================================================ */

export class ReservationValidationError extends Error {
  constructor(public i18nKey: string) {
    super(i18nKey);
  }
}

export async function fetchReservations(): Promise<Reservation[]> {
  if (isLocalMode) return readLocalCollection<Reservation>('reservations');
  const snap = await getDocs(query(collection(db, NS + '_reservations')));
  const out: Reservation[] = [];
  snap.forEach((d) => out.push({ ...(d.data() as Reservation), id: d.id }));
  return out;
}

export function reservationOverlaps(
  reservations: Reservation[],
  unitId: string,
  checkIn: string,
  checkOut: string,
  excludeId?: string,
): Reservation | undefined {
  return reservations.find((r) => {
    if (excludeId && r.id === excludeId) return false;
    if (r.unitId !== unitId || r.status === 'cancelled') return false;
    return !(checkOut <= r.checkIn || checkIn >= r.checkOut);
  });
}

export function validateReservation(
  draft: { unitId: string; clientId: string; checkIn: string; checkOut: string; status: string },
  reservations: Reservation[],
  contracts: { id: string; unitId: string; dateFrom?: string; dateTo?: string; status?: string; contractNo?: string }[],
): void {
  if (!draft.unitId) throw new ReservationValidationError('unitNeeded');
  if (!draft.clientId) throw new ReservationValidationError('clientNeeded');
  if (!draft.checkIn || !draft.checkOut) throw new ReservationValidationError('datesRequired');
  if (draft.checkOut <= draft.checkIn) throw new ReservationValidationError('checkOutAfter');

  if (draft.status !== 'cancelled') {
    const clashRes = reservationOverlaps(reservations, draft.unitId, draft.checkIn, draft.checkOut);
    if (clashRes) throw new ReservationValidationError('conflict');
    const clashCon = contractOverlaps(
      contracts.map((c) => ({ ...c, type: 'short' as const, clauses: [], status: c.status as Contract['status'] })),
      draft.unitId,
      draft.checkIn,
      draft.checkOut,
    );
    if (clashCon) throw new ReservationValidationError('conflictBooked');
  }
}

export function reservationTotal(rateMode: 'daily' | 'monthly', rate: number, checkIn: string, checkOut: string): number {
  const r = Number(rate) || 0;
  if (r <= 0) return 0;
  const d1 = new Date(checkIn + 'T00:00:00').getTime();
  const d2 = new Date(checkOut + 'T00:00:00').getTime();
  if (isNaN(d1) || isNaN(d2) || d2 <= d1) return 0;
  if (rateMode === 'monthly') {
    const days = (d2 - d1) / 86400000;
    return r * Math.max(1, Math.round((days / 30) * 100) / 100);
  }
  return r * Math.max(1, Math.round((d2 - d1) / 86400000));
}
