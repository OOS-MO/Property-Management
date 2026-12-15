import { useSettingsStore } from '../../store/settings';
import { t, tb } from '../i18n';
import { esc, fmtDate, fmtMoney, todayISO } from '../format';
import { brandLines } from '../brand';
import { docFooter, docHeader, openPrintWindow } from './frame';

/* ============================================================
   PRINTED STATEMENTS — Owner & Tenant, A4, serial, signatures.
   Both take the already-computed movements (see modules/statements).
   Layout: letterhead + name(right)/address(left) bar + DR/CR legend
   + movements table with explicit DR / CR columns and a running
   balance carrying a DR / CR indicator + net balance box.
   ============================================================ */

export interface StatementMovement {
  date: string; // posting / transaction date
  dueDate?: string | null; // due date of the covered period (charges / advance rent)
  receipt: string;
  type: string; // badge label
  unit: string;
  method: string;
  /** owner statement: kind of movement (shown in its own column next to Description) */
  movement?: string;
  desc: string;
  dr: number; // DEBIT amount (tenant charge / owner payout / deduction)
  cr: number; // CREDIT amount (tenant payment / owner credit)
  balance: number | null; // running balance, null = memo row (no balance effect)
  balanceSide?: 'DR' | 'CR' | null; // running balance indicator
  cls: string; // css class hint: green/red/amber/orange
}

/** top-of-statement legend explaining the DR / CR convention */
function legendBox(text: string): string {
  return `<div class="legend"><b>DR / CR</b> — ${esc(text)}</div>`;
}

function movementTable(rows: StatementMovement[]): string {
  const split = rows.some((r) => r.movement !== undefined);
  const cols = split ? 10 : 9;
  return `<table class="list">
    <thead><tr>
      <th>${esc(tb('postingDate'))}</th>
      <th>${esc(tb('dueDateL'))}</th>
      <th>${esc(tb('receiptN'))}</th>
      <th>${esc(tb('type'))}</th>
      <th>${esc(tb('unit'))}</th>
      ${split ? `<th>${esc(tb('movement'))}</th><th>${esc(tb('description'))}</th>` : `<th>${esc(tb('transferMovement'))}</th>`}
      <th class="text-right">${esc(t('drL'))}</th>
      <th class="text-right">${esc(t('crL'))}</th>
      <th class="text-right">${esc(tb('balanceRunning'))}</th>
    </tr></thead>
    <tbody>
      ${rows.length === 0 ? '<tr><td colspan="' + cols + '" class="text-center">—</td></tr>' : rows.map((m) => `
        <tr>
          <td>${fmtDate(m.date)}</td>
          <td>${m.dueDate ? fmtDate(m.dueDate) : '—'}</td>
          <td>${esc(m.receipt || '—')}</td>
          <td>${esc(m.type)}</td>
          <td class="unit-code">${esc(m.unit)}</td>
          ${split ? `<td>${esc(m.movement || '')}</td><td>${esc(m.desc)}</td>` : `<td>${esc(m.desc)}</td>`}
          <td class="text-right dr">${m.dr > 0 ? fmtMoney(m.dr) : '—'}</td>
          <td class="text-right cr">${m.cr > 0 ? fmtMoney(m.cr) : '—'}</td>
          <td class="text-right">${m.balance === null ? '—' : `${fmtMoney(m.balance)} <span class="dc-flag ${m.balanceSide === 'CR' ? 'cr' : 'dr'}">${m.balanceSide || ''}</span>`}</td>
        </tr>`).join('')}
    </tbody>
  </table>`;
}

/** statement print: letterhead + name + legend + movements + net balance */
function netBalanceBox(label: string, amount: number, sub: string, side: 'DR' | 'CR'): string {
  const positive = side === 'CR' ? amount >= 0 : amount <= 0;
  return `<div style="border:2px solid ${positive ? '#16a34a' : '#e5484d'};border-radius:8px;padding:14px 18px;margin-top:16px;display:flex;justify-content:space-between;align-items:center;background:${positive ? '#F3FCF7' : '#FEF5F5'};page-break-inside:avoid">
    <div>
      <div style="font-size:12px;color:#555;font-weight:700">${esc(label)} <span class="dc-flag ${side === 'CR' ? 'cr' : 'dr'}">(${side})</span></div>
      <div style="font-size:10.5px;color:#888">${esc(sub)}</div>
    </div>
    <div style="font-size:30px;font-weight:800;color:${positive ? '#16a34a' : '#e5484d'}">${fmtMoney(Math.abs(amount))} <span class="dc-flag">${side}</span></div>
  </div>`;
}

