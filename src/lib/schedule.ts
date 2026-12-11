import type { Clause, Contract, Installment, Payment, Unit } from '../types/models';
import { addMonthsISO, monthsBetween, todayISO } from './format';
import { unitAddress, unitCode, unitCommissionPct } from './codes';

/* ============================================================
   RENT SCHEDULE — auto-generated on contract activation.
   Long term: monthly installments ANCHORED to the contract start
   date. When no explicit payment day is configured the start
   date's day-of-month is used, so a contract starting 10/12/2026
   bills on the 10th of every month (10/12/2026 → 10/01/2027 → …)
   and never shifts to month-end. When a payment day (1..28) is
   configured, the first installment is the first occurrence of
   that day ON or AFTER the start date.
   Short term: single charge on arrival.
   ============================================================ */

export function generateSchedule(contract: Partial<Contract>, postedAt?: string): Installment[] {
  const sched: Installment[] = [];
  if (contract.type === 'long') {
    const rent = Number(contract.rent || 0);
    if (rent > 0 && contract.dateFrom && contract.dateTo && contract.dateTo > contract.dateFrom) {
      const d = new Date(contract.dateFrom + 'T00:00:00');
      const y = d.getFullYear();
      const m = d.getMonth();
      const startDay = d.getDate();
      // anchor to the start date when no explicit payment day is set
      const day = Math.min(28, Math.max(1, Number(contract.paymentDay || startDay || 1)));
      const dayStr = String(day).padStart(2, '0');
      const monthStr = String(m + 1).padStart(2, '0');
      let cursor = startDay <= day ? `${y}-${monthStr}-${dayStr}` : addMonthsISO(`${y}-${monthStr}-${dayStr}`, 1);
      let count = 0;
      while (cursor <= contract.dateTo && count < 120) {
        sched.push({ dueDate: cursor, postedAt: sched.length === 0 ? postedAt || cursor : cursor, amount: rent, paidAmount: 0, status: 'due' });
        cursor = addMonthsISO(cursor, 1);
        count++;
      }
    }
  } else if (Number(contract.total || 0) > 0 && contract.dateFrom) {
    // short term: single charge on arrival
    sched.push({ dueDate: contract.dateFrom, postedAt: postedAt || contract.dateFrom, amount: Number(contract.total), paidAmount: 0, status: 'due' });
  }
  return sched;
}

export function scheduleTotal(contract?: Contract | null): number {
  return (contract?.schedule || []).reduce((a, i) => a + Number(i.amount || 0), 0);
}

/** credits that settle rent installments: tenant payments (income)
 *  plus deposit amounts applied to damages / arrears (non-cash credit) */
export function isRentCredit(p: Payment): boolean {
  if (p.type === 'income') return (p.category || 'Rent') !== 'Deposit';
  return p.type === 'expense' && (p.category || '') === 'Deposit Applied';
}

/** allocate linked credits to installments (earliest unpaid first) — recomputed from payments */
export function markSchedulePaid(contract: Contract, payments: Payment[]): Installment[] {
  if (!contract.schedule) return contract.schedule || [];
  const sched: Installment[] = contract.schedule.map((i) => ({ ...i, paidAmount: 0, status: 'due' as const }));
  const pays = payments
    .filter((p) => p.contractId === contract.id && isRentCredit(p))
    .sort((a, b) => a.date.localeCompare(b.date));
  for (const p of pays) {
    let rest = Number(p.amount || 0);
    for (const inst of sched) {
      if (rest <= 0) break;
      if (inst.status === 'paid') continue;
      const need = Number(inst.amount) - Number(inst.paidAmount);
      const apply = Math.min(need, rest);
      inst.paidAmount += apply;
      rest -= apply;
      inst.status = inst.paidAmount >= inst.amount ? 'paid' : 'partial';
    }
  }
  const today = todayISO();
  sched.forEach((i) => {
    if (i.status === 'due' && i.dueDate < today) i.status = 'overdue';
  });
  return sched;
}

/** rent/fee payments collected for a contract — deposits excluded (held liability) */
export function paidForContract(contractId: string, payments: Payment[]): number {
  return payments
    .filter((p) => p.contractId === contractId && p.type === 'income' && (p.category || 'Rent') !== 'Deposit')
    .reduce((a, p) => a + Number(p.amount || 0), 0);
}

export function depositPaidForContract(contractId: string, payments: Payment[]): number {
  return payments
    .filter((p) => p.contractId === contractId && p.type === 'income' && (p.category || '') === 'Deposit')
    .reduce((a, p) => a + Number(p.amount || 0), 0);
}

