import { create } from 'zustand';
import { EN } from './en';
import { AR } from './ar';

export type Lang = 'ar' | 'en';

interface LangState {
  lang: Lang;
  setLang: (l: Lang) => void;
}

const saved = (typeof localStorage !== 'undefined' ? localStorage.getItem('oos_lang') : null) as Lang | null;

export const useLangStore = create<LangState>((set) => ({
  lang: saved === 'en' ? 'en' : 'ar',
  setLang: (l) => {
    localStorage.setItem('oos_lang', l);
    set({ lang: l });
  },
}));

/** translate — falls back to EN then to the key itself */
export function t(key: string): string {
  const lang = useLangStore.getState().lang;
  const d = lang === 'ar' ? AR : EN;
  if (d[key] !== undefined) return d[key];
  if (EN[key] !== undefined) return EN[key];
  return key;
}

/** bilingual pair for print documents (always shows both languages) */
export function tb(key: string): string {
  return `${EN[key] ?? key} / ${AR[key] ?? key}`;
}

/** apply <html lang/dir> — call once on boot and on every language change */
export function applyDocumentLang(l: Lang) {
  document.documentElement.lang = l;
  document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr';
}
