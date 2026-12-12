/* Verification of the accounting / scheduling logic added in this update. */
import { generateSchedule, paidForContract, markSchedulePaid } from '../src/lib/schedule';
import { paymentStatusOf, reservationPaidAmount, keyHolderFeeCharges, occupancyRows } from '../src/lib/stays';
import { buildOwnerStatement } from '../src/lib/ownerStatement';
import type { Contract, OwnerAgreement, Payment, Reservation, Unit } from '../src/types/models';

const unit = (id: string, code: string, owner: string): Unit => ({ id, code, name: code, ownerName: owner, owner, managementType: 'key_holder' });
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
const fees = keyHolderFeeCharges(agreements, units);
assert('key holder fee charged once for key-holder unit', fees.length === 1 && fees[0].amount === 250 && fees[0].unitCode === 'MB1-1-109', fees);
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
const full = buildOwnerStatement({ payments, units, agreements, expenseCategories: [], unitIds: ['u1', 'u2'], t, lang: 'en' });
assert('owner income excludes deposit', full.totals.totalIncome === 30120, full.totals.totalIncome);
assert('key holder fee deducted (DR)', full.totals.keyHolderFees === 250, full.totals.keyHolderFees);
assert('net balance = income - commission - fee', Math.abs(full.totals.netBalance - (30120 - 3012 - 250)) < 0.01, full.totals.netBalance);
const scoped = buildOwnerStatement({ payments, units, agreements, expenseCategories: [], unitIds: ['u2'], t, lang: 'en' });
assert('unit filter removes fee + other unit income', scoped.totals.totalIncome === 30000 && scoped.totals.keyHolderFees === 0, scoped.totals);

// 7 — statement rows keep DR/CR sides
const feeRow = full.rows.find((r) => r.type === 'keyHolderFeeCharged')!;
assert('fee row is DR with agreement reference', feeRow.dr === 250 && feeRow.desc.includes('OA-0001'), feeRow);

// 8 — activation re-run is idempotent for paid amounts
const paidSched = markSchedulePaid(contract, payments);
assert('paid installment recomputed from receipts', paidSched[0].status === 'paid' && paidSched[1].status === 'due', paidSched.map((i) => i.status));
assert('postedAt survives re-marking', paidSched[0].postedAt === '2026-12-11', paidSched[0].postedAt);

console.log('\nVerification finished.');

// ---- Phase 1 additions ----
// 1 — schedule anchored on start day 29/30/31, clamped to month end, no drift
{
  const mk = (from: string, to: string) => generateSchedule({ type: 'long', dateFrom: from, dateTo: to, rent: 1000 }, from).map((i) => i.dueDate);
  const a = mk('2026-01-31', '2026-06-30');
  assert('start 31/01 → 28/02, 31/03, 30/04', a.join(',') === '2026-01-31,2026-02-28,2026-03-31,2026-04-30,2026-05-31', a);
  const b = mk('2027-12-29', '2028-04-28');
  assert('start 29/12 leap year → 29/02/2028', b.join(',') === '2027-12-29,2028-01-29,2028-02-29,2028-03-29', b);
}
// 2 — contract commission overrides agreement/unit
{
  const pay: Payment = { id: 'x', type: 'income', date: '2026-12-11', amount: 1000, category: 'Rent', contractId: 'c9', unitId: 'u2' };
  const { commissionForPayment } = await import('../src/lib/schedule');
  const c9 = { ...contract, id: 'c9', commissionPct: 10 };
  assert('contract commission 10% → 100', commissionForPayment(pay, units[1], c9, agreements) === 100);
}
// 3 — cash balance ignores non-cash deposit application
{
  const { figures } = await import('../src/lib/analytics');
  const pays: Payment[] = [
    { id: 'a', type: 'income', date: '2026-12-01', amount: 1000, category: 'Deposit', contractId: 'c1', unitId: 'u2' },
    { id: 'b', type: 'expense', date: '2026-12-02', amount: 400, category: 'Deposit Applied', method: 'Adjustment — No Cash', unitId: 'u2' },
  ];
  const f = figures([], [], pays, units, { from: '2026-12-01', to: '2026-12-31' });
  assert('cash balance = 1000 (non-cash excluded)', f.cashBalance === 1000, f.cashBalance);
  assert('Deposit Applied not an expense', f.expenses === 0, f.expenses);
}
