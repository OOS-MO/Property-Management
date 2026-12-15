import type { Clause, ClauseTemplate, Contract, Unit } from '../types/models';
import { buildClauseSnapshot, clauseAutoText, type ClauseContext, type ClauseLang } from './schedule';
import { getSettings } from '../store/settings';
import { hasArabic } from './print/bidi';

/* ============================================================
   CONTRACT CLAUSE RENDERING — shared by the contract preview and
   the printed contract.

   · source: the contract's clauseSnapshot, falling back to the
     active clause templates in Settings for legacy contracts
   · ordered by clause order
   · locked clauses auto-filled from the contract data
     (parties, unit, duration, rent, deposit, payment day)
   · each clause is split into display lines so Arabic and English
     paragraphs can each get their own direction (dir="auto")
   ============================================================ */

export interface RenderedClause {
  title: string;
  lines: string[];
  locked: boolean;
  order: number;
}

export function clauseContext(c: Contract, unit?: Unit | null, currency?: string): ClauseContext {
  const s = getSettings() as { currency?: string };
  return {
    tenant: c.tenantName || '',
    phone: c.tenantPhone || '',
    unit: unit || null,
    dateFrom: c.dateFrom || '',
    dateTo: c.dateTo || '',
    type: c.type,
    amount: Number(c.type === 'long' ? c.rent || 0 : c.total || 0),
    deposit: Number(c.deposit || 0),
    // 0 = no explicit day → anchored to the contract start date
    paymentDay: Number(c.paymentDay || 0),
    currency: currency || s.currency || 'EGP',
  };
}

/** known typos in clauses saved by earlier versions */
function fixTypos(t: string): string {
  return t.replace(/يُخطئ/g, 'يُخطِر').replace(/يخطئ/g, 'يُخطِر');
}

const baseTitle = (t: string) => t.split('/')[0].trim().toLowerCase();

/** keep ONE clause per topic (autoKey, else English title) — the variant that
 *  matches the contract's template set (bilingual / English). Protects old
 *  contracts whose snapshot mixed clauses from several template sets. */
export function pickTemplateSet(list: Clause[], lang: ClauseLang): Clause[] {
  const score = (cl: Clause) => {
    const ar = hasArabic(cl.title) || hasArabic(cl.text || '');
    return lang === 'en' ? (ar ? 1 : 2) : ar ? 2 : 1;
  };
  const best = new Map<string, Clause>();
  list.forEach((cl) => {
    const key = cl.autoKey || baseTitle(cl.title);
    const cur = best.get(key);
    if (!cur || score(cl) > score(cur)) best.set(key, cl);
  });
  const keep = new Set(best.values());
  return list.filter((cl) => keep.has(cl));
}

/** clauses in display order, auto-filled where locked */
export function contractClauses(c: Contract, clauseTemplates: ClauseTemplate[], unit?: Unit | null): RenderedClause[] {
  const lang: ClauseLang = c.clauseMode === 'english' ? 'en' : c.clauseMode === 'arabic' ? 'ar' : 'bilingual';
  const snapshot = Array.isArray(c.clauses) ? c.clauses : [];
  let source: Clause[];
  if (snapshot.length) {
    source = snapshot;
  } else {
    const wanted = lang === 'en' ? 'eg_en' : lang === 'ar' ? 'eg_ar' : 'eg_ar_en';
    let inSet = clauseTemplates.filter((x) => (x.templateSet || 'standard') === wanted);
    if (!inSet.length && lang === 'ar') inSet = clauseTemplates.filter((x) => x.templateSet === 'eg_ar_en');
    const std = clauseTemplates.filter((x) => (x.templateSet || 'standard') === 'standard');
    source = buildClauseSnapshot(inSet.length ? inSet : std.length ? std : clauseTemplates);
  }
  source = pickTemplateSet(source, lang);
  const ctx = clauseContext(c, unit);

  return source
    .slice()
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .map((cl, i) => {
      const text = fixTypos(cl.locked ? clauseAutoText(cl, ctx, lang) : cl.text || '');
      return {
        title: fixTypos(cl.title),
        lines: text
          .split('\n')
          .map((l) => l.trim())
          .filter((l) => l !== ''),
        locked: !!cl.locked,
        order: cl.order ?? i,
      };
    });
}