export function contractDurationLabel(c: Contract, lang: 'ar' | 'en'): string {
  const monthsLbl = lang === 'ar' ? 'أشهر' : 'months';
  const nightsLbl = lang === 'ar' ? 'ليالٍ' : 'nights';
  if (!c.dateFrom || !c.dateTo) return '—';
  if (c.type === 'long') {
    return `${Math.max(1, Math.round(monthsBetween(c.dateFrom, c.dateTo)))} ${monthsLbl}`;
  }
  const d1 = new Date(c.dateFrom + 'T00:00:00').getTime();
  const d2 = new Date(c.dateTo + 'T00:00:00').getTime();
  return `${Math.max(1, Math.round((d2 - d1) / 86400000))} ${nightsLbl}`;
}

/* ============================================================
   CLAUSES — snapshot copied from the Settings template into the
   contract at creation time (editing the template later never
   changes old contracts).
   Locked clauses auto-fill from the contract data.
   ============================================================ */

export function buildClauseSnapshot(templates: Clause[]): Clause[] {
  return templates
    .slice()
    .sort((a, b) => (a.order || 0) - (b.order || 0))
    .map((cl) => ({
      title: cl.title,
      autoKey: cl.autoKey || '',
      text: cl.text || '',
      locked: !!cl.locked,
      required: !!cl.required,
    }));
}

export interface ClauseContext {
  tenant: string;
  phone: string;
  unit?: Unit | null;
  dateFrom: string;
  dateTo: string;
  type?: 'long' | 'short';
  amount: number;
  deposit: number;
  paymentDay: number;
  currency?: string;
}

export type ClauseLang = 'ar' | 'en' | 'bilingual';

export function clauseAutoText(cl: Clause, ctx: ClauseContext, lang: ClauseLang): string {
  if (!cl.autoKey) return cl.text || '';
  // build each language once (the parts builder never re-enters this function)
  const ar = clauseAutoTextParts(cl, ctx, 'ar');
  const en = clauseAutoTextParts(cl, ctx, 'en');
  if (lang === 'bilingual') return `${ar}\n${en}`;
  if (lang === 'ar') return ar;
  return en;
}

function clauseAutoTextParts(cl: Clause, ctx: ClauseContext, lang: 'ar' | 'en'): string {
  const cur = ctx.currency || 'EGP';
  const money = (n: number) => `${cur} ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  switch (cl.autoKey) {
    case 'parties':
      return (
        lang === 'ar'
          ? 'أولًا: الشركة ممثلة بإدارة الأملاك — ثانيًا: المستأجر ' + ctx.tenant
          : 'First: The Company (Property Management Office). Second: The Tenant ' + ctx.tenant
      ) + (ctx.tenant ? ` (${ctx.phone})` : '');
    case 'unit':
      return (lang === 'ar' ? 'الوحدة المؤجرة: ' : 'The rented unit: ') + (ctx.unit ? unitAddress(ctx.unit) : '') + ' — [' + (ctx.unit ? unitCode(ctx.unit) : '') + ']';
    case 'duration':
      return (lang === 'ar' ? 'مدة العقد من ' : 'Contract duration from ') + ctx.dateFrom + ' ' + (lang === 'ar' ? 'إلى' : 'to') + ' ' + ctx.dateTo;
    case 'rent':
      return (lang === 'ar' ? 'قيمة الإيجار: ' : 'Rent amount: ') + money(ctx.amount) + (ctx.type === 'long' ? (lang === 'ar' ? ' شهريًا' : ' per month') : '');
    case 'deposit':
      return (lang === 'ar' ? 'مبلغ التأمين: ' : 'Security deposit: ') + money(ctx.deposit) + ' — ' + (lang === 'ar' ? 'يُحتفظ به ولا يُعد دخلًا' : 'held as liability, not income');
    case 'payment_day':
      return (lang === 'ar' ? 'يوم السداد الشهري: اليوم ' : 'Monthly payment day: day ') + ctx.paymentDay + (lang === 'ar' ? ' من كل شهر' : ' of each month');
    default:
      return cl.text || '';
  }
}

/** commission taken on a payment — unit commission by contract type */
export function commissionForPayment(p: Payment, unit?: Unit | null, contract?: Contract | null): number {
  if (!unit) return 0;
  let ctype: 'long' | 'short' | null = null;
  if (p.contractId && contract) ctype = contract.type || null;
  else if (p.reservationId) ctype = 'short';
  return Number(p.amount || 0) * (unitCommissionPct(unit, ctype) / 100);
}
