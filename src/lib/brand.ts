import type { Settings } from '../types/models';

/* ============================================================
   BRAND — stacked two-line display title used everywhere
   (app header, browser title, print templates, metadata).

   Line 1: OOS
   Line 2: Property Management

   Collection keys, IDs and numbering formats (C-00001, OA-0001,
   INC-/EXP-/TRF-, CL-00001) are NOT affected by the rebrand.
   ============================================================ */

export const BRAND_LINE1 = 'OOS';
export const BRAND_LINE2 = 'Property Management';
/** legacy default that existing settings documents may still carry */
export const BRAND_LEGACY_COMPANY = 'OOS Rental';
export const BRAND_LEGACY_TAGLINES = ['Property Management Office', 'Property Management'];

/** one-line title for browser <title>, print window titles, filenames */
export function brandTitle(): string {
  return `${BRAND_LINE1} — ${BRAND_LINE2}`;
}

/**
 * Two brand lines honouring a customized company name from Settings.
 * Legacy documents that still carry the old default ("OOS Rental")
 * are upgraded to the new stacked brand automatically.
 */
export function brandLines(settings?: Partial<Settings> | Record<string, unknown> | null): [string, string] {
  const s = (settings || {}) as Partial<Settings>;
  const company = (s.company || '').trim();
  if (company && company !== BRAND_LEGACY_COMPANY) {
    return [company, (s.tagline || '').trim() || BRAND_LINE2];
  }
  return [BRAND_LINE1, BRAND_LINE2];
}
