import type { Clause, Contract, Unit } from '../types/models';
import { buildClauseSnapshot, clauseAutoText, type ClauseContext, type ClauseLang } from './schedule';
import { getSettings } from '../store/settings';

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
    // no explicit payment day → the contract start day is the monthly due day
    paymentDay: Number(c.paymentDay || (c.dateFrom ? Number(c.dateFrom.slice(8, 10)) : 1)),
    currency: currency || s.currency || 'EGP',
  };
}

/** clauses in display order, auto-filled where locked */
export function contractClauses(c: Contract, clauseTemplates: Clause[], unit?: Unit | null): RenderedClause[] {
  const snapshot = Array.isArray(c.clauses) ? c.clauses : [];
  const source: Clause[] = snapshot.length ? snapshot : buildClauseSnapshot(clauseTemplates);
  const ctx = clauseContext(c, unit);
  const lang: ClauseLang = c.clauseMode === 'english' ? 'en' : 'bilingual';

  return source
    .slice()
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .map((cl, i) => {
      const text = cl.locked ? clauseAutoText(cl, ctx, lang) : cl.text || '';
      return {
        title: cl.title,
        lines: text
          .split('\n')
          .map((l) => l.trim())
          .filter((l) => l !== ''),
        locked: !!cl.locked,
        order: cl.order ?? i,
      };
    });
}
