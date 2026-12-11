import React, { useState } from 'react';
import { RefreshCw, Zap } from 'lucide-react';
import { useDataStore } from '../../store/data';
import { useLangStore, t } from '../../lib/i18n';
import { toast } from '../../store/toast';
import { todayISO, addDaysISO } from '../../lib/format';
import { isLocalMode, NS } from '../../firebase/client';
import { getWebhookUrl, isAutoSend, setAutoSend, RESERVATION_FIELDS } from '../../services/webhook';

/* Make.com Channel Manager — outbound webhook (localStorage, kept from
   rental.html). Auto-send fires on reservation created / updated /
   deleted whenever a URL is saved and auto-send is ON. Inbound bookings
   are written by Make.com straight into `${NS}_reservations`; the manual
   refresh pulls them with a single getDocs (no onSnapshot — Spark-safe). */

const FIELD_NOTES: Record<string, string> = {
  unitId: 'string — Firestore doc id of the unit (oosrental_units)',
  clientId: 'string — Firestore doc id of the client (oosrental_clients)',
  checkIn: 'ISO date "YYYY-MM-DD" — arrival',
  checkOut: 'ISO date "YYYY-MM-DD" — departure (exclusive)',
  source: 'Manual | Airbnb | Booking.com',
  externalId: 'string — channel booking id (e.g. HM123456789)',
  status: 'confirmed | tentative | completed | cancelled',
};

