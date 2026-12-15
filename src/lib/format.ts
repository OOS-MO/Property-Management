/* ============================================================
   FORMAT HELPERS — money (EGP), dates (ISO), amount-to-words
   All date math is LOCAL-time safe: ISO strings are built from
   local date parts (never via toISOString, which shifts the day
   for any timezone east of UTC, e.g. Africa/Cairo).
   ============================================================ */

function toLocalISO(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function todayISO(): string {
  return toLocalISO(new Date());
}

export function fmtDate(iso?: string | null, withWeekday?: boolean): string {
  if (!iso) return '—';
  const d = new Date(iso + 'T00:00:00');
  if (isNaN(d.getTime())) return iso;
  const opts: Intl.DateTimeFormatOptions = withWeekday
    ? { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' }
    : { day: '2-digit', month: 'short', year: 'numeric' };
  return d.toLocaleDateString('en-GB', opts);
}

export function fmtMoney(n: number | undefined | null, withCurrency?: boolean, currency?: string): string {
  const v = Number(n) || 0;
  const s = v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return withCurrency ? `${currency || 'EGP'} ${s}` : s;
}

/** whole-number money for Dashboard & Reports: `1,000` / `-1,000` (no decimals) */
export function fmtWhole(n: number | undefined | null, withCurrency?: boolean, currency?: string): string {
  const v = Math.round(Number(n) || 0);
  const s = (v === 0 ? 0 : v).toLocaleString('en-US', { maximumFractionDigits: 0 });
  return withCurrency ? `${currency || 'EGP'} ${s}` : s;
}

/** colour class for a signed amount: green when positive, red when negative */
export function signClass(n: number | undefined | null): string {
  const v = Math.round(Number(n) || 0);
  return v > 0 ? 'text-green' : v < 0 ? 'text-red' : '';
}

export function daysBetween(a: string, b: string): number {
  const d1 = new Date(a + 'T00:00:00');
  const d2 = new Date(b + 'T00:00:00');
  return Math.max(0, Math.round((d2.getTime() - d1.getTime()) / 86400000));
}

export function addDaysISO(iso: string, n: number): string {
  const d = new Date(iso + 'T00:00:00');
  d.setDate(d.getDate() + n);
  return toLocalISO(d);
}

/** add whole months keeping the SAME day-of-month (anchored billing):
 *  2026-12-10 + 1 month = 2027-01-10 (never drifts to month-end) */
export function addMonthsISO(iso: string, n: number): string {
  const d = new Date(iso + 'T00:00:00');
  const day = d.getDate();
  d.setMonth(d.getMonth() + n);
  if (d.getDate() < day) d.setDate(0); // clamp to end of month (e.g. Jan 31 → Feb 28)
  return toLocalISO(d);
}

export function isBetween(iso: string, start: string, endExclusive: string): boolean {
  return iso >= start && iso < endExclusive;
}

export function monthsBetween(a: string, b: string): number {
  const d1 = new Date(a + 'T00:00:00');
  const d2 = new Date(b + 'T00:00:00');
  const y = d2.getFullYear() - d1.getFullYear();
  const m = d2.getMonth() - d1.getMonth();
  const dDays = d2.getDate() - d1.getDate();
  return Math.max(0, y * 12 + m + dDays / 30);
}

export function esc(s: unknown): string {
  return String(s ?? '').replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string),
  );
}

export function monthKey(iso: string): string {
  return (iso || '').slice(0, 7);
}

export function monthLabelOf(key: string): string {
  const d = new Date(key + '-01T00:00:00');
  return d.toLocaleDateString('en-GB', { month: 'short', year: '2-digit' });
}

/** full period label used on statements: `Jan/2027` */
export function periodLabelOfISO(iso: string): string {
  const d = new Date(iso + 'T00:00:00');
  if (isNaN(d.getTime())) return iso;
  return `${d.toLocaleDateString('en-GB', { month: 'short' })}/${d.getFullYear()}`;
}

/** signed money for expense styling: `-1,000.00` in red contexts */
export function fmtMoneyNegative(n: number | undefined | null): string {
  const v = Number(n) || 0;
  return (v > 0 ? '-' : '') + v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** amount to English words — kept from rental.html for printed receipts */
export function numberToWords(num: number): string {
  const n = Number(num) || 0;
  if (n === 0) return 'Zero';
  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const say = (x: number): string => {
    if (x < 20) return ones[x];
    if (x < 100) return tens[Math.floor(x / 10)] + (x % 10 ? ' ' + ones[x % 10] : '');
    if (x < 1000) return ones[Math.floor(x / 100)] + ' Hundred' + (x % 100 ? ' ' + say(x % 100) : '');
    if (x < 1000000) return say(Math.floor(x / 1000)) + ' Thousand' + (x % 1000 ? ' ' + say(x % 1000) : '');
    if (x < 1000000000) return say(Math.floor(x / 1000000)) + ' Million' + (x % 1000000 ? ' ' + say(x % 1000000) : '');
    return String(x);
  };
  const intPart = Math.floor(n);
  const decPart = Math.round((n - intPart) * 100);
  let out = say(intPart);
  if (decPart > 0) out += ' and ' + say(decPart) + '/100';
  return out + ' only';
}
