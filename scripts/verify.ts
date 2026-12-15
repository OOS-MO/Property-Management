/* Verification of the accounting / scheduling logic added in this update. */
import { generateSchedule, paidForContract, markSchedulePaid } from '../src/lib/schedule.ts';
import { paymentStatusOf, reservationPaidAmount, keyHolderFeeCharges, occupancyRows } from '../src/lib/stays.ts';
import { buildOwnerStatement } from '../src/lib/ownerStatement.ts';
import type { Contract, OwnerAgreement, Payment, Reservation, Unit } from '../src/types/models.ts';
import { commissionForPayment, commissionPctFor } from '../src/lib/schedule.ts';

const unit = (id: string, code: string, owner: string): Unit => ({ id, code, name: code, ownerName: owner, owner, managementType: 'key_holder', commissionPct: 10 });
const units: Unit[] = [unit('u1', 'MB1-1-109', 'Ahmed Sami'), unit('u2', 'FD1A-1-7', 'Ahmed Sami'), unit('u3', '0001', 'Mona Adel')];
const agreements: OwnerAgreement[] = [
  { id: 'a1', agreementNo: 'OA-0001', unitId: 'u1', ownerName: 'Ahmed Sami', managementType: 'key_holder', keyHolderFee: 250, startDate: '2026-01-05', status: 'active' },
  { id: 'a2', agreementNo: 'OA-0002', unitId: 'u2', ownerName: 'Ahmed Sami', managementType: 'full', startDate: '2026-01-01', status: 'active' },
];

const contract: Contract = {
  id: 'c1', contractNo: 'C-00001', unitId: 'u2', tenantName: 'Sara Nabil', type: 'long',
  dateFrom: '2026-12-11', dateTo: '2027-12-10', status: 'active', rent: 30000, deposit: 30000,
  paymentDay: 11, activatedAt: '2026-12-11',
  schedule: generateSchedule({ type: 'long', dateFrom: '2026-12-11', dateTo: '2027-12-10', rent: 30000, paymentDay: 11 }, '2026-12-11'),
};
const payments: Payment[] = [
  { id: 'p1', type: 'income', date: '2026-12-11', amount: 30000, category: 'Rent', receiptNo: 'INC-0001', contractId: 'c1', unitId: 'u2', ownerName: 'Ahmed Sami' },
  { id: 'p2', type: 'income', date: '2026-12-11', amount: 30000, category: 'Deposit', receiptNo: 'INC-0002', contractId: 'c1', unitId: 'u2', ownerName: 'Ahmed Sami' },
  { id: 'p3', type: 'income', date: '2026-12-12', amount: 120, category: 'Rent', receiptNo: 'INC-0003', reservationId: 'r1', unitId: 'u1', ownerName: 'Ahmed Sami' },
];
const reservations: Reservation[] = [
  { id: 'r1', unitId: 'u1', clientId: 'cl1', checkIn: '2026-12-11', checkOut: '2026-12-15', rateMode: 'daily', rate: 50, total: 200, status: 'confirmed' },
];

