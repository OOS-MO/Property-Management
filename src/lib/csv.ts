/** download rows as a UTF-8 CSV (BOM so Excel shows Arabic correctly) */
export function downloadCSV(filename: string, rows: (string | number)[][]): void {
  const cell = (v: string | number) => {
    const s = String(v ?? '');
    return /[\",\n\r]/.test(s) ? '"' + s.replace(/\"/g, '""') + '"' : s;
  };
  const blob = new Blob(['\uFEFF' + rows.map((r) => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}