/** header bar — NAME on the right, ADDRESS on the left (physical, both languages) */
function statementBar(roleLbl: string, name: string, address: string, periodLine: string): string {
  return `<div dir="ltr" style="display:flex;justify-content:space-between;align-items:flex-start;gap:18px;border:1px solid #ddd;border-radius:8px;background:#fafafa;padding:12px 16px;margin:14px 0 6px;page-break-inside:avoid">
    <div style="text-align:left;max-width:58%">
      <div style="font-size:9.5px;color:#888;letter-spacing:1px;font-weight:700">${esc(tb('address')).toUpperCase()}</div>
      <div style="font-size:12px;color:#222;font-weight:600">${esc(address || '—')}</div>
      <div style="font-size:10.5px;color:#777;margin-top:4px">${esc(periodLine)}</div>
    </div>
    <div style="text-align:right">
      <div style="font-size:9.5px;color:#888;letter-spacing:1px;font-weight:700">${esc(roleLbl).toUpperCase()}</div>
      <div style="font-size:17px;font-weight:800">${esc(name)}</div>
    </div>
  </div>`;
}

function companySig(): string {
  const s = useSettingsStore.getState().settings as Record<string, unknown>;
  const [line1, line2] = brandLines(s);
  return `${line1} ${line2}`;
}

export function printOwnerStatement(
  owner: string,
  address: string,
  rows: StatementMovement[],
  totals: { totalIncome: number; totalExpense: number; commission: number; transferred: number; netBalance: number; depositsHeld: number; keyHolderFees?: number },
  from: string,
  to: string,
): void {
  const s = useSettingsStore.getState().settings as Record<string, unknown>;
  const serial = 'OS-' + todayISO().replace(/-/g, '') + '-' + String(Math.floor(Math.random() * 900 + 100));

  const body = `
    ${docHeader('OWNER STATEMENT', 'كشف حساب مالك', `${esc(tb('serial'))}: ${serial} · ${fmtDate(todayISO(), true)}`, s)}
    ${statementBar(tb('owner'), owner, address, `${t('period')}: ${from ? fmtDate(from) : t('beginning')} → ${fmtDate(to)}`)}
    ${legendBox(t('ownerLegend'))}
    <div class="os-summary">
      <div class="stat-card"><div class="stat-label">${esc(t('totalIncomeLbl'))} (${esc(t('crL'))})</div><div class="stat-value text-green">${fmtMoney(totals.totalIncome)}</div></div>
      <div class="stat-card"><div class="stat-label">${esc(t('totalExpensesLbl'))} (${esc(t('drL'))})</div><div class="stat-value text-red">${fmtMoney(totals.totalExpense)}</div></div>
      <div class="stat-card"><div class="stat-label">${esc(t('commissionLbl'))} (${esc(t('drL'))})</div><div class="stat-value text-red">${fmtMoney(totals.commission)}</div></div>
      <div class="stat-card"><div class="stat-label">${esc(t('keyHolderFeeCharged'))} (${esc(t('drL'))})</div><div class="stat-value text-red">${fmtMoney(totals.keyHolderFees || 0)}</div></div>
      <div class="stat-card"><div class="stat-label">${esc(t('alreadyTransferred'))} (${esc(t('drL'))})</div><div class="stat-value text-red">${fmtMoney(totals.transferred)}</div></div>
      <div class="stat-card"><div class="stat-label">${esc(t('depositsHeld'))}</div><div class="stat-value">${fmtMoney(totals.depositsHeld)}</div></div>
    </div>
    <div class="card-title">${esc(t('movements'))} (${rows.length})</div>
    ${movementTable(rows)}
    ${netBalanceBox(t('netBalance'), totals.netBalance, totals.netBalance > 0 ? t('owedToOwner') : t('settled'), 'CR')}
    ${docFooter(`${esc(tb('signature'))} — ${esc(tb('owner'))}`, `${esc(tb('signature'))} — ${esc(companySig())}`, [tb('computerGenerated'), `${tb('printedLbl')}: ${fmtDate(todayISO(), true)}`])}`;

  openPrintWindow(`Owner Statement ${owner}`, body, 980, 780);
}

export function printTenantStatement(
  tenant: string,
  address: string,
  rows: StatementMovement[],
  totals: { charges: number; payments: number; deposits: number; netBalance: number },
  from: string,
  to: string,
): void {
  const s = useSettingsStore.getState().settings as Record<string, unknown>;
  const serial = 'TS-' + todayISO().replace(/-/g, '') + '-' + String(Math.floor(Math.random() * 900 + 100));

  const body = `
    ${docHeader('TENANT STATEMENT', 'كشف حساب مستأجر', `${esc(tb('serial'))}: ${serial} · ${fmtDate(todayISO(), true)}`, s)}
    ${statementBar(tb('tenant'), tenant, address, `${t('period')}: ${from ? fmtDate(from) : t('beginning')} → ${fmtDate(to)}`)}
    ${legendBox(t('tenantLegend'))}
    <div class="card-title">${esc(t('movements'))} (${rows.length})</div>
    ${movementTable(rows)}
    ${netBalanceBox(t('netBalance'), totals.netBalance, totals.netBalance > 0 ? t('statementBalance') : t('settled'), 'DR')}
    ${docFooter(`${esc(tb('signature'))} — ${esc(tb('tenant'))}`, `${esc(tb('signature'))} — ${esc(companySig())}`, [tb('computerGenerated'), `${tb('printedLbl')}: ${fmtDate(todayISO(), true)}`])}`;

  openPrintWindow(`Tenant Statement ${tenant}`, body, 980, 780);
}

