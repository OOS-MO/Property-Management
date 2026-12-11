import { create } from 'zustand';
import { doc, getDoc, onSnapshot } from 'firebase/firestore';
import { db, isLocalMode, NS } from '../firebase/client';
import { readLocalValue, writeLocalValue } from '../lib/localDatabase';
import { BRAND_LINE1, BRAND_LINE2 } from '../lib/brand';
import type { Settings } from '../types/models';

/* ============================================================
   SETTINGS — oosrental_settings/global
   The only small doc kept on a real-time snapshot (cheap, 1 doc)
   ============================================================ */

const DEFAULTS: Settings = {
  company: BRAND_LINE1, // stacked brand: line 1 "OOS", line 2 "Property Management"
  tagline: BRAND_LINE2,
  logo: '',
  currency: 'EGP',
  currencies: ['EGP'],
  exchangeRate: 1,
  bankNames: ['NBE', 'CIB', 'QNB', 'HSBC', 'AAIB'],
  paymentMethods: ['Cash', 'Bank Transfer', 'InstaPay', 'Vodafone Cash', 'Card'],
  address: '',
  phone: '',
  email: '',
  defaultCommissionShort: 20,
  defaultCommissionLong: 10,
  maxExpenseWithoutApproval: 2000,
};

interface SettingsState {
  settings: Settings;
  subscribed: boolean;
  subscribe: () => () => void; // returns unsubscribe
  saveSettings: (patch: Record<string, unknown>) => Promise<void>;
  clearLogo: () => Promise<void>;
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  settings: { ...DEFAULTS },
  subscribed: false,
  subscribe: () => {
    if (get().subscribed) return () => undefined;
    set({ subscribed: true });
    if (isLocalMode) {
      set({ settings: { ...DEFAULTS, ...readLocalValue<Record<string, unknown>>('settings', {}) } as Settings });
      return () => set({ subscribed: false });
    }
    const unsub = onSnapshot(
      doc(db, NS + '_settings', 'global'),
      (snap) => {
        if (snap.exists()) {
          set({ settings: { ...DEFAULTS, ...snap.data() } as Settings });
        }
      },
      (err) => console.error('settings snapshot error', err),
    );
    return () => {
      unsub();
      set({ subscribed: false });
    };
  },
  saveSettings: async (patch) => {
    if (isLocalMode) {
      writeLocalValue('settings', { ...readLocalValue<Record<string, unknown>>('settings', {}), ...patch });
      set({ settings: { ...get().settings, ...patch } as Settings });
      return;
    }
    const { setDoc } = await import('firebase/firestore');
    await setDoc(doc(db, NS + '_settings', 'global'), patch, { merge: true });
  },
  clearLogo: async () => {
    if (isLocalMode) {
      const settings = { ...readLocalValue<Record<string, unknown>>('settings', {}) };
      delete settings.logo;
      writeLocalValue('settings', settings);
      set({ settings: { ...get().settings, logo: '' } });
      return;
    }
    const { setDoc, deleteField } = await import('firebase/firestore');
    await setDoc(doc(db, NS + '_settings', 'global'), { logo: deleteField() }, { merge: true });
  },
}));

/** read settings synchronously outside React */
export function getSettings(): Settings {
  return useSettingsStore.getState().settings;
}

/** one-off settings fetch (used before login) */
export async function fetchSettingsOnce(): Promise<void> {
  if (isLocalMode) {
    useSettingsStore.setState({
      settings: { ...DEFAULTS, ...readLocalValue<Record<string, unknown>>('settings', {}) } as Settings,
    });
    return;
  }
  const snap = await getDoc(doc(db, NS + '_settings', 'global'));
  if (snap.exists()) {
    useSettingsStore.setState({ settings: { ...DEFAULTS, ...snap.data() } as Settings });
  }
}
