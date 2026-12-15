import { esc } from '../format';

/* Bidi isolation for mixed Arabic / English print text.
   Every run that runs against the paragraph direction (dates, codes,
   amounts inside Arabic text; Arabic words inside English text) is
   wrapped in <bdi> so numbers, hyphens, brackets and parentheses can
   never flip or split a sentence. Matching is done on the RAW text and
   each piece is escaped separately (no HTML entity is ever split). */

const AR = '\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF';
const HAS_AR = new RegExp(`[${AR}]`);
// bracket groups stay whole: "[Y97-0-231]" ; otherwise a Latin/digit run
const LTR_RUN = /\[[^\]\n]*\]|[A-Za-z0-9](?:[A-Za-z0-9 .,:\/\-_%+#&@]*[A-Za-z0-9%])?/g;
const RTL_RUN = new RegExp(`[${AR}](?:[${AR}\\s\\u064B-\\u0652\u060C\u061B\u061F]*[${AR}])?`, 'g');

export function hasArabic(s: string): boolean {
  return HAS_AR.test(s);
}

function wrap(text: string, re: RegExp, dir: 'ltr' | 'rtl'): string {
  let out = '';
  let last = 0;
  for (const m of text.matchAll(re)) {
    const i = m.index ?? 0;
    out += esc(text.slice(last, i)) + `<bdi dir="${dir}">${esc(m[0])}</bdi>`;
    last = i + m[0].length;
  }
  return out + esc(text.slice(last));
}

/** escape + isolate the runs that go against `base` direction */
export function bidiHtml(text: string, base: 'ltr' | 'rtl' = 'ltr'): string {
  return base === 'rtl' ? wrap(text, LTR_RUN, 'ltr') : wrap(text, RTL_RUN, 'rtl');
}

/** pick the paragraph direction from the text itself (Arabic letters → rtl) */
export function paragraphDir(text: string): 'ltr' | 'rtl' {
  return hasArabic(text) ? 'rtl' : 'ltr';
}
