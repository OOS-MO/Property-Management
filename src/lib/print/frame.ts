import { esc } from '../format';
import { brandLines, brandTitle } from '../brand';

/* ============================================================
   PRINT FRAME — A4 documents via window.open, same pattern as
   rental.html's printPaymentReceipt (kept for popup/printer UX).
   ============================================================ */

export function openPrintWindow(title: string, body: string, width = 880, height = 960): void {
  const w = window.open('', '_blank', `width=${width},height=${height}`);
  if (!w) return;
  w.document.write(`<!DOCTYPE html><html><head><meta charset="UTF-8"/><link rel="preconnect" href="https://fonts.googleapis.com"/><link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&display=swap" rel="stylesheet"/><title>${esc(title)}</title>
    <style>
      *{box-sizing:border-box;margin:0;padding:0}
      body{font-family:'Cairo','Segoe UI',Tahoma,Arial,sans-serif;padding:38px;color:#111;max-width:800px;margin:0 auto;font-size:13px}
      .receipt-header{display:flex;align-items:center;justify-content:space-between;border-bottom:3px double #333;padding-bottom:18px;margin-bottom:20px}
      .logo-block{display:flex;align-items:center;gap:14px}
      .logo-block img{max-height:80px;max-width:200px}
      .company-name{font-size:21px;font-weight:700;line-height:1.1}
      .company-name-2{font-size:12px;font-weight:600;color:#444;letter-spacing:2px;text-transform:uppercase;margin-top:2px}
      .company-tagline{font-size:11px;color:#777;letter-spacing:1px}
      .company-contact{font-size:11px;color:#555;margin-top:4px;line-height:1.6}
      .doc-title{font-size:24px;font-weight:700;letter-spacing:1px;text-align:right}
      .doc-sub{font-size:12px;color:#777;text-align:right;margin-top:4px}
      .ar-line{font-family:'Cairo',Arial,sans-serif;direction:rtl;text-align:right;font-size:15px;font-weight:700;margin-top:2px}
      .meta-row{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:16px}
      .meta-box{border:1px solid #ddd;padding:10px 12px;border-radius:6px;background:#fafafa}
      .meta-label{font-size:10px;color:#888;letter-spacing:1px;margin-bottom:3px}
      .meta-value{font-size:13px;font-weight:600}
      .amount-box{border:2px solid #333;padding:18px;text-align:center;margin:20px 0;background:#f5f5f5;border-radius:6px}
      .amount-lbl{font-size:11px;color:#666;letter-spacing:2px;margin-bottom:6px}
      .amount-val{font-size:34px;font-weight:700;color:#111}
      .amount-words{font-size:12px;color:#555;margin-top:6px;font-style:italic}
      .detail-table{width:100%;border-collapse:collapse;margin-top:8px;font-size:12.5px}
      .detail-table td{padding:8px 10px;border-bottom:1px solid #eee}
      .detail-table td:first-child{font-weight:600;color:#555;width:34%;background:#fafafa}
      .footer{margin-top:38px;display:grid;grid-template-columns:1fr 1fr;gap:30px;padding-top:18px;border-top:1px solid #ddd}
      .sig{text-align:center;font-size:12px}
      .sig-line{border-top:1px solid #333;margin-top:44px;padding-top:6px;color:#555}
      .footer-note{text-align:center;font-size:10px;color:#888;margin-top:26px;padding-top:10px;border-top:1px dashed #ccc}
      .big-code{font-size:30px;font-weight:800;letter-spacing:2px;text-align:center;background:#F0F1FD;color:#4F53B8;padding:10px;border-radius:10px;margin:14px 0 4px}
      .addr{text-align:center;color:#555;font-size:12px;margin-bottom:16px}
      .clause-print{margin-bottom:12px;page-break-inside:avoid}
      .clause-t{font-weight:700;font-size:12.5px;margin-bottom:3px}
      .clause-x{font-size:12px;color:#333;white-space:pre-wrap;line-height:1.6}
      table.list{width:100%;border-collapse:collapse;font-size:11px;margin-top:10px}
      table.list th,table.list td{border:1px solid #ccc;padding:5px 7px;text-align:left}
      table.list th{background:#f0f0f0}
      .text-right{text-align:right}.text-center{text-align:center}.text-green{color:#16a34a}.text-red{color:#e5484d}
      .dr{color:#e5484d;font-weight:700}.cr{color:#16a34a;font-weight:700}
      .dc-flag{font-size:9.5px;font-weight:800;letter-spacing:1px}
      .legend{border:1px solid #ddd;border-radius:6px;background:#fafafa;padding:8px 12px;margin:12px 0;font-size:10.5px;color:#555;line-height:1.7;page-break-inside:avoid}
      .legend b{color:#111}
      tr.total td{font-weight:700;background:#f5f5f5}
      .os-summary{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:14px}
      .stat-card{border:1px solid #ccc;padding:10px;border-radius:6px;page-break-inside:avoid}
      .stat-label{font-size:10px;color:#666;margin-bottom:4px}
      .stat-value{font-size:17px;font-weight:800}
      .stat-sub{font-size:10px;color:#888;margin-top:2px}
      .card-title{font-weight:700;margin:14px 0 8px;font-size:14px}
      .unit-code{font-family:monospace;font-weight:700}
      .badge{display:inline-block;padding:2px 7px;border-radius:10px;font-size:10px;background:#eee}
      .sigs{margin-top:34px;display:grid;grid-template-columns:1fr 1fr;gap:30px}
      .foot{text-align:center;font-size:10px;color:#888;margin-top:22px;padding-top:8px;border-top:1px dashed #ccc}
      @media print{body{padding:20px}}
    </style></head><body>
    ${body}
    </body></html>`);
  w.document.close();
  setTimeout(() => {
    w.focus();
    w.print();
  }, 400);
}

/** standard bilingual header block used by all documents */
export function docHeader(titleEn: string, titleAr: string, sub: string, s: Record<string, unknown>): string {
  const logo = s.logo ? `<img src="${esc(s.logo as string)}" alt="logo"/>` : '';
  // stacked two-line brand: "OOS" over "Property Management"
  const [line1, line2] = brandLines(s);
  return `<div class="receipt-header">
    <div class="logo-block">
      ${logo}
      <div>
        <div class="company-name">${esc(line1)}</div>
        <div class="company-name-2">${esc(line2)}</div>
        <div class="company-contact">
          ${s.address ? esc(s.address as string) + '<br/>' : ''}
          ${s.phone ? 'Tel: ' + esc(s.phone as string) + ' · ' : ''}${s.email ? esc(s.email as string) : ''}
        </div>
      </div>
    </div>
    <div>
      <div class="doc-title">${esc(titleEn)}</div>
      <div class="ar-line">${esc(titleAr)}</div>
      <div class="doc-sub">${esc(sub)}</div>
    </div>
  </div>`;
}

/** one-line brand for print window titles */
export function printBrandTitle(): string {
  return brandTitle();
}

/** footer note accepts one string or several lines — lines are joined
 *  with real <br/> elements (never escaped, so no literal "<br>" text) */
export function docFooter(leftSig: string, rightSig: string, generatedNote: string | string[]): string {
  const note = (Array.isArray(generatedNote) ? generatedNote : [generatedNote]).map((line) => esc(line)).join('<br/>');
  return `<div class="footer">
      <div class="sig"><div class="sig-line">${esc(leftSig)}</div></div>
      <div class="sig"><div class="sig-line">${esc(rightSig)}</div></div>
    </div>
    <div class="footer-note">${note}</div>`;
}
