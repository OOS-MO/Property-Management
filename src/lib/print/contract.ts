import type { Contract } from '../../types/models';
import { useSettingsStore } from '../../store/settings';
import { useDataStore } from '../../store/data';
import { esc, fmtDate, fmtMoney, numberToWords, todayISO } from '../format';
import { toast } from '../../store/toast';
import { unitAddress, unitCode } from '../codes';
import { scheduleTotal } from '../schedule';
import { contractClauses } from '../contractClauses';
import { brandLines } from '../brand';
import { docHeader, openPrintWindow } from './frame';
import { bidiHtml, paragraphDir } from './bidi';

/* Print contract — A4, bilingual header from Settings company info.
   Clauses come from the contract snapshot (legacy contracts fall back
   to the active templates in Settings), ordered by clause order with
   every placeholder auto-filled. Arabic and English paragraphs each
   get their own direction (dir="auto") so bilingual clauses render
   with correct punctuation and alignment. `includeClauses` lets the
   preview print with or without the clause block. */

/** instalment day shown on the contract: explicit day, else the start-date anchor */
function paymentDayLabel(c: Contract): string {
  if (c.type !== 'long') return '—';
  const start = c.dateFrom ? new Date(c.dateFrom + 'T00:00:00').getDate() : 0;
  const explicit = Number(c.paymentDay || 0);
  if (explicit) return `Day ${explicit} of each month / يوم ${explicit} من كل شهر`;
  return start ? `Contract start day (day ${start}) of each month / يوم بدء العقد (اليوم ${start}) من كل شهر` : '—';
}

/** bilingual label with Arabic isolated inside the English line */
const lbl = (t: string) => bidiHtml(t, 'ltr');

/** placeholders that were never filled in (e.g. "[__]", "{{x}}") */
const UNFILLED = /\[\s*_+\s*\]|\{\{[^}]*\}\}|_{4,}/;

