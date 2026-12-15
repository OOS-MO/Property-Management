import { esc, fmtDate, fmtMoney, todayISO } from '../format';
import { docFooter, docHeader, openPrintWindow } from './frame';
import { getSettings } from '../../store/settings';
import type { AgingBuckets, AgingEntry } from '../analytics';

/* ============================================================
   REPORT PRINTING — A4 via window.open, same pattern as
   printPaymentReceipt / statements (kept identical on purpose).
   ============================================================ */

function baseDoc(titleEn: string, titleAr: string, sub: string, inner: string): void {
  const s = getSettings();
  const body = `${docHeader(titleEn, titleAr, sub, s as unknown as Record<string, unknown>)}
    ${inner}
    ${docFooter('Authorized / المعتمد', 'Prepared by / أعدّه', `${'Generated'} / ${'تم الإصدار'}: ${fmtDate(todayISO(), true)}`)}`;
  openPrintWindow(titleEn, body, 1000, 900);
}

function table(headers: string[], rows: string[][], foot?: string): string {
  const head = `<tr>${headers.map((h) => `<th>${esc(h)}</th>`).join('')}</tr>`;
  const body = rows
    .map(
      (r) =>
        `<tr>${r
          .map((cell, i) => `<td class="${i >= r.length - 2 ? 'text-right' : ''}">${cell}</td>`)
          .join('')}</tr>`,
    )
    .join('');
  return `<table class="list"><thead>${head}</thead><tbody>${body || `<tr><td colspan="${headers.length}" class="text-center">—</td></tr>`}</tbody>${foot ? `<tfoot><tr class="total">${foot}</tr></tfoot>` : ''}</table>`;
}

const money = (n: number) => fmtMoney(n, true);

export function printAging(entries: AgingEntry[], buckets: AgingBuckets, asOf: string, labels: Record<string, string>, bucketLabel: (days: number, isFuture?: boolean) => string): void {
  const rows = entries.map((e) => [
    esc(e.unitCode || '—'),
    esc(e.tenantName || '—'),
    esc(e.tenantPhone || '—'),
    esc(fmtDate(e.dueDate)),
    e.isFuture ? '—' : String(e.daysOverdue || 0),
    esc(e.lastPaymentDate ? fmtDate(e.lastPaymentDate) : '—'),
    `<b>${money(e.amount)}</b>`,
    esc(bucketLabel(e.daysOverdue, e.isFuture)),
  ]);
  const summary = `
    <div class="os-summary">
      ${[
        [labels.current, buckets.current],
        [labels.d30, buckets.d30],
        [labels.d60, buckets.d60],
        [labels.d90, buckets.d90],
        [labels.d120, buckets.d120],
        [labels.future ?? 'Future (Unbilled)', buckets.future],
      ]
        .map(
          ([l, v]) =>
            `<div class="stat-card"><div class="stat-label">${esc(String(l))}</div><div class="stat-value">${money(Number(v))}</div></div>`,
        )
        .join('')}
    </div>`;
  const inner = `${summary}
    <div class="card-title">${esc(labels.totalDueL ?? labels.totalPending)}: <span class="mono">${money(buckets.total)}</span> · ${esc(labels.future ?? 'Future')}: <span class="mono">${money(buckets.future)}</span> · ${esc(labels.asOf)} ${esc(fmtDate(asOf))}</div>
    ${table([labels.unit, labels.tenant, labels.phone, labels.dueDate, labels.days, labels.lastPayment, labels.amount, labels.bucket], rows)}`;
  baseDoc(labels.titleEn, labels.titleAr, `${labels.asOf} ${fmtDate(asOf)}`, inner);
}

export function printIncome(
  rows: { date: string; receipt: string; category: string; client: string; unit: string; method: string; amount: number }[],
  total: number,
  period: string,
  labels: Record<string, string>,
): void {
  const trs = rows.map((r) => [
    esc(fmtDate(r.date)),
    esc(r.receipt || '—'),
    esc(r.category),
    esc(r.client || '—'),
    `<span class="unit-code">${esc(r.unit || '—')}</span>`,
    esc(r.method || '—'),
    `<b>${money(r.amount)}</b>`,
  ]);
  const inner = `${table(
    [labels.date, labels.receipt, labels.category, labels.client, labels.unit, labels.method, labels.amount],
    trs,
    `<td colspan="6">${esc(labels.total)}</td><td class="text-right">${money(total)}</td>`,
  )}
  <div class="foot">${esc(labels.depositNote)}</div>`;
  baseDoc(labels.titleEn, labels.titleAr, period, inner);
}

