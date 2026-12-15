import { doc, getDoc } from 'firebase/firestore';
import { db, isLocalMode, NS } from '../../firebase/client';
import { getLocalDocument } from '../localDatabase';
import type { Payment } from '../../types/models';
import { useSettingsStore } from '../../store/settings';
import { useDataStore } from '../../store/data';
import { useLangStore, t, tb } from '../i18n';
import { esc, fmtDate, fmtMoney, numberToWords, todayISO } from '../format';
import { unitAddress, unitCode } from '../codes';
import { catLabel } from '../../services/payments';
import { getContract, getClient } from '../selectors';
import { brandLines } from '../brand';
import { docFooter, docHeader, openPrintWindow } from './frame';

/* ============================================================
   PRINTED RECEIPTS — payment receipt / expense voucher /
   owner payout voucher, group print, cashier summary.
   A4 via window.open, bilingual, identical layout to rental.html.
   ============================================================ */

export async function printPaymentReceipt(paymentOrId: Payment | string): Promise<void> {
  let p: Payment | undefined;
  if (typeof paymentOrId === 'string') {
    if (isLocalMode) {
      p = getLocalDocument('payments', paymentOrId) as Payment | undefined;
      if (!p) return;
    } else {
      const snap = await getDoc(doc(db, NS + '_payments', paymentOrId));
      if (!snap.exists()) return;
      p = { ...(snap.data() as Payment), id: snap.id };
    }
  } else {
    p = paymentOrId;
  }
  if (!p) return;

  const s = useSettingsStore.getState().settings as Record<string, unknown>;
  const currency = p.currency || (s.currency as string) || 'EGP';
  const con = p.contractId ? getContract(p.contractId) : undefined;
  const c = p.clientId ? getClient(p.clientId) : undefined;
  const u = p.unitId ? useDataStore.getState().units.find((x) => x.id === p.unitId) : undefined;

  const typeLabel = p.type === 'income' ? tb('paymentReceipt')
    : p.type === 'expense' ? tb('expenseVoucher')
    : p.type === 'owner_share' ? tb('ownerPayoutVoucher')
    : 'RECEIPT / سند';

  const expenseCats = useDataStore.getState().expenseCategories;
  const lang = useLangStore.getState().lang;
  const catName =
    p.type === 'expense'
      ? expenseCats.find((x) => x.id === p.categoryId)
        ? (lang === 'ar' && expenseCats.find((x) => x.id === p.categoryId)!.nameAr ? expenseCats.find((x) => x.id === p.categoryId)!.nameAr! : expenseCats.find((x) => x.id === p.categoryId)!.nameEn)
        : p.category || p.notes || '—'
      : catLabel(p.category || 'Rent', t);

  const amountWords = numberToWords(p.amount) + ' ' + currency;
  const who = p.type === 'expense' ? tb('paidTo') : p.type === 'owner_share' ? tb('owner') : tb('receivedFrom');
  const whoName = con?.tenantName || c?.name || p.ownerName || '—';

  const body = `
    ${docHeader(typeLabel.split(' / ')[0], typeLabel.split(' / ')[1] || '', `No. ${esc(p.receiptNo || '—')}`, s)}

    <div class="meta-row">
      <div class="meta-box">
        <div class="meta-label">${esc(tb('date'))}</div>
        <div class="meta-value">${fmtDate(p.date, true)}</div>
      </div>
      <div class="meta-box">
        <div class="meta-label">${esc(who)}</div>
        <div class="meta-value">${esc(whoName)}${c?.clientCode ? ` <span style="color:#888;font-size:11px;font-weight:400">(${esc(c.clientCode)})</span>` : ''}</div>
        ${con?.tenantPhone ? `<div style="font-size:11px;color:#666;margin-top:2px">${esc(con.tenantPhone)}</div>` : (c?.phone ? `<div style="font-size:11px;color:#666;margin-top:2px">${esc(c.phone)}</div>` : '')}
      </div>
    </div>

    <div class="amount-box">
      <div class="amount-lbl">${esc(tb('amount')).toUpperCase()}</div>
      <div class="amount-val">${esc(currency)} ${fmtMoney(p.amount)}</div>
      <div class="amount-words">${esc(amountWords)}</div>
      ${Number(p.withholdingAmount || 0) > 0 ? `<div class="amount-words" style="margin-top:8px">Withholding tax / ضريبة الخصم (${Number(p.withholdingRate || 0)}%): − ${esc(currency)} ${fmtMoney(Number(p.withholdingAmount))} &nbsp;·&nbsp; <b>Net received / الصافي المستلم: ${esc(currency)} ${fmtMoney(Number(p.amount) - Number(p.withholdingAmount))}</b></div>` : ''}
    </div>

    <table class="detail-table">
      <tr><td>${esc(tb('paymentMethodLbl'))}</td><td>${esc(p.method || '—')}${p.bank ? ' — ' + esc(p.bank) : ''}</td></tr>
      <tr><td>${esc(tb('category'))}</td><td>${esc(catName)}</td></tr>
      ${u ? `<tr><td>${esc(tb('unit'))}</td><td><b>${esc(unitCode(u))}</b> — ${esc(unitAddress(u))}</td></tr>` : ''}
      ${con ? `<tr><td>${esc(tb('linkContract'))}</td><td>${esc(con.contractNo || '')} · ${fmtDate(con.dateFrom)} → ${fmtDate(con.dateTo)}</td></tr>` : ''}
      ${p.notes ? `<tr><td>${esc(tb('notes'))}</td><td>${esc(p.notes)}</td></tr>` : ''}
    </table>

    ${docFooter(
      `${esc(tb('receivedBy'))}${p.createdBy ? `<div style="font-size:10px;color:#888;margin-top:4px">${esc(p.createdBy)}</div>` : ''}`,
      p.type === 'expense' ? esc(tb('authorized')) : esc(tb('payerSignature')),
      [tb('computerGenerated'), `${tb('printedLbl')}: ${fmtDate(todayISO(), true)}`],
    )}
  `;

  openPrintWindow(`Receipt ${p.receiptNo || ''}`, body, 800, 900);
}