export function printContract(c: Contract, includeClauses = true): void {
  const s = useSettingsStore.getState().settings as Record<string, unknown>;
  const store = useDataStore.getState();
  const u = store.units.find((x) => x.id === c.unitId);
  const client = c.clientId ? store.clients.find((x) => x.id === c.clientId) : undefined;
  const templates = store.clauseTemplates;
  const currency = (s.currency as string) || 'EGP';

  const clauses = includeClauses ? contractClauses(c, templates, u) : [];
  if (clauses.some((cl) => UNFILLED.test(cl.title + ' ' + cl.lines.join(' ')))) {
    toast('Some clause fields are still unfilled — check before signing / بعض بنود العقد غير مكتملة', 'warn');
  }
  const clauseRows = clauses
    .map(
      (cl, i) => `<div class="clause-print">
      <div class="clause-t" dir="ltr">${i + 1}. ${bidiHtml(cl.title, 'ltr')}</div>
      ${cl.lines
        .map((line) => {
          const d = paragraphDir(line);
          return `<div class="clause-x" dir="${d}" style="text-align:${d === 'rtl' ? 'right' : 'left'}">${bidiHtml(line, d)}</div>`;
        })
        .join('')}
    </div>`,
    )
    .join('');

  const totalDue = c.type === 'long' ? scheduleTotal(c) : Number(c.total || 0);
  const [brandLine1, brandLine2] = brandLines(s);
  const modeLine = c.clauseMode === 'english' ? 'English' : c.clauseMode === 'arabic' ? 'Arabic / عربي' : c.clauseMode === 'bilingual' ? 'Bilingual (Arabic + English)' : '';
  const ownerName = u ? u.ownerName || u.owner || '' : '';
  const idNumber = client?.idNumber || '';
  const nationality = (c.tenantNationality || client?.nationality) === 'foreign' ? 'Foreign / أجنبي' : (c.tenantNationality || client?.nationality) === 'egyptian' ? 'Egyptian / مصري' : '';

  const schedule = (c.type === 'long' ? c.schedule || [] : []);
  const scheduleHtml = schedule.length
    ? `<div class="card-title">${lbl('Payment Schedule / جدول السداد')}</div>
    <table class="list sched">
      <thead><tr><th style="width:8%">#</th><th>${lbl('Due Date / تاريخ الاستحقاق')}</th><th class="text-right">${lbl('Amount / المبلغ')} (${esc(currency)})</th></tr></thead>
      <tbody>${schedule.map((i, n) => `<tr><td>${n + 1}</td><td>${fmtDate(i.dueDate)}</td><td class="text-right">${fmtMoney(i.amount)}</td></tr>`).join('')}</tbody>
      <tfoot><tr class="total"><td colspan="2">${lbl('Total / الإجمالي')}</td><td class="text-right">${fmtMoney(totalDue)}</td></tr></tfoot>
    </table>`
    : '';

  const row = (label: string, value: string) => `<tr><td>${lbl(label)}</td><td>${value}</td></tr>`;

  const body = `
    <style>
      @page{size:A4;margin:16mm 14mm 18mm;@bottom-center{content:"Page " counter(page) " / " counter(pages);font-size:9px;color:#888}}
      .sched tr,.detail-table tr,.clause-print,.clause-x,.sign-block,.meta-box{page-break-inside:avoid;break-inside:avoid}
      .sched thead{display:table-header-group}
      bdi{unicode-bidi:isolate}
      .sig-box{height:62px}
      .witness{margin-top:26px;display:grid;grid-template-columns:1fr 1fr;gap:30px;font-size:11px;color:#555}
      .witness div{padding-top:30px}
      .sign-block .footer{margin-top:20px}
      .witness div{border-top:1px solid #999}
    </style>
    ${docHeader('RENTAL CONTRACT', 'عقد إيجار', `No. / رقم ${esc(c.contractNo || '—')}`, s)}

    <div class="big-code">${esc(u ? unitCode(u) : '—')}</div>
    <div class="addr">${esc(u ? unitAddress(u) : '')}</div>

    <div class="meta-row">
      <div class="meta-box">
        <div class="meta-label">${lbl('Tenant / المستأجر')}</div>
        <div class="meta-value">${esc(c.tenantName || client?.name || '—')}</div>
        <div style="font-size:11px;color:#555;margin-top:3px;line-height:1.6">
          ${esc(c.tenantPhone || client?.phone || '')}${c.tenantEmail ? ' · ' + esc(c.tenantEmail) : ''}
          ${idNumber ? '<br/>ID / الرقم القومي: ' + esc(idNumber) : ''}${nationality ? '<br/>' + lbl(nationality) : ''}
        </div>
      </div>
      <div class="meta-box">
        <div class="meta-label">${lbl('Owner / المالك')}</div>
        <div class="meta-value">${esc(ownerName || '—')}</div>
        <div style="font-size:11px;color:#555;margin-top:3px">${c.type === 'long' ? 'Long Term / طويل الأجل' : 'Short Term / قصير الأجل'}<br/>${fmtDate(c.dateFrom)} → ${fmtDate(c.dateTo)}</div>
      </div>
    </div>

    <table class="detail-table">
      ${row('Rent / الإيجار', `${esc(currency)} ${fmtMoney(c.type === 'long' ? c.rent : c.total)}${c.type === 'long' ? ' / month' : ''}`)}
      ${row('Total Contract Value / إجمالي العقد', `${esc(currency)} ${fmtMoney(totalDue)}<div style="font-size:10.5px;color:#666;font-style:italic">${esc(numberToWords(totalDue))} ${esc(currency)}</div>`)}
      ${row('Security Deposit / مبلغ التأمين', `${esc(currency)} ${fmtMoney(c.deposit || 0)}`)}
      ${row('Payment Day / يوم السداد', paymentDayLabel(c).split(' / ').map((x) => lbl(x)).join('<br/>'))}
      ${c.type === 'long' ? row('Installments / عدد الدفعات', `${schedule.length} × ${esc(currency)} ${fmtMoney(c.rent)} = ${esc(currency)} ${fmtMoney(totalDue)}`) : ''}
    </table>

    ${scheduleHtml}
    ${includeClauses ? '<div style="height:14px"></div>' : ''}
    ${clauseRows}

    <div class="sign-block">
      <div class="witness"><div>${lbl('Witness 1 / الشاهد الأول')}</div><div>${lbl('Witness 2 / الشاهد الثاني')}</div></div>
      <div class="footer">
        <div class="sig"><div class="sig-line">${lbl('The Company / الشركة')}</div></div>
        <div class="sig"><div class="sig-line">${lbl('Tenant / المستأجر')}</div></div>
      </div>
      <div class="footer-note">${esc(`${brandLine1} ${brandLine2}${modeLine ? ' · ' + modeLine : ''} · ${fmtDate(todayISO(), true)}`)}<br/>${lbl('This is a computer-generated document / هذا مستند صادر إلكترونيًا')}</div>
    </div>`;

  openPrintWindow(c.contractNo || 'Contract', body, 880, 980);
}