export function printExpenses(
  rows: { date: string; receipt: string; category: string; unit: string; method: string; notes: string; amount: number }[],
  total: number,
  period: string,
  labels: Record<string, string>,
): void {
  const trs = rows.map((r) => [
    esc(fmtDate(r.date)),
    esc(r.receipt || '—'),
    esc(r.category),
    `<span class="unit-code">${esc(r.unit || '—')}</span>`,
    esc(r.method || '—'),
    esc(r.notes || '—'),
    `<b>${money(r.amount)}</b>`,
  ]);
  const inner = `${table(
    [labels.date, labels.receipt, labels.category, labels.unit, labels.method, labels.notes, labels.amount],
    trs,
    `<td colspan="6">${esc(labels.total)}</td><td class="text-right">${money(total)}</td>`,
  )}`;
  baseDoc(labels.titleEn, labels.titleAr, period, inner);
}

export function printPL(lines: { label: string; amount: number; cls?: string }[], net: number, period: string, labels: Record<string, string>): void {
  const trs = lines.map((l) => [
    esc(l.label),
    `<span class="${l.cls || ''}">${l.amount < 0 ? '(' + money(-l.amount) + ')' : money(l.amount)}</span>`,
  ]);
  trs.push([`<b>${esc(labels.netProfitLine)}</b>`, `<b class="${net >= 0 ? 'text-green' : 'text-red'}">${money(net)}</b>`]);
  const inner = `${table([labels.lineItem, labels.amount], trs)}
    <div class="foot">${esc(labels.depositNote)} · ${esc(labels.cashBasis)}</div>`;
  baseDoc(labels.titleEn, labels.titleAr, period, inner);
}

export interface BalanceSheetData {
  cash: number;
  receivables: number;
  withholdingCredit?: number;
  depositsHeld: number;
  ownerPayables: number;
  officeEquity: number;
  ownerRows: { owner: string; payable: number }[];
}

/** Balance Sheet — assets (cash + receivables) vs liabilities & equity
 *  (deposits held + owner payables + office retained earnings). */
export function printBalanceSheet(bs: BalanceSheetData, asOf: string, labels: Record<string, string>): void {
  const wht = bs.withholdingCredit || 0;
  const totalAssets = bs.cash + bs.receivables + wht;
  const totalLiab = bs.depositsHeld + bs.ownerPayables + bs.officeEquity;

  const assetRows = [
    [esc(labels.cashOnHand), money(bs.cash), ''],
    [esc(labels.receivables), money(bs.receivables), ''],
    ...(wht ? [[esc('Withholding tax credit / رصيد ضريبة الخصم'), money(wht), '']] : []),
  ];
  const liabRows = [
    [esc(labels.depositsHeld), money(bs.depositsHeld), ''],
    [esc(labels.ownerPayables), money(bs.ownerPayables), ''],
    [esc(labels.officeEquity), `<span class="${bs.officeEquity >= 0 ? 'text-green' : 'text-red'}">${money(bs.officeEquity)}</span>`, ''],
  ];

  const inner = `
    <div class="card-title">${esc(labels.assets)} — ${esc(labels.totalAssets)}: <span class="mono">${money(totalAssets)}</span></div>
    ${table([labels.lineItem, labels.amount], assetRows)}
    ${bs.ownerRows.length ? `
      <div class="card-title">${esc(labels.ownerPayables)} (${esc(labels.byOwnerLbl)})</div>
      ${table(
        [labels.fullName, labels.amount],
        bs.ownerRows.map((r) => [esc(r.owner), `<b>${money(r.payable)}</b>`]),
      )}` : ''}
    <div class="card-title">${esc(labels.liabilitiesEquity)} — ${esc(labels.totalLiabEq)}: <span class="mono">${money(totalLiab)}</span></div>
    ${table([labels.lineItem, labels.amount], liabRows)}
    <div class="foot">${esc(labels.depositNote)} · ${esc(labels.bsBalanced)}</div>`;
  baseDoc(labels.titleEn, labels.titleAr, `${labels.asOf} ${fmtDate(asOf)}`, inner);
}