/* ---- Group print: filtered rows with serial numbers ---- */
export function printPaymentGroup(
  type: 'income' | 'expense',
  rows: Payment[],
  filterLabel = '',
): void {
  const s = useSettingsStore.getState().settings as Record<string, unknown>;
  const state = useDataStore.getState();
  const [brandLine1, brandLine2] = brandLines(s);
  const list = rows.slice().sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  const total = list.reduce((a, p) => a + Number(p.amount || 0), 0);
  const title = type === 'expense' ? t('expensesT') : t('incomeT');
  const lang = useLangStore.getState().lang;

  const rowsHtml = list
    .map((p, i) => {
      const con = p.contractId ? getContract(p.contractId) : undefined;
      const c = p.clientId ? getClient(p.clientId) : undefined;
      const u = p.unitId ? state.units.find((x) => x.id === p.unitId) : undefined;
      const cat =
        p.type === 'expense'
          ? p.categoryId && state.expenseCategories.find((x) => x.id === p.categoryId)
            ? (lang === 'ar' ? state.expenseCategories.find((x) => x.id === p.categoryId)!.nameAr || state.expenseCategories.find((x) => x.id === p.categoryId)!.nameEn : state.expenseCategories.find((x) => x.id === p.categoryId)!.nameEn)
            : p.category || p.notes || '—'
          : catLabel(p.category || 'Rent', t);
      return `<tr>
        <td class="text-center">${i + 1}</td>
        <td>${fmtDate(p.date)}</td>
        <td>${esc(p.receiptNo || '—')}</td>
        <td>${esc(cat)}</td>
        <td>${esc(con ? con.tenantName || '' : c ? c.name || '' : '—')}</td>
        <td>${esc(u ? unitCode(u) : '—')}</td>
        <td>${esc(p.method || '—')}</td>
        <td>${esc(p.notes || '')}</td>
        <td class="text-right">${fmtMoney(p.amount)}</td>
      </tr>`;
    })
    .join('');

  const body = `
    <h1 style="font-size:20px;margin-bottom:2px">${esc(brandLine1)}</h1>
    <h2 style="font-size:12px;font-weight:600;color:#555;letter-spacing:2px;text-transform:uppercase;margin-bottom:4px">${esc(brandLine2)} — ${esc(title)} / ${type === 'expense' ? 'المصروفات' : 'الإيرادات'}</h2>
    <div style="color:#666;font-size:12px;margin-bottom:14px">${esc(tb('serial'))}: ${list.length} · ${esc(tb('generated'))}: ${fmtDate(todayISO(), true)}${filterLabel ? ' · ' + esc(filterLabel) : ''}</div>
    <table class="list">
      <thead><tr>
        <th class="text-center">${esc(tb('serial'))}</th>
        <th>${esc(tb('date'))}</th>
        <th>${esc(tb('receiptN'))}</th>
        <th>${esc(tb('category'))}</th>
        <th>${esc(tb('client'))}</th>
        <th>${esc(tb('unit'))}</th>
        <th>${esc(tb('paymentMethodLbl'))}</th>
        <th>${esc(tb('notes'))}</th>
        <th class="text-right">${esc(tb('amount'))}</th>
      </tr></thead>
      <tbody>
        ${list.length === 0 ? '<tr><td colspan="9" class="text-center">—</td></tr>' : rowsHtml}
        <tr class="total"><td colspan="8">${esc(tb('total'))} (${list.length})</td><td class="text-right">${fmtMoney(total)}</td></tr>
      </tbody>
    </table>`;

  openPrintWindow(title, body, 1000, 720);
}

/* ---- Cashier summary print ---- */
export function printCashierSummary(
  rows: Payment[],
  from: string,
  to: string,
  detailHtml: string,
): void {
  const s = useSettingsStore.getState().settings as Record<string, unknown>;
  const [brandLine1, brandLine2] = brandLines(s);
  const body = `
    <h1 style="font-size:20px;margin-bottom:2px">${esc(brandLine1)}</h1>
    <h2 style="font-size:12px;font-weight:600;color:#555;letter-spacing:2px;text-transform:uppercase;margin-bottom:4px">${esc(brandLine2)} — ${esc(t('cashierTitle'))} / Cashier Summary</h2>
    <div style="color:#666;font-size:12px;margin-bottom:12px">${esc(t('from'))} ${fmtDate(from)} ${esc(t('to'))} ${fmtDate(to)} · ${esc(tb('generated'))}: ${fmtDate(todayISO(), true)}</div>
    ${detailHtml}`;
  openPrintWindow(t('cashierTitle'), body, 1000, 700);
}
