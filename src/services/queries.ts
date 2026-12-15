import { collection, getDocs, limit, orderBy, query, where, type QueryConstraint } from 'firebase/firestore';
import { db, isLocalMode, NS } from '../firebase/client';
import { readLocalCollection } from '../lib/localDatabase';
import type { Payment } from '../types/models';

/* ============================================================
   TARGETED QUERIES — read economy for the Spark plan.
   Payments are NEVER fetched as a full collection: every query is
   filtered (date range / linked ids) with a hard limit.
   ============================================================ */

function mapSnap(snap: { forEach: (cb: (d: { id: string; data: () => unknown }) => void) => void }, includeVoided = false): Payment[] {
  const arr: Payment[] = [];
  snap.forEach((d) => {
    const p = { ...(d.data() as Payment), id: d.id };
    if (includeVoided || !p.voided) arr.push(p);
  });
  return arr;
}

/** voided payments are invisible to every calculation unless explicitly requested */
const live = (p: Payment) => !p.voided;

/** payments in a date range (inclusive), newest first */
export async function fetchPaymentsInRange(from?: string, to?: string, max = 500, includeVoided = false): Promise<Payment[]> {
  if (isLocalMode) {
    return readLocalCollection<Payment>('payments')
      .filter((payment) => includeVoided || live(payment))
      .filter((payment) => (!from || payment.date >= from) && (!to || payment.date <= to))
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, max);
  }
  const constraints: QueryConstraint[] = [];
  if (from && to) {
    constraints.push(where('date', '>=', from), where('date', '<=', to), orderBy('date', 'desc'));
  } else if (to) {
    constraints.push(where('date', '<=', to), orderBy('date', 'desc'));
  } else if (from) {
    constraints.push(where('date', '>=', from), orderBy('date', 'desc'));
  } else {
    constraints.push(orderBy('date', 'desc'));
  }
  constraints.push(limit(max));
  const snap = await getDocs(query(collection(db, NS + '_payments'), ...constraints));
  return mapSnap(snap, includeVoided);
}

/** all payments linked to one contract (equality only — no composite index needed) */
export async function fetchPaymentsByContract(contractId: string): Promise<Payment[]> {
  if (isLocalMode) {
    return readLocalCollection<Payment>('payments')
      .filter((payment) => payment.contractId === contractId && live(payment))
      .sort((a, b) => a.date.localeCompare(b.date));
  }
  const snap = await getDocs(query(collection(db, NS + '_payments'), where('contractId', '==', contractId)));
  return mapSnap(snap).sort((a, b) => a.date.localeCompare(b.date));
}

/** payments linked to several contracts (chunked `in`, 10 per query) */
export async function fetchPaymentsByContracts(contractIds: string[]): Promise<Payment[]> {
  if (isLocalMode) {
    const ids = new Set(contractIds);
    return readLocalCollection<Payment>('payments').filter((payment) => live(payment) && !!payment.contractId && ids.has(payment.contractId));
  }
  const out: Payment[] = [];
  for (let i = 0; i < contractIds.length; i += 10) {
    const chunk = contractIds.slice(i, i + 10);
    const snap = await getDocs(query(collection(db, NS + '_payments'), where('contractId', 'in', chunk)));
    out.push(...mapSnap(snap));
  }
  return out;
}

/** every payment touching one owner: by owner units (chunked `in`) or explicit ownerName */
export async function fetchOwnerPayments(ownerName: string, unitIds: string[]): Promise<Payment[]> {
  if (isLocalMode) {
    const ids = new Set(unitIds);
    return readLocalCollection<Payment>('payments').filter(
      (payment) => live(payment) && (ids.has(payment.unitId || '') || (!!ownerName && payment.ownerName === ownerName)),
    );
  }
  const out: Payment[] = [];
  const seen = new Set<string>();
  const push = (arr: Payment[]) => arr.forEach((p) => { if (!seen.has(p.id)) { seen.add(p.id); out.push(p); } });
  for (let i = 0; i < unitIds.length; i += 10) {
    const chunk = unitIds.slice(i, i + 10);
    const snap = await getDocs(query(collection(db, NS + '_payments'), where('unitId', 'in', chunk)));
    push(mapSnap(snap));
  }
  if (ownerName) {
    const snap = await getDocs(query(collection(db, NS + '_payments'), where('ownerName', '==', ownerName)));
    push(mapSnap(snap));
  }
  return out;
}

/** peek the latest receipt numbers (INC/EXP/TRF) to keep numbering gap-free */
export async function peekReceiptMaxima(sample = 60): Promise<{ INC: number; EXP: number; TRF: number }> {
  const res = { INC: 0, EXP: 0, TRF: 0 };
  try {
    if (isLocalMode) {
      readLocalCollection<Payment>('payments').forEach((p) => {
        const m = String(p.receiptNo || '').match(/^(INC|EXP|TRF)-(\d+)$/);
        if (m) res[m[1] as 'INC' | 'EXP' | 'TRF'] = Math.max(res[m[1] as 'INC' | 'EXP' | 'TRF'], Number(m[2]));
      });
      return res;
    }
    const snap = await getDocs(query(collection(db, NS + '_payments'), orderBy('receiptNo', 'desc'), limit(sample)));
    mapSnap(snap).forEach((p) => {
      const m = String(p.receiptNo || '').match(/^(INC|EXP|TRF)-(\d+)$/);
      if (m) {
        const v = parseInt(m[2], 10);
        if (v > res[m[1] as 'INC' | 'EXP' | 'TRF']) res[m[1] as 'INC' | 'EXP' | 'TRF'] = v;
      }
    });
  } catch (e) {
    console.warn('peekReceipts failed', e);
  }
  return res;
}