export function printClients(
  rows: { code: string; name: string; phone: string; contracts: number; reservations: number; booked: number; paid: number; commission: number; outstanding: number }[],
  period: string,
  labels: Record<string, string>,
): void {
  const trs = rows.map((r) => [
    esc(r.code || '—'),
    esc(r.name),
    esc(r.phone || '—'),
    String(r.contracts),
    String(r.reservations),
    money(r.booked),
    `<b>${money(r.paid)}</b>`,
    money(r.commission),
    `<span class="${r.outstanding > 0 ? 'text-red' : 'text-green'}">${money(r.outstanding)}</span>`,
  ]);
  const totals = rows.reduce(
    (a, r) => ({ booked: a.booked + r.booked, paid: a.paid + r.paid, commission: a.commission + r.commission, outstanding: a.outstanding + r.outstanding }),
    { booked: 0, paid: 0, commission: 0, outstanding: 0 },
  );
  const inner = `${table(
    [labels.clientID, labels.fullName, labels.phone, labels.contracts, labels.reservations, labels.totalBooked, labels.totalPaid, labels.commissionEarned ?? 'Commission', labels.outstanding],
    trs,
    `<td colspan="5">${esc(labels.total)}</td><td class="text-right">${money(totals.booked)}</td><td class="text-right">${money(totals.paid)}</td><td class="text-right">${money(totals.commission)}</td><td class="text-right">${money(totals.outstanding)}</td>`,
  )}`;
  baseDoc(labels.titleEn, labels.titleAr, period, inner);
}

/** Reservations & Occupancy report — unit, occupant, dates, nights,
 *  type/source, status, amount/paid/balance and payment status. */
export function printReservations(
  rows: {
    unit: string;
    occupant: string;
    contact: string;
    checkIn: string;
    checkOut: string;
    nights: number;
    type: string;
    source: string;
    status: string;
    amount: number;
    paid: number;
    balance: number;
    paymentStatus: string;
  }[],
  summary: { booked: number; collected: number; balance: number },
  period: string,
  labels: Record<string, string>,
): void {
  const trs = rows.map((r) => [
    `<span class="unit-code">${esc(r.unit || '—')}</span>`,
    `${esc(r.occupant || '—')}${r.contact ? `<div style="color:#777;font-size:10px">${esc(r.contact)}</div>` : ''}`,
    `${esc(fmtDate(r.checkIn))} → ${esc(fmtDate(r.checkOut))}`,
    String(r.nights),
    `${esc(r.type)}${r.source ? `<div style="color:#777;font-size:10px">${esc(r.source)}</div>` : ''}`,
    esc(r.status),
    `<b>${money(r.amount)}</b>`,
    money(r.paid),
    money(r.balance),
    esc(r.paymentStatus),
  ]);
  const inner = `
    <div class="os-summary">
      <div class="stat-card"><div class="stat-label">${esc(labels.bookedTotalL ?? 'Booked')}</div><div class="stat-value">${money(summary.booked)}</div></div>
      <div class="stat-card"><div class="stat-label">${esc(labels.collectedL ?? 'Collected')}</div><div class="stat-value text-green">${money(summary.collected)}</div></div>
      <div class="stat-card"><div class="stat-label">${esc(labels.remainingBalL ?? 'Balance')}</div><div class="stat-value text-red">${money(summary.balance)}</div></div>
    </div>
    <div class="card-title">${esc(period)} · ${rows.length} ${esc(labels.resCountLbl ?? '')}</div>
    ${table(
      [labels.unit, labels.occupant, labels.checkInOut, labels.nightsDays, labels.typeSource, labels.status, labels.amount, labels.totalPaid, labels.balance, labels.filterPayStatusL],
      trs,
    )}`;
  baseDoc(labels.titleEn || 'Reservations & Occupancy', labels.titleAr || 'تقرير الحجوزات', period, inner);
}


/** generic A4 table report (AR, withholding tax …). Cells are pre-escaped HTML. */
export function printTableReport(titleEn: string, titleAr: string, sub: string, headers: string[], rows: string[][], footCells?: string, summaryHtml = ''): void {
  baseDoc(titleEn, titleAr, sub, `${summaryHtml}${table(headers, rows, footCells)}`);
}
