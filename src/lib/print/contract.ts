import type { Contract } from '../../types/models';
import { useSettingsStore } from '../../store/settings';
import { useDataStore } from '../../store/data';
import { esc, fmtDate, fmtMoney, numberToWords, todayISO } from '../format';
import { toast } from '../../store/toast';
import { unitAddress, unitCode } from '../codes';
import { scheduleTotal } from '../schedule';
import { contractClauses } from '../contractClauses';
import { brandLines } from '../brand';
import { docFooter, docHeader, openPrintWindow } from './frame';

/* Print contract — A4, bilingual header from Settings company info.
   Clauses come from the contract snapshot (legacy contracts fall back
   to the active templates in Settings), ordered by clause order with
   every placeholder auto-filled. Arabic and English paragraphs each
   get their own direction (dir="auto") so bilingual clauses render
   with correct punctuation and alignment. `includeClauses` lets the
   preview print with or without the clause block. */

/** instalment day shown on the contract: explicit day, else the start day */
function paymentDayLabel(c: Contract): string {
  if (c.type !== 'long') return '—';
  const day = Number(c.paymentDay || 0) || (c.dateFrom ? new Date(c.dateFrom + 'T00:00:00').getDate() : 0);
  return day ? `Day ${day} of each month / يوم ${day} من كل شهر` : '—';
}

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
      <div class="clause-t" dir="auto">${i + 1}. ${esc(cl.title)}</div>
      ${cl.lines.length ? cl.lines.map((line) => `<div class="clause-x" dir="auto">${esc(line)}</div>`).join('') : ''}
    </div>`,
    )
    .join('');

  const totalDue = c.type === 'long' ? scheduleTotal(c) : Number(c.total || 0);
  const [brandLine1, brandLine2] = brandLines(s);
  const modeLine = c.clauseMode === 'english' ? 'English' : c.clauseMode === 'bilingual' ? 'Bilingual (Arabic + English)' : '';
  const ownerName = u ? u.ownerName || u.owner || '' : '';
  const idNumber = client?.idNumber || '';
  const nationality = (c.tenantNationality || client?.nationality) === 'foreign' ? 'Foreign / أجنبي' : (c.tenantNationality || client?.nationality) === 'egyptian' ? 'Egyptian / مصري' : '';

  const schedule = (c.type === 'long' ? c.schedule || [] : []).slice(0, 60);
  const scheduleHtml = schedule.length
    ? `<div class="card-title">Payment Schedule / جدول السداد</div>
    <table class="list sched">
      <thead><tr><th style="width:8%">#</th><th>Due Date / تاريخ الاستحقاق</th><th class="text-right">Amount / المبلغ (${esc(currency)})</th></tr></thead>
      <tbody>${schedule.map((i, n) => `<tr><td>${n + 1}</td><td>${fmtDate(i.dueDate)}</td><td class="text-right">${fmtMoney(i.amount)}</td></tr>`).join('')}</tbody>
      <tfoot><tr class="total"><td colspan="2">Total / الإجمالي</td><td class="text-right">${fmtMoney(totalDue)}</td></tr></tfoot>
    </table>`
    : '';

  const row = (label: string, value: string) => `<tr><td>${label}</td><td>${value}</td></tr>`;

  const body = `
    <style>
      @page{size:A4;margin:16mm 14mm 18mm;@bottom-center{content:"Page " counter(page) " / " counter(pages);font-size:9px;color:#888}}
      .sched tr{page-break-inside:avoid}
      .sig-box{height:62px}
      .witness{margin-top:22px;display:grid;grid-template-columns:1fr 1fr;gap:30px;font-size:11px;color:#555}
      .witness div{border-top:1px solid #999;padding-top:5px}
    </style>
    ${docHeader('RENTAL CONTRACT', 'عقد إيجار', `No. / رقم ${esc(c.contractNo || '—')}`, s)}

    <div class="big-code">${esc(u ? unitCode(u) : '—')}</div>
    <div class="addr">${esc(u ? unitAddress(u) : '')}</div>

    <div class="meta-row">
      <div class="meta-box">
        <div class="meta-label">Tenant / المستأجر</div>
        <div class="meta-value">${esc(c.tenantName || client?.name || '—')}</div>
        <div style="font-size:11px;color:#555;margin-top:3px;line-height:1.6">
          ${esc(c.tenantPhone || client?.phone || '')}${c.tenantEmail ? ' · ' + esc(c.tenantEmail) : ''}
          ${idNumber ? '<br/>ID / الرقم القومي: ' + esc(idNumber) : ''}${nationality ? '<br/>' + esc(nationality) : ''}
        </div>
      </div>
      <div class="meta-box">
        <div class="meta-label">Owner / المالك</div>
        <div class="meta-value">${esc(ownerName || '—')}</div>
        <div style="font-size:11px;color:#555;margin-top:3px">${c.type === 'long' ? 'Long Term / طويل الأجل' : 'Short Term / قصير الأجل'}<br/>${fmtDate(c.dateFrom)} → ${fmtDate(c.dateTo)}</div>
      </div>
    </div>

    <table class="detail-table">
      ${row('Rent / الإيجار', `${esc(currency)} ${fmtMoney(c.type === 'long' ? c.rent : c.total)}${c.type === 'long' ? ' / month شهريًا' : ''}`)}
      ${row('Total Contract Value / إجمالي العقد', `${esc(currency)} ${fmtMoney(totalDue)}<div style="font-size:10.5px;color:#666;font-style:italic">${esc(numberToWords(totalDue))} ${esc(currency)}</div>`)}
      ${row('Security Deposit / مبلغ التأمين', `${esc(currency)} ${fmtMoney(c.deposit || 0)}`)}
      ${row('Payment Day / يوم السداد', esc(paymentDayLabel(c)))}
    </table>

    ${scheduleHtml}
    ${includeClauses ? '<div style="height:14px"></div>' : ''}
    ${clauseRows}

    ${docFooter('The Company / الشركة', 'Tenant / المستأجر', [
      `${brandLine1} ${brandLine2}${modeLine ? ' · ' + modeLine : ''} · ${fmtDate(todayISO(), true)}`,
      'This is a computer-generated document / هذا مستند صادر إلكترونيًا',
    ])}
    <div class="witness"><div>Witness 1 / الشاهد الأول</div><div>Witness 2 / الشاهد الثاني</div></div>`;

  openPrintWindow(c.contractNo || 'Contract', body, 880, 980);
}