/** Read-only Owner Portal print — occupancy schedule (with payment
 *  status) + Owner Statement (DR/CR) for one owner portal link. */
export function printOwnerPortal(bundle: {
  ownerName: string;
  ownerPhone: string;
  agreementNo: string;
  units: { code: string; address: string }[];
  stays: {
    unitCode: string;
    occupant: string;
    checkIn: string;
    checkOut: string;
    nights: number;
    typeLabel: string;
    source: string;
    status: string;
    amount: number;
    paid: number;
    balance: number;
    paymentStatus: 'paid' | 'partial' | 'unpaid';
  }[];
  statement: { rows: StatementMovement[]; totals: { netBalance: number; totalIncome: number; totalExpense: number; commission: number; keyHolderFees?: number } };
  maskNames: boolean;
  /** false = the owner chose to hide the occupancy schedule */
  showOccupancy?: boolean;
  asOf: string;
}): void {
  const s = useSettingsStore.getState().settings as Record<string, unknown>;
  const payLabel = (p: 'paid' | 'partial' | 'unpaid') =>
    p === 'paid' ? t('payStatusPaid') : p === 'partial' ? t('payStatusPartial') : t('payStatusUnpaid');
  const stayRows = bundle.stays
    .map(
      (r) => `<tr>
        <td class="unit-code">${esc(r.unitCode)}</td>
        <td>${esc(r.occupant || '—')}</td>
        <td>${fmtDate(r.checkIn)} → ${fmtDate(r.checkOut)}</td>
        <td class="text-right">${r.nights}</td>
        <td>${esc(r.typeLabel === 'reservation' ? t('resTypeReservation') : r.typeLabel === 'contract' ? t('resTypeContract') : t('resTypeOwner'))}${r.source ? `<div style="color:#777;font-size:10px">${esc(r.source)}</div>` : ''}</td>
        <td>${esc(r.status === 'tentative' ? t('tentative') : r.status === 'checked-in' ? t('checkedInL') : r.status === 'completed' ? t('completed') : r.status === 'cancelled' ? t('cancelledLbl') : t('confirmed'))}</td>
        <td class="text-right">${fmtMoney(r.amount)}</td>
        <td class="text-right">${fmtMoney(r.paid)}</td>
        <td class="text-right">${fmtMoney(r.balance)}</td>
        <td>${esc(payLabel(r.paymentStatus))}</td>
      </tr>`,
    )
    .join('');
  const body = `
    ${docHeader('OWNER PORTAL', 'بوابة المالك', `${esc(bundle.agreementNo)} · ${esc(t('portalReadonly'))}`, s)}
    ${statementBar(tb('owner'), bundle.ownerName, bundle.units.map((u) => u.code).join(', '), `${t('portalBalanceAsOf')} ${fmtDate(bundle.asOf)}${bundle.maskNames ? ' · ' + esc(t('portalMaskNames')) : ''}`)}
    ${bundle.showOccupancy === false ? '' : `<div class="card-title">${esc(t('portalOccupancy'))} (${bundle.stays.length})</div>
    <table class="list">
      <thead><tr>
        <th>${esc(tb('unit'))}</th><th>${esc(t('occupant'))}</th><th>${esc(t('checkInOut'))}</th>
        <th class="text-right">${esc(t('nightsDays'))}</th><th>${esc(t('typeSource'))}</th><th>${esc(tb('status'))}</th>
        <th class="text-right">${esc(tb('amount'))}</th><th class="text-right">${esc(t('totalPaidLbl'))}</th>
        <th class="text-right">${esc(t('balance'))}</th><th>${esc(t('filterPayStatusL'))}</th>
      </tr></thead>
      <tbody>${stayRows || `<tr><td colspan="10" class="text-center">—</td></tr>`}</tbody>
    </table>`}
    <div class="card-title">${esc(t('portalOwnerStmt'))}</div>
    ${legendBox(t('ownerLegend'))}
    ${movementTable(bundle.statement.rows)}
    ${netBalanceBox(t('netBalance'), bundle.statement.totals.netBalance, bundle.statement.totals.netBalance > 0 ? t('owedToOwner') : t('settled'), 'CR')}
    ${docFooter(`${esc(tb('signature'))} — ${esc(tb('owner'))}`, `${esc(tb('signature'))} — ${esc(companySig())}`, [tb('computerGenerated'), `${tb('printedLbl')}: ${fmtDate(todayISO(), true)}`])}`;
  openPrintWindow(`Owner Portal ${bundle.ownerName}`, body, 1000, 900);
}
