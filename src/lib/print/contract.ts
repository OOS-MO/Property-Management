import type { Contract } from '../../types/models';
import { useSettingsStore } from '../../store/settings';
import { useDataStore } from '../../store/data';
import { esc, fmtDate, fmtMoney, todayISO } from '../format';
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

export function printContract(c: Contract, includeClauses = true): void {
  const s = useSettingsStore.getState().settings as Record<string, unknown>;
  const u = useDataStore.getState().units.find((x) => x.id === c.unitId);
  const templates = useDataStore.getState().clauseTemplates;

  const clauseRows = includeClauses
    ? contractClauses(c, templates, u)
        .map(
          (cl, i) => `<div class="clause-print">
      <div class="clause-t" dir="auto">${i + 1}. ${esc(cl.title)}${cl.locked ? ' (locked / ثابت)' : ''}</div>
      ${cl.lines.length ? cl.lines.map((line) => `<div class="clause-x" dir="auto">${esc(line)}</div>`).join('') : `<div class="clause-x" dir="auto">—</div>`}
    </div>`,
        )
        .join('')
    : '';

  const totalDue = c.type === 'long' ? scheduleTotal(c) : Number(c.total || 0);
  const [brandLine1, brandLine2] = brandLines(s);
  const modeLine = c.clauseMode === 'english' ? 'English' : c.clauseMode === 'bilingual' ? 'Bilingual (Arabic + English)' : '';

  const body = `
    ${docHeader('RENTAL CONTRACT', 'عقد إيجار', `No. / رقم ${esc(c.contractNo || '—')}`, s)}

    <div class="big-code">${esc(u ? unitCode(u) : '—')}</div>
    <div class="addr">${esc(u ? unitAddress(u) : '')}</div>

    <div class="meta-row">
      <div class="meta-box">
        <div class="meta-label">Tenant / المستأجر</div>
        <div class="meta-value">${esc(c.tenantName || '—')}</div>
        <div style="font-size:11px;color:#666;margin-top:2px">${esc(c.tenantPhone || '')}${c.tenantEmail ? ' · ' + esc(c.tenantEmail) : ''}</div>
      </div>
      <div class="meta-box">
        <div class="meta-label">Type &amp; Period / النوع والمدة</div>
        <div class="meta-value">${c.type === 'long' ? 'Long Term / طويل الأجل' : 'Short Term / قصير الأجل'}</div>
        <div style="font-size:11px;color:#666;margin-top:2px">${fmtDate(c.dateFrom)} → ${fmtDate(c.dateTo)}</div>
      </div>
    </div>

    <table class="detail-table">
      <tr><td>Rent / الإيجار</td><td>${esc((s.currency as string) || 'EGP')} ${fmtMoney(c.type === 'long' ? c.rent : c.total)}${c.type === 'long' ? ' / month شهريًا' : ''}</td></tr>
      <tr><td>Total Contract Value / إجمالي العقد</td><td>${esc((s.currency as string) || 'EGP')} ${fmtMoney(totalDue)}</td></tr>
      <tr><td>Deposit / التأمين</td><td>${esc((s.currency as string) || 'EGP')} ${fmtMoney(c.deposit || 0)} — held liability / التزام محتفظ به</td></tr>
      <tr><td>Payment Day / يوم السداد</td><td>${c.type === 'long' ? '#' + (c.paymentDay || 1) : '—'}</td></tr>
      <tr><td>Commission / العمولة</td><td>${Number(c.commissionPct || 0).toFixed(1)}%</td></tr>
    </table>

    ${includeClauses ? '<div style="height:14px"></div>' : ''}
    ${clauseRows}

    ${docFooter('The Company / الشركة', 'Tenant / المستأجر', [
      `${brandLine1} ${brandLine2}${modeLine ? ' · ' + modeLine : ''} · ${fmtDate(todayISO(), true)}`,
      'This is a computer-generated document / هذا مستند صادر إلكترونيًا',
    ])}`;

  openPrintWindow(c.contractNo || 'Contract', body, 880, 980);
}