export function IntegrationsTab() {
  const [url, setUrl] = useState(getWebhookUrl());
  const [auto, setAuto] = useState(isAutoSend());
  const [syncing, setSyncing] = useState(false);
  const { reservations, refresh } = useDataStore();
  void useLangStore((s) => s.lang); // re-render on language change

  const connected = url.trim().length > 0;

  const save = () => {
    const u = url.trim();
    if (u && !u.startsWith('http')) return; // simple validation
    localStorage.setItem('make_webhook_url', u);
    toast(u ? t('webhookSaved') : t('webhookCleared'), 'success');
  };

  const toggleAuto = () => {
    const next = !auto;
    setAutoSend(next);
    setAuto(next);
    toast(next ? t('autoSendOn') : t('autoSendOff'), 'success');
  };

  const test = async () => {
    try {
      const resp = await fetch(url.trim(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'test',
          collection: `${NS}_reservations`,
          bookingId: 'TEST-001',
          source: 'Manual',
          unitName: 'Test Unit',
          clientName: 'Test Client',
          checkIn: todayISO(),
          checkOut: addDaysISO(todayISO(), 3),
          total: 3600,
          status: 'confirmed',
          timestamp: new Date().toISOString(),
          message: 'OOS Property Management test connection ping',
        }),
      });
      if (resp.ok) toast(t('webhookTestOk'), 'success');
      else toast(`Make.com: ${resp.status}`, 'warn');
    } catch (e) {
      toast('Connection failed: ' + (e as Error).message, 'error');
    }
  };

  const manualRefresh = async () => {
    setSyncing(true);
    try {
      await refresh('reservations'); // single getDocs read — no onSnapshot
      toast(`${t('reservationsSynced')}: ${useDataStore.getState().reservations.length}`, 'success');
    } catch (e) {
      toast('Sync failed: ' + (e as Error).message, 'error');
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="bg-surface border border-line rounded-lg shadow-card p-5 relative overflow-hidden">
        <div className="absolute top-0 inset-x-0 h-[3px]" style={{ background: 'linear-gradient(135deg,#F76B15 0%,#E649A8 100%)' }} />
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="font-bold text-[14px]">{t('webhookTitle')}</div>
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-full border ${
                connected ? 'bg-[#E8F8EF] text-[#137A43] border-[#BBE9CD]' : 'bg-[#FDECEC] text-[#C2373B] border-[#F6C6C8]'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full" style={{ background: connected ? 'var(--green)' : 'var(--red)' }} />
              {connected ? t('webhookCfg') : t('webhookNotCfg')}
            </span>
            {connected && (
              <span
                className={`inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-full border ${
                  auto ? 'bg-[#E8F8EF] text-[#137A43] border-[#BBE9CD]' : 'bg-surface2 text-ink2 border-line2'
                }`}
              >
                <Zap size={11} />
                {auto ? t('autoSendOn') : t('autoSendOff')}
              </span>
            )}
          </div>
        </div>

        <div className="max-w-xl">
          <label className="block text-[12.5px] font-semibold text-ink2 mb-1.5">{t('webhookUrlL')}</label>
          <input
            type="url"
            dir="ltr"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://hook.eu1.make.com/xxxxxxxxxxxxxxxx"
            className="w-full h-10 px-3 bg-surface text-[12.5px] mono border border-line2 rounded-lg outline-none focus:border-accent"
          />
          <div className="text-[11px] text-ink3 mt-1.5">{isLocalMode ? t('integrationLocalDisabled') : t('webhookAutoSendHint')}</div>
        </div>

        <div className="flex flex-wrap gap-2.5 mt-4">
          <button onClick={save} className="h-9 px-4 rounded-full bg-accent text-white text-[12.5px] font-semibold hover:bg-accent-deep transition-colors">
            {t('saveWebhook')}
          </button>
          {connected && (
            <>
              {!isLocalMode && (
                <>
                  <button onClick={toggleAuto} className="h-9 px-4 rounded-full bg-surface border border-line2 text-ink text-[12.5px] font-semibold hover:border-accent hover:text-accent transition-colors">
                    {auto ? t('disableAutoSend') : t('enableAutoSend')}
                  </button>
                  <button onClick={test} className="h-9 px-4 rounded-full bg-surface border border-line2 text-ink text-[12.5px] font-semibold hover:border-accent hover:text-accent transition-colors">
                    {t('testConn')}
                  </button>
                  <button onClick={manualRefresh} disabled={syncing} className="h-9 px-4 rounded-full bg-surface border border-line2 text-ink text-[12.5px] font-semibold hover:border-accent hover:text-accent transition-colors inline-flex items-center gap-1.5 disabled:opacity-60">
                    <RefreshCw size={13} className={syncing ? 'animate-spin' : ''} />
                    {t('manualResSync')}
                  </button>
                </>
              )}
              <button onClick={() => { localStorage.removeItem('make_webhook_url'); setUrl(''); toast(t('webhookCleared'), 'success'); }} className="h-9 px-4 rounded-full bg-red text-white text-[12.5px] font-semibold hover:opacity-90 transition-opacity">
                {t('removeWebhook')}
              </button>
            </>
          )}
        </div>
      </div>

      {/* oosrental_reservations field reference */}
      <div className="bg-surface border border-line rounded-lg shadow-card p-5">
        <div className="font-bold text-[13.5px] mb-1">{t('resFieldRef')}</div>
        <div className="text-[11.5px] text-ink3 mb-3">{t('resFieldRefHint')}</div>
        <div className="overflow-auto">
          <table className="w-full text-[12px] border-collapse" style={{ minWidth: 560 }}>
            <thead>
              <tr className="bg-surface2 text-ink2 text-[11px] uppercase">
                <th className="text-start px-3 py-2 border-b border-line">{'Field'}</th>
                <th className="text-start px-3 py-2 border-b border-line">{t('description')}</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td colSpan={2} className="px-3 py-2 border-b border-line mono text-[11px] text-accent font-bold">oosrental_reservations</td>
              </tr>
              {RESERVATION_FIELDS.map((f) => (
                <tr key={f} className="hover:bg-surface2/60">
                  <td className="px-3 py-1.5 border-b border-line mono font-bold text-[11.5px]" dir="ltr">{f}</td>
                  <td className="px-3 py-1.5 border-b border-line text-ink2" dir="ltr">{FIELD_NOTES[f]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="text-[11px] text-ink3 mt-3">
          {t('inboundHint')} · {t('sparkReadHint')}
        </div>
      </div>

      <div className="text-[11.5px] text-ink3">
        {t('localCount')}: {reservations.length}
      </div>
    </div>
  );
}
