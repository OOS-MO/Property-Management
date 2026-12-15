import type { Clause, Contract, Installment, OwnerAgreement, Payment, Unit } from '../types/models';
import { monthsBetween, todayISO } from './format';
import { unitAddress, unitCode, unitCommissionPct } from './codes';

/* ============================================================
   RENT SCHEDULE — auto-generated on contract activation.
   Long term: monthly installments ANCHORED to the contract start
   date. Every installment is computed from the ORIGINAL anchor day
   (never from the previous installment), clamped to the month end:
     start 31/01 → 31/01, 28/02, 31/03, 30/04 …   (no drift)
     start 29/12 → 29/12, 29/01, 28/02 (29/02 leap), 29/03 …
   When an explicit payment day (1..28) is configured, the first
   installment is the first occurrence of that day ON or AFTER the
   start date.
   Short term: single charge on arrival.
   ============================================================ */

function isoOf(y: number, m: number, day: number): string {
  return `${y}-${String(m + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** the `day`-th of month (y, m) clamped to the last day of that month */
function clampedISO(y: number, m: number, day: number): string {
  const first = new Date(y, m, 1); // normalises month overflow (m = 12 → January of y+1)
  const yy = first.getFullYear();
  const mm = first.getMonth();
  const dim = new Date(yy, mm + 1, 0).getDate();
  return isoOf(yy, mm, Math.min(day, dim));
}

export function generateSchedule(contract: Partial<Contract>, postedAt?: string): Installment[] {
  const sched: Installment[] = [];
  if (contract.type === 'long') {
    const rent = Number(contract.rent || 0);
    if (rent > 0 && contract.dateFrom && contract.dateTo && contract.dateTo > contract.dateFrom) {
      const d = new Date(contract.dateFrom + 'T00:00:00');
      const y = d.getFullYear();
      const m = d.getMonth();
      const startDay = d.getDate();
      const explicit = Math.min(31, Math.max(0, Number(contract.paymentDay || 0)));
      const anchorDay = explicit || startDay;
      // explicit day earlier than the start day → first due date is next month
      const firstOffset = explicit && startDay > explicit ? 1 : 0;
      for (let k = 0; k < 120; k++) {
        const due = clampedISO(y, m + firstOffset + k, anchorDay);
        if (due > contract.dateTo) break;
        sched.push({
          dueDate: due,
          postedAt: sched.length === 0 ? postedAt || due : due,
          amount: rent,
          paidAmount: 0,
          status: 'due',
        });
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
      ) + (ctx.tenant && ctx.phone ? ` (${ctx.phone})` : '');
    case 'unit':
      return (lang === 'ar' ? 'الوحدة المؤجرة: ' : 'The rented unit: ') + (ctx.unit ? unitAddress(ctx.unit) : '') + ' — [' + (ctx.unit ? unitCode(ctx.unit) : '') + ']';
    case 'duration':
      return (lang === 'ar' ? 'مدة العقد من ' : 'Contract duration from ') + ctx.dateFrom + ' ' + (lang === 'ar' ? 'إلى' : 'to') + ' ' + ctx.dateTo;
    case 'rent': {
      const sched = ctx.type === 'long' ? generateSchedule({ type: 'long', rent: ctx.amount, dateFrom: ctx.dateFrom, dateTo: ctx.dateTo, paymentDay: ctx.paymentDay }) : [];
      const total = sched.length ? ctx.amount * sched.length : ctx.amount;
      const tail = sched.length
        ? lang === 'ar'
          ? ` — ${sched.length} دفعة، الإجمالي ${money(total)}`
          : ` — ${sched.length} installments, total ${money(total)}`
        : '';
      return (lang === 'ar' ? 'قيمة الإيجار: ' : 'Rent amount: ') + money(ctx.amount) + (ctx.type === 'long' ? (lang === 'ar' ? ' شهريًا' : ' per month') : '') + tail;
    }
    case 'deposit':
      return (lang === 'ar' ? 'مبلغ التأمين: ' : 'Security deposit: ') + money(ctx.deposit) + ' — ' + (lang === 'ar' ? 'يُحتفظ به ولا يُعد دخلًا' : 'held as liability, not income');
    case 'payment_day': {
      if (ctx.type !== 'long') return lang === 'ar' ? 'يُسدَّد كامل المبلغ عند الوصول.' : 'The full amount is due on arrival.';
      const startDay = ctx.dateFrom ? Number(ctx.dateFrom.slice(8, 10)) : 0;
      const explicit = Number(ctx.paymentDay || 0);
      const day = explicit || startDay;
      const first = generateSchedule({ type: 'long', rent: 1, dateFrom: ctx.dateFrom, dateTo: ctx.dateTo, paymentDay: explicit })[0]?.dueDate;
      const ar = explicit
        ? `يوم السداد الشهري: اليوم ${day} من كل شهر (وفي الشهور الأقصر يُستحق في آخر يوم منه)`
        : `يوم السداد الشهري: يوم بدء العقد (اليوم ${day}) من كل شهر (وفي الشهور الأقصر يُستحق في آخر يوم منه)`;
      const en = explicit
        ? `Monthly payment day: day ${day} of each month (in shorter months, the last day of the month)`
        : `Monthly payment day: the contract start day (day ${day}) of each month (in shorter months, the last day of the month)`;
      return lang === 'ar' ? ar + (first ? `. أول دفعة بتاريخ ${first}` : '') : en + (first ? `. First installment due ${first}` : '');
    }
    default:
      return cl.text || '';
  }
}

/* ============================================================
   COMMISSION — ONE rule used by every screen (statements,
   dashboard, reports, client report, portal):
     1. the contract's own commission % (copied from the owner
        agreement when the contract was created) — long/short
        contract payments;
     2. otherwise the owner agreement ACTIVE on the payment date,
        by stay type (reservation = short, contract = its type);
     3. otherwise the unit's commission % (legacy fallback).
   ============================================================ */

/** lets the data store feed agreements/contracts to commission lookups without a
 *  hard import (keeps this module usable from headless scripts) */
let dataSource: () => { agreements: OwnerAgreement[]; contracts: Contract[] } = () => ({ agreements: [], contracts: [] });
export function registerCommissionDataSource(fn: typeof dataSource): void {
  dataSource = fn;
}

function agreementOnDate(unitId: string, iso: string, agreements: OwnerAgreement[]): OwnerAgreement | undefined {
  const list = agreements.filter((a) => a.unitId === unitId);
  const active = list.find((a) => a.status === 'active' && (!a.startDate || iso >= a.startDate) && (!a.endDate || iso <= a.endDate));
  return active || list.find((a) => a.status === 'active');
}

/** effective commission percentage for a payment */
export function commissionPctFor(
  p: Payment,
  unit?: Unit | null,
  contract?: Contract | null,
  agreements?: OwnerAgreement[],
): number {
  const con = contract || (p.contractId ? dataSource().contracts.find((c) => c.id === p.contractId) : undefined);
  if (con && con.commissionPct !== undefined && con.commissionPct !== null) return Number(con.commissionPct) || 0;

  const ctype: 'long' | 'short' | null = con ? con.type || 'long' : p.reservationId ? 'short' : null;
  const unitId = p.unitId || con?.unitId || '';
  const ag = unitId ? agreementOnDate(unitId, p.date || '', agreements || dataSource().agreements) : undefined;
  if (ag) {
    if (ctype === 'short') return Number(ag.commissionShort ?? 0);
    if (ctype === 'long') return Number(ag.commissionLong ?? 0);
  }
  return unit ? unitCommissionPct(unit, ctype) : 0;
}

/** commission taken on a payment */
export function commissionForPayment(
  p: Payment,
  unit?: Unit | null,
  contract?: Contract | null,
  agreements?: OwnerAgreement[],
): number {
  if (!unit && !contract && !p.contractId) return 0;
  return Math.round(Number(p.amount || 0) * commissionPctFor(p, unit, contract, agreements)) / 100; // rounded to the piastre
}
