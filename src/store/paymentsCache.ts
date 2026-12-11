import { create } from 'zustand';
import type { Payment } from '../types/models';
import { fetchPaymentsInRange } from '../services/queries';

/* ============================================================
   PAYMENTS CACHE — Spark read-economy.
   Dashboard, the five Reports, Aging and Client history all need
   the same movement set. We fetch ONE date-bounded query per
   `to` date ("everything up to end of period"), keep it in the
   store, and reuse it while the user moves between tabs. Changing
   the end date or writing a payment invalidates it.
   No onSnapshot is opened here.
   ============================================================ */

const MAX_DOCS = 5000;

export interface PaymentsCacheEntry {
  payments: Payment[];
  partial: boolean; // true when the limit was hit (oldest rows may be missing)
  loadedAt: number;
}

interface CacheState {
  entries: Record<string, PaymentsCacheEntry>;
  loading: Record<string, boolean>;
  ensure: (to: string) => Promise<PaymentsCacheEntry>;
  invalidate: () => void;
}

const inflight = new Map<string, Promise<PaymentsCacheEntry>>();

export const usePaymentsCache = create<CacheState>((set, get) => ({
  entries: {},
  loading: {},

  ensure: async (to) => {
    const key = 'upto:' + to;
    const hit = get().entries[key];
    if (hit && Date.now() - hit.loadedAt < 60_000) return hit;

    const pending = inflight.get(key);
    if (pending) return pending;

    set((s) => ({ loading: { ...s.loading, [key]: true } }));
    const p = (async () => {
      try {
        const payments = await fetchPaymentsInRange(undefined, to, MAX_DOCS);
        const entry: PaymentsCacheEntry = {
          payments,
          partial: payments.length >= MAX_DOCS,
          loadedAt: Date.now(),
        };
        set((s) => ({ entries: { ...s.entries, [key]: entry } }));
        return entry;
      } finally {
        inflight.delete(key);
        set((s) => {
          const loading = { ...s.loading };
          delete loading[key];
          return { loading };
        });
      }
    })();
    inflight.set(key, p);
    return p;
  },

  invalidate: () => {
    inflight.clear();
    set({ entries: {}, loading: {} });
  },
}));

/** force a fresh read the next time this end-date is requested */
export function invalidatePaymentsCache(): void {
  usePaymentsCache.getState().invalidate();
}
