import { isLocalMode, NS } from '../firebase/client';
import type { Reservation } from '../types/models';

/* ============================================================
   MAKE.COM CHANNEL MANAGER — outbound webhook.
   Same storage key as rental.html (localStorage), same
   oosrental_reservations field reference. Fire-and-forget:
   never blocks the UI, never opens onSnapshot (Spark-safe).
   ============================================================ */

const URL_KEY = 'make_webhook_url';
const AUTO_KEY = 'make_webhook_auto';

export function getWebhookUrl(): string {
  if (typeof localStorage === 'undefined') return '';
  return (localStorage.getItem(URL_KEY) || '').trim();
}

export function isAutoSend(): boolean {
  if (typeof localStorage === 'undefined') return false;
  // default ON whenever a URL is saved
  return localStorage.getItem(AUTO_KEY) !== '0';
}

export function setAutoSend(on: boolean): void {
  localStorage.setItem(AUTO_KEY, on ? '1' : '0');
}

export type WebhookAction = 'created' | 'updated' | 'deleted';

/** Document fields sent for oosrental_reservations (reference for Make.com) */
export const RESERVATION_FIELDS = [
  'unitId',
  'clientId',
  'checkIn',
  'checkOut',
  'source',
  'externalId',
  'status',
] as const;

/**
 * Send a reservation event to the saved Make.com webhook.
 * Returns true on 2xx; failures are swallowed after being logged
 * (the reservation itself is already safely stored in Firestore).
 */
export async function sendReservationWebhook(action: WebhookAction, r: Reservation): Promise<boolean> {
  if (isLocalMode) return false;
  const url = getWebhookUrl();
  if (!url || !isAutoSend()) return false;
  try {
    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action, // created | updated | deleted (cancel = updated with status)
        collection: `${NS}_reservations`,
        reservationId: r.id,
        unitId: r.unitId,
        clientId: r.clientId,
        checkIn: r.checkIn,
        checkOut: r.checkOut,
        source: r.source,
        externalId: r.externalId,
        status: r.status,
        rateMode: r.rateMode,
        rate: r.rate,
        total: r.total,
        notes: r.notes || '',
        timestamp: new Date().toISOString(),
      }),
    });
    if (!resp.ok) console.warn('Make.com webhook responded', resp.status);
    return resp.ok;
  } catch (e) {
    console.warn('Make.com webhook failed', e);
    return false;
  }
}

/** non-blocking helper for UI code */
export function notifyReservationWebhook(action: WebhookAction, r: Reservation): void {
  void sendReservationWebhook(action, r);
}
