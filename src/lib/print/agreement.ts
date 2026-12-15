import type { OwnerAgreement } from '../../types/models';
import { useSettingsStore } from '../../store/settings';
import { useDataStore } from '../../store/data';
import { esc, fmtDate, fmtMoney, todayISO } from '../format';
import { unitAddress, unitCode } from '../codes';
import { brandLines } from '../brand';
import { docHeader, openPrintWindow } from './frame';
import { bidiHtml } from './bidi';

/* Print an Owner Agreement — A4 in its own print window, so the app
   sidebar / navigation never appear on paper. */

const lbl = (x: string) => bidiHtml(x, 'ltr');

export function printAgreement(a: OwnerAgreement): void {
  const s = useSettingsStore.getState().settings as Record<string, unknown>;
  const store = useDataStore.getState();
  const u = store.units.find((x) => x.id === a.unitId);
  const currency = (s.currency as string) || 'EGP';
  const mgmt = a.managementType === 'key_holder' ? 'Key Holder / حافظ مفاتيح' : a.managementType === 'marketing' ? 'Marketing Only / تسويق فقط' : 'Full Management / إدارة كاملة';
  const [b1, b2] = brandLines(s);

  const row = (k: string, v: string) => `<tr><td class="k">${lbl(k)}</td><td>${v}</td></tr>`;
  const money = (n: number) => `${esc(currency)} ${fmtMoney(n)}`;

  const rows = [
    row('Agreement No. / رقم الاتفاقية', esc(a.agreementNo || '—')),
    row('Unit / الوحدة', esc(u ? unitCode(u) : '—') + (u ? '<br/><span class="sub">' + esc(unitAddress(u)) + '</span>' : '')),
    row('Owner / المالك', esc(a.ownerName || '—') + (a.ownerPhone ? '<br/><span class="sub">' + bidiHtml(a.ownerPhone, 'ltr') + '</span>' : '') + (a.ownerEmail ? '<br/><span class="sub">' + esc(a.ownerEmail) + '</span>' : '')),
    row('Management Type / نوع الإدارة', lbl(mgmt)),
    ...(a.managementType === 'key_holder'
      ? [row('Key Holder Fee (monthly) / رسم حافظ المفاتيح (شهري)', money(Number(a.keyHolderFee || 0)))]
      : []),
    row('Commission — Short Term / عمولة قصيرة الأجل', `${Number(a.commissionShort ?? 0).toFixed(1)}%`),
    row('Commission — Long Term / عمولة طويلة الأجل', `${Number(a.commissionLong ?? 0).toFixed(1)}%`),
    row('Start Date / تاريخ البدء', esc(a.startDate ? fmtDate(a.startDate) : '—')),
    row('End Date / تاريخ الانتهاء', esc(a.endDate ? fmtDate(a.endDate) : 'Open-ended / مفتوحة')),
    row('Status / الحالة', lbl(a.status === 'active' ? 'Active / ساري' : 'Ended / منتهي')),
    ...(a.notes ? [row('Notes / ملاحظات', esc(a.notes))] : []),
  ].join('');

  const body = `${docHeader('OWNER AGREEMENT', 'اتفاقية إدارة مالك', a.agreementNo || '', s)}
    <style>
      table.ag{width:100%;border-collapse:collapse;margin-top:8px}
      table.ag td{border:1px solid #ddd;padding:9px 12px;vertical-align:top;font-size:13px}
      table.ag td.k{width:38%;background:#f6f6f6;font-weight:700;color:#444}
      .sub{font-size:11.5px;color:#666}
      table.ag tr,.sign-block{page-break-inside:avoid;break-inside:avoid}
      bdi{unicode-bidi:isolate}
      @page{size:A4;margin:14mm}
    </style>
    <table class="ag">${rows}</table>
    <div class="sign-block">
      <div class="footer" style="margin-top:70px">
        <div class="sig"><div class="sig-line">${lbl('The Company / الشركة')}</div></div>
        <div class="sig"><div class="sig-line">${lbl('The Owner / المالك')}</div></div>
      </div>
      <div class="footer-note">${esc(b1 + ' ' + b2)} · ${esc(fmtDate(todayISO(), true))}</div>
    </div>`;
  openPrintWindow(`Agreement ${a.agreementNo || ''}`, body);
}