const assert = (label: string, cond: boolean, detail?: unknown) => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${detail !== undefined ? ' -> ' + JSON.stringify(detail) : ''}`);
  if (!cond) process.exitCode = 1;
};

// 1 — schedule anchored to the start day, never month-end
const dueDates = contract.schedule!.map((i) => i.dueDate);
assert('schedule anchored on day 11', dueDates.slice(0, 3).join(',') === '2026-12-11,2027-01-11,2027-02-11', dueDates.slice(0, 3));
assert('first invoice posted on activation', contract.schedule![0].postedAt === '2026-12-11', contract.schedule![0]);
assert('second invoice posts on its due date', contract.schedule![1].postedAt === '2027-01-11', contract.schedule![1]);

// 2 — deposits never count as rent payments
assert('deposit excluded from contract paid', paidForContract('c1', payments) === 30000, paidForContract('c1', payments));

// 3 — consistent payment status
assert('paid when paid >= total', paymentStatusOf(200, 200) === 'paid');
assert('partial when 0 < paid < total', paymentStatusOf(200, 120) === 'partial');
assert('unpaid when paid <= 0', paymentStatusOf(200, 0) === 'unpaid');
assert('reservation paid excludes deposit', reservationPaidAmount('r1', payments) === 120, reservationPaidAmount('r1', payments));

// 4 — key holder fee charges per unit
const fees = keyHolderFeeCharges(agreements, units, undefined, '2026-03-20');
assert('key holder fee is MONTHLY: Jan/Feb/Mar 5th = 3 charges', fees.length === 3 && fees.every((f) => f.amount === 250) && fees[2].date === '2026-03-05' && fees[0].unitCode === 'MB1-1-109', fees);
assert('key holder fee: month-end day clamps (31st → 28th)', keyHolderFeeCharges([{ ...agreements[0], startDate: '2026-01-31' }], units, undefined, '2026-03-31').map((f) => f.date).join() === '2026-01-31,2026-02-28,2026-03-31');
assert('key holder fee respects unit scope', keyHolderFeeCharges(agreements, units, ['u2']).length === 0);

// 5 — occupancy rows
const rows = occupancyRows(units, reservations, [contract], [], payments);
assert('occupancy rows = 1 reservation + 1 contract', rows.length === 2, rows.map((r) => r.key));
const resRow = rows.find((r) => r.kind === 'reservation')!;
assert('reservation row shows Partial Pay', resRow.paymentStatus === 'partial' && resRow.paid === 120, resRow);
const conRow = rows.find((r) => r.kind === 'contract')!;
assert('contract row shows Partial Pay', conRow.paymentStatus === 'partial', conRow.paymentStatus);

// 6 — owner statement: key holder fee as DR, unit filter accurate
const t = (k: string) => k;
const full = buildOwnerStatement({ payments, units, agreements, expenseCategories: [], unitIds: ['u1', 'u2'], t, lang: 'en', to: '2026-12-31' });
assert('owner income excludes deposit', full.totals.totalIncome === 30120, full.totals.totalIncome);
assert('key holder fee deducted (DR) — 12 months', full.totals.keyHolderFees === 3000, full.totals.keyHolderFees);
assert('net balance = income - commission (full-mgmt unit only) - key-holder fee', Math.abs(full.totals.netBalance - (30120 - 3000 - 3000)) < 0.01, full.totals.netBalance);
const scoped = buildOwnerStatement({ payments, units, agreements, expenseCategories: [], unitIds: ['u2'], t, lang: 'en', to: '2026-12-31' });
assert('unit filter removes fee + other unit income', scoped.totals.totalIncome === 30000 && scoped.totals.keyHolderFees === 0, scoped.totals);

// 7 — statement rows keep DR/CR sides
const feeRow = full.rows.find((r) => r.type === 'keyHolderFeeCharged')!;
assert('fee row is DR with agreement reference', feeRow.dr === 250 && feeRow.desc.includes('OA-0001'), feeRow);

// 8 — activation re-run is idempotent for paid amounts
const paidSched = markSchedulePaid(contract, payments);
assert('paid installment recomputed from receipts', paidSched[0].status === 'paid' && paidSched[1].status === 'due', paidSched.map((i) => i.status));
assert('postedAt survives re-marking', paidSched[0].postedAt === '2026-12-11', paidSched[0].postedAt);

console.log('\nVerification finished.');

// ---- Phase 6 additions ----
// withholding tax: gross settles, cash is net, tax is a credit asset
{
  const { figures } = await import('../src/lib/analytics.ts');
  const pays: Payment[] = [{ id: 'w', type: 'income', date: '2026-12-05', amount: 1000, category: 'Commission', unitId: 'u2', withholdingRate: 5, withholdingAmount: 50 } as Payment];
  const f = figures([], [], pays, units, { from: '2026-12-01', to: '2026-12-31' }) as any;
  assert('withholding credit = 50', f.withholdingCredit === 50, f.withholdingCredit);
  assert('cash in is net of withholding (950)', f.cashBalance === 950, f.cashBalance);
}
// accounts receivable: unpaid overdue rent shows as overdue row
{
  const { buildReceivables, summarizeAR } = await import('../src/lib/receivables.ts');
  const c = { id: 'cx', contractNo: 'C-X', unitId: 'u2', tenantName: 'T', type: 'long', dateFrom: '2026-10-11', dateTo: '2027-10-10', status: 'active', rent: 1000, deposit: 0, paymentDay: 11,
    schedule: [{ dueDate: '2026-10-11', postedAt: '', amount: 1000, paidAmount: 0, status: 'due' }, { dueDate: '2026-11-11', postedAt: '', amount: 1000, paidAmount: 0, status: 'due' }] } as unknown as Contract;
  const r = buildReceivables({ contracts: [c], reservations: [], payments: [], units, clients: [], agreements: [], owners: [], asOf: '2026-12-13' } as any);
  const s = summarizeAR(r.rows, r.aging, units, [c], []);
  assert('AR total 2000 with 2 overdue', s.total === 2000 && s.overdueCount === 2, JSON.stringify(s));
}

// ---- Phase 1 additions ----
// 1 — schedule anchored on start day 29/30/31, clamped to month end, no drift
{
  const mk = (from: string, to: string) => generateSchedule({ type: 'long', dateFrom: from, dateTo: to, rent: 1000 }, from).map((i) => i.dueDate);
  const a = mk('2026-01-31', '2026-06-30');
  assert('start 31/01 → 28/02, 31/03, 30/04, 31/05, 30/06', a.join(',') === '2026-01-31,2026-02-28,2026-03-31,2026-04-30,2026-05-31,2026-06-30', a);
  const b = mk('2027-12-29', '2028-04-28');
  assert('start 29/12 leap year → 29/02/2028', b.join(',') === '2027-12-29,2028-01-29,2028-02-29,2028-03-29', b);
}
// 2 — contract commission overrides agreement/unit
{
  const pay: Payment = { id: 'x', type: 'income', date: '2026-12-11', amount: 1000, category: 'Rent', contractId: 'c9', unitId: 'u2' };
  const { commissionForPayment } = await import('../src/lib/schedule.ts');
  const c9 = { ...contract, id: 'c9', commissionPct: 10 };
  assert('contract commission 10% → 100', commissionForPayment(pay, units[1], c9, agreements) === 100);
}
// 3 — cash balance ignores non-cash deposit application
{
  const { figures } = await import('../src/lib/analytics.ts');
  const pays: Payment[] = [
    { id: 'a', type: 'income', date: '2026-12-01', amount: 1000, category: 'Deposit', contractId: 'c1', unitId: 'u2' },
    { id: 'b', type: 'expense', date: '2026-12-02', amount: 400, category: 'Deposit Applied', method: 'Adjustment — No Cash', unitId: 'u2' },
  ];
  const f = figures([], [], pays, units, { from: '2026-12-01', to: '2026-12-31' });
  assert('cash balance = 1000 (non-cash excluded)', f.cashBalance === 1000, f.cashBalance);
  assert('Deposit Applied not an expense', f.expenses === 0, f.expenses);
}

// ---- Phase 4 additions ----
// payment day: explicit day drives due dates, clamped on short months
{
  const mk = (from: string, to: string, day: number) => generateSchedule({ type: 'long', dateFrom: from, dateTo: to, rent: 1000, paymentDay: day }, from).map((i) => i.dueDate);
  const a = mk('2027-12-09', '2028-04-30', 30);
  assert('payment day 30: Dec 30, Jan 30, Feb 29 (leap), Mar 30, Apr 30', a.join(',') === '2027-12-30,2028-01-30,2028-02-29,2028-03-30,2028-04-30', a);
  const b = mk('2027-12-09', '2028-03-30', 5);
  assert('payment day 5 < start day 9 → first due next month', b.join(',') === '2028-01-05,2028-02-05,2028-03-05', b);
  const c = mk('2027-12-09', '2028-02-28', 0);
  assert('blank day → anchored to start date (9th)', c.join(',') === '2027-12-09,2028-01-09,2028-02-09', c);
}
// clauses: one template set, typos, payment-day text
{
  const { contractClauses, pickTemplateSet } = await import('../src/lib/contractClauses.ts');
  const { clauseAutoText } = await import('../src/lib/schedule.ts');
  const tpl: any[] = [
    { id: '1', title: 'Parties', autoKey: 'parties', locked: true, order: 1, templateSet: 'standard' },
    { id: '2', title: 'Parties / الأطراف', autoKey: 'parties', locked: true, order: 1, templateSet: 'eg_ar_en' },
    { id: '3', title: 'Parties', autoKey: 'parties', locked: true, order: 1, templateSet: 'eg_en' },
    { id: '4', title: 'Renewal / التجديد', text: 'ما لم يُخطئ أحد', order: 9, templateSet: 'eg_ar_en' },
    { id: '5', title: 'Renewal', text: 'unless notice', order: 9, templateSet: 'eg_en' },
  ];
  const c: any = { ...contract, clauseMode: 'bilingual', clauses: undefined };
  const r = contractClauses(c, tpl, units[0]);
  assert('bilingual → one clause per topic', r.length === 2, r.map((x) => x.title));
  assert('typo يُخطئ fixed', r.every((x) => !x.lines.join(' ').includes('يُخطئ')));
  const ren = contractClauses({ ...c, clauseMode: 'english' }, tpl, units[0]);
  assert('english set picked', ren.length === 2 && ren.every((x) => !/[؀-ۿ]/.test(x.title)), ren.map((x) => x.title));
  assert('dedupe of mixed snapshot', pickTemplateSet(tpl, 'en').length === 2);
  const pd = clauseAutoText({ title: 'p', autoKey: 'payment_day' } as any, { tenant: '', phone: '', dateFrom: '2027-12-09', dateTo: '2028-12-08', type: 'long', amount: 1000, deposit: 0, paymentDay: 0 }, 'en');
  assert('blank payment day text anchors to start day 9, not Day 1', pd.includes('day 9') && !pd.includes('day 1 '), pd);
  const pd2 = clauseAutoText({ title: 'p', autoKey: 'payment_day' } as any, { tenant: '', phone: '', dateFrom: '2027-12-09', dateTo: '2028-12-08', type: 'long', amount: 1000, deposit: 0, paymentDay: 15 }, 'en');
  assert('explicit day 15 shown', pd2.includes('day 15') && pd2.includes('2027-12-15'), pd2);
}
// bidi isolation
{
  const { bidiHtml } = await import('../src/lib/print/bidi.ts');
  const h = bidiHtml('مدة العقد من 2027-12-09 إلى 2028-12-08 [Y97-0-231]', 'rtl');
  assert('dates and unit tag isolated LTR', h.includes('<bdi dir="ltr">2027-12-09</bdi>') && h.includes('<bdi dir="ltr">[Y97-0-231]</bdi>'), h);
  const h2 = bidiHtml('Amount / المبلغ', 'ltr');
  assert('arabic isolated inside english', h2.includes('<bdi dir="rtl">المبلغ</bdi>'), h2);
}
// office-only deposit liability
{
  const { figures } = await import('../src/lib/analytics.ts');
  const pays: Payment[] = [
    { id: 'a', type: 'income', date: '2026-12-01', amount: 1000, category: 'Deposit', contractId: 'c1', unitId: 'u2' },
    { id: 'b', type: 'expense', date: '2026-12-02', amount: 400, category: 'Deposit Refund', unitId: 'u2' },
  ];
  const f = figures([], [], pays, units, { from: '2026-12-01', to: '2026-12-31' });
  assert('deposits held net of refund = 600', f.depositsHeld === 600, f.depositsHeld);
}
