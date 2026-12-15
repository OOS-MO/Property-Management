import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { useDataStore } from '../../store/data';
import { useLangStore, t } from '../../lib/i18n';
import { addDaysISO, fmtDate, todayISO } from '../../lib/format';
import { unitCode } from '../../lib/codes';
import { Badge, EmptyState } from '../../components/ui/feedback';
import { usePaymentsCache } from '../../store/paymentsCache';
import { reservationPaymentStatus, type PaymentStatus } from '../../lib/stays';
import { Button } from '../../components/ui/primitives';
import { ReservationForm } from './ReservationForm';
import type { Payment, Reservation } from '../../types/models';

/* ============================================================
   TIMELINE MAP — rows = units, columns = days (or months).
   View modes: Yearly (12 month columns) / Monthly / Weekly /
   Daily. Quick year + month pickers next to Prev / Today / Next.
   Long contract = blue · Short reservation/contract = green ·
   Owner stay = orange · Maintenance = red · Unconfirmed = violet ·
   Vacant = grey. Reservation blocks also show a payment badge
   (Paid / Partial Pay / Unpaid) computed from recorded receipts.
   Click a block → open its contract; click an empty day → new
   reservation prefilled with that unit and date.
   ============================================================ */

const COLORS = {
  long: '#2F6FEB',
  short: '#16A34A',
  owner: '#F76B15',
  maintenance: '#E5484D',
  unconfirmed: '#EAB308',
  vacant: '#E9EDF3',
};

type ViewMode = 'yearly' | 'monthly' | 'weekly' | 'daily';

interface Block {
  key: string;
  kind: 'long' | 'short' | 'owner' | 'maintenance' | 'unconfirmed';
  label: string;
  sub?: string;
  start: number;
  span: number;
  contractId?: string;
  reservationId?: string;
  payStatus?: PaymentStatus;
}

interface Column {
  key: string; // unique
  iso: string; // anchor date (first day for months)
  top: string; // small top label
  main: string; // big label
  title: string; // tooltip
}

function daysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

function isoOf(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** ISO helpers returning raw parts */
function yOf(iso: string) { return Number(iso.slice(0, 4)); }
function mOf(iso: string) { return Number(iso.slice(5, 7)) - 1; }
function dOf(iso: string) { return Number(iso.slice(8, 10)); }

/** Monday of the week containing iso */
function weekStart(iso: string): string {
  const d = new Date(iso + 'T00:00:00');
  const wd = (d.getDay() + 6) % 7; // Mon=0
  return addDaysISO(iso, -wd);
}

export function TimelinePage() {
  const { units, contracts, reservations, clients } = useDataStore();
  const lang = useLangStore((s) => s.lang);
  const ensurePayments = usePaymentsCache((s) => s.ensure);
  const [payments, setPayments] = useState<Payment[]>([]);
  const navigate = useNavigate();
  const [params] = useSearchParams();

  const today = todayISO();

  // payment state for the grid badges (one cached read up to today)
  useEffect(() => {
    let alive = true;
    ensurePayments(today)
      .then((entry) => {
        if (alive) setPayments(entry.payments);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [ensurePayments, today]);
  const [mode, setMode] = useState<ViewMode>('monthly');
  const [cursor, setCursor] = useState(today); // anchor ISO date
  const [form, setForm] = useState<Reservation | 'new' | null>(null);
  const [prefill, setPrefill] = useState<{ unitId?: string; checkIn?: string; checkOut?: string; clientId?: string }>({});

  useEffect(() => {
    const rid = params.get('reservation');
    if (!rid) return;
    const r = reservations.find((x) => x.id === rid);
    if (r) {
      setForm(r);
      setPrefill({});
    }
  }, [params, reservations]);

  const locale = lang === 'ar' ? 'ar-EG' : 'en-GB';

  /* ---------- range + columns per mode ---------- */
  const range = useMemo((): { startISO: string; endISO: string; cols: Column[]; colWidth: number } => {
    const cy = yOf(cursor);
    const cm = mOf(cursor);

    if (mode === 'yearly') {
      const cols: Column[] = Array.from({ length: 12 }).map((_, i) => ({
        key: `m-${i}`,
        iso: isoOf(cy, i, 1),
        top: '',
        main: new Date(cy, i, 1).toLocaleDateString(locale, { month: 'short' }),
        title: new Date(cy, i, 1).toLocaleDateString(locale, { month: 'long', year: 'numeric' }),
      }));
      return { startISO: isoOf(cy, 0, 1), endISO: isoOf(cy, 11, daysInMonth(cy, 11)), cols, colWidth: 110 };
    }

    if (mode === 'weekly') {
      const s = weekStart(cursor);
      const cols: Column[] = Array.from({ length: 7 }).map((_, i) => {
        const iso = addDaysISO(s, i);
        const d = new Date(iso + 'T00:00:00');
        return {
          key: iso,
          iso,
          top: d.toLocaleDateString(locale, { weekday: 'short' }),
          main: d.toLocaleDateString(locale, { day: '2-digit' }),
          title: fmtDate(iso, true),
        };
      });
      return { startISO: s, endISO: addDaysISO(s, 6), cols, colWidth: 64 };
    }

    if (mode === 'daily') {
      const cols: Column[] = [{
        key: cursor,
        iso: cursor,
        top: new Date(cursor + 'T00:00:00').toLocaleDateString(locale, { weekday: 'long' }),
        main: new Date(cursor + 'T00:00:00').toLocaleDateString(locale, { day: '2-digit', month: 'short' }),
        title: fmtDate(cursor, true),
      }];
      return { startISO: cursor, endISO: cursor, cols, colWidth: 260 };
    }

    // monthly (default)
    const dim = daysInMonth(cy, cm);
    const cols: Column[] = Array.from({ length: dim }).map((_, i) => {
      const iso = isoOf(cy, cm, i + 1);
      const d = new Date(iso + 'T00:00:00');
      return {
        key: iso,
        iso,
        top: d.toLocaleDateString(locale, { weekday: 'short' }),
        main: d.toLocaleDateString(locale, { day: '2-digit' }),
        title: fmtDate(iso, true),
      };
    });
    return { startISO: isoOf(cy, cm, 1), endISO: isoOf(cy, cm, dim), cols, colWidth: 38 };
  }, [mode, cursor, locale]);

  const nCols = range.cols.length;

  /* day index of an ISO date relative to range start (-1 → before, nCols → after) */
  const dayIndex = (iso: string): number => {
    const t1 = new Date(iso + 'T00:00:00').getTime();
    const t0 = new Date(range.startISO + 'T00:00:00').getTime();
    return Math.round((t1 - t0) / 86400000);
  };

  /** month index within the range year for yearly mode */
  const monthIndex = (iso: string): number => (yOf(iso) - yOf(cursor)) * 12 + mOf(iso);

  const blocksFor = (unitId: string): Block[] => {
    const out: Block[] = [];
    const isYear = mode === 'yearly';
    contracts.forEach((c) => {
      if (c.unitId !== unitId || c.status === 'cancelled' || c.status === 'draft') return;
      if (!c.dateFrom || !c.dateTo) return;
      if (c.dateTo < range.startISO || c.dateFrom > range.endISO) return;
      const start = Math.max(0, isYear ? monthIndex(c.dateFrom) : dayIndex(c.dateFrom));
      const end = Math.min(nCols, isYear ? monthIndex(c.dateTo) + 1 : dayIndex(c.dateTo) + 1);
      if (end <= start) return;
      out.push({
        key: 'c-' + c.id,
        kind: c.type === 'short' ? 'short' : 'long',
        label: c.tenantName || c.contractNo || '—',
        sub: c.contractNo,
        start,
        span: end - start,
        contractId: c.id,
      });
    });
    reservations.forEach((r) => {
      if (r.unitId !== unitId || r.status === 'cancelled') return;
      if (r.checkOut < range.startISO || r.checkIn > range.endISO) return;
      const client = clients.find((x) => x.id === r.clientId);
      // checkout day is exclusive (the guest leaves that day)
      const lastNight = addDaysISO(r.checkOut, -1);
      const start = Math.max(0, isYear ? monthIndex(r.checkIn) : dayIndex(r.checkIn));
      const end = Math.min(nCols, isYear ? monthIndex(lastNight) + 1 : dayIndex(r.checkOut));
      if (end <= start) return;
      const payStatus = reservationPaymentStatus(r, payments);
      // unconfirmed = tentative booking or nothing paid yet (still overridable
      // in the reservation form); paid / partial stays render as confirmed green
      const unconfirmed = r.status === 'tentative' || (payStatus === 'unpaid' && r.status !== 'completed');
      const payLabel =
        payStatus === 'paid' ? t('payStatusPaid') : payStatus === 'partial' ? t('payStatusPartial') : t('payStatusUnpaid');
      out.push({
        key: 'r-' + r.id,
        kind: unconfirmed ? 'unconfirmed' : 'short',
        label: client?.name || '—',
        sub: `${r.status === 'tentative' ? t('tentative') + ' · ' : ''}${payLabel}`,
        start,
        span: end - start,
        reservationId: r.id,
        payStatus,
      });
    });
    return out;
  };

  // units with NO booking in the visible range float to the top automatically; the rest follow by code
  const blocksByUnit = new Map<string, Block[]>();
  units.forEach((u) => blocksByUnit.set(u.id, blocksFor(u.id)));
  const sortedUnits = units.slice().sort((a, b) => {
    const av = (blocksByUnit.get(a.id) || []).length === 0 ? 0 : 1;
    const bv = (blocksByUnit.get(b.id) || []).length === 0 ? 0 : 1;
    return av - bv || unitCode(a).localeCompare(unitCode(b));
  });
  const monthReservations = reservations.filter((r) => r.status !== 'cancelled' && r.checkIn <= range.endISO && r.checkOut >= range.startISO).length;

  /* ---------- header label + navigation ---------- */
  const periodLabel = useMemo(() => {
    if (mode === 'yearly') return String(yOf(cursor));
    if (mode === 'daily') return new Date(cursor + 'T00:00:00').toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    if (mode === 'weekly') return `${fmtDate(range.startISO)} → ${fmtDate(range.endISO)}`;
    return new Date(cursor + 'T00:00:00').toLocaleDateString(locale, { month: 'long', year: 'numeric' });
  }, [mode, cursor, range.startISO, range.endISO, locale]);

  const step = (dir: 1 | -1) => {
    const d = dir; // -1 prev, +1 next
    if (mode === 'daily') setCursor(addDaysISO(cursor, d));
    else if (mode === 'weekly') setCursor(addDaysISO(cursor, 7 * d));
    else if (mode === 'monthly') {
      const dt = new Date(cursor + 'T00:00:00');
      dt.setDate(1);
      dt.setMonth(dt.getMonth() + d);
      const dd = Math.min(dOf(cursor), daysInMonth(dt.getFullYear(), dt.getMonth()));
      setCursor(isoOf(dt.getFullYear(), dt.getMonth(), dd));
    } else setCursor(isoOf(yOf(cursor) + d, Math.min(mOf(cursor), 11), Math.min(dOf(cursor), daysInMonth(yOf(cursor) + d, 11))));
  };

  const goToday = () => setCursor(today);

  /* quick year / month picker — years extend to cover long-term contract
     ends (e.g. a 2026→2028 lease is fully reachable in the yearly view) */
  const curYear = yOf(today);
  const maxDataYear = useMemo(() => {
    let m = 0;
    contracts.forEach((c) => {
      if (c.dateTo) {
        const y = yOf(c.dateTo);
        if (y > m) m = y;
      }
    });
    reservations.forEach((r) => {
      const y = yOf(r.checkOut);
      if (y > m) m = y;
    });
    return m;
  }, [contracts, reservations]);
  const lastYear = Math.max(curYear + 5, maxDataYear);
  const yearOptions = Array.from({ length: lastYear - (curYear - 1) + 1 }).map((_, i) => curYear - 1 + i);
  const monthOptions = Array.from({ length: 12 }).map((_, i) => ({
    value: i,
    label: new Date(2024, i, 1).toLocaleDateString(locale, { month: 'short' }),
  }));

  const openReservation = (unitId?: string, dayIso?: string) => {
    setPrefill({ unitId, checkIn: dayIso });
    setForm('new');
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[19px] font-extrabold text-ink">{t('timelineMap')}</h1>
          <div className="text-[12px] text-ink2 mt-0.5">
            {periodLabel} · {sortedUnits.length} {t('units')} · {monthReservations} {t('resCountLbl')}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {/* view mode */}
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value as ViewMode)}
            className="h-9 px-3 bg-surface text-[12.5px] font-semibold border border-line rounded-lg cursor-pointer outline-none focus:border-accent"
            title={t('viewMode')}
          >
            <option value="yearly">{t('yearlyView')}</option>
            <option value="monthly">{t('monthlyView')}</option>
            <option value="weekly">{t('weeklyView')}</option>
            <option value="daily">{t('dailyView')}</option>
          </select>

          {/* quick year + month pickers */}
          <select
            value={yOf(cursor)}
            onChange={(e) => {
              const ny = Number(e.target.value);
              setCursor(isoOf(ny, Math.min(mOf(cursor), 11), Math.min(dOf(cursor), daysInMonth(ny, mOf(cursor)))));
            }}
            className="h-9 px-2.5 bg-surface text-[12.5px] font-semibold border border-line rounded-lg cursor-pointer outline-none focus:border-accent"
            dir="ltr"
            title={t('yearLbl')}
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
          <select
            value={mOf(cursor)}
            onChange={(e) => {
              const nm = Number(e.target.value);
              setCursor(isoOf(yOf(cursor), nm, Math.min(dOf(cursor), daysInMonth(yOf(cursor), nm))));
            }}
            className="h-9 px-2.5 bg-surface text-[12.5px] font-semibold border border-line rounded-lg cursor-pointer outline-none focus:border-accent"
            title={t('monthLbl')}
          >
            {monthOptions.map((m) => (
              <option key={m.value} value={m.value}>{m.label}</option>
            ))}
          </select>

          <div className="flex items-center gap-1.5">
            <Button variant="secondary" size="sm" onClick={() => step(-1)} icon={<ChevronLeft size={14} />}>
              {t('prev')}
            </Button>
            <Button variant="secondary" size="sm" onClick={goToday}>
              {t('today')}
            </Button>
            <Button variant="secondary" size="sm" onClick={() => step(1)}>
              {t('next')}
              <ChevronRight size={14} />
            </Button>
          </div>
          <Button variant="primary" size="sm" icon={<Plus size={14} />} onClick={() => openReservation()}>
            {t('newReservation')}
          </Button>
        </div>
      </div>

      {/* legend */}
      <div className="flex flex-wrap items-center gap-3 bg-surface border border-line rounded-lg shadow-card px-3 py-2.5 text-[11.5px] font-semibold text-ink2">
        {(
          [
            ['long', t('longTerm'), COLORS.long],
            ['short', t('shortTerm'), COLORS.short],
            ['unconfirmed', t('tentative'), COLORS.unconfirmed],
            ['owner', t('ownerStay'), COLORS.owner],
            ['maintenance', t('maintenance'), COLORS.maintenance],
            ['vacant', t('available'), COLORS.vacant],
          ] as const
        ).map(([k, label, color]) => (
          <span key={k} className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-sm inline-block border border-black/5" style={{ background: color }} />
            {label}
          </span>
        ))}
        <span className="ms-auto text-ink3 font-normal">{t('timelineHint')}</span>
      </div>

      {sortedUnits.length === 0 ? (
        <div className="bg-surface border border-line rounded-lg shadow-card">
          <EmptyState text={t('addFirstUnit')} action={<Button variant="primary" size="sm" onClick={() => navigate('/units')}>{t('addYourFirstUnit')}</Button>} />
        </div>
      ) : (
        <div className="bg-surface border border-line rounded-lg shadow-card overflow-auto" dir="ltr" style={{ direction: 'ltr' }}>
          <div style={{ minWidth: 150 + nCols * range.colWidth }} dir="ltr">
            {/* header */}
            <div className="flex sticky top-0 z-20 bg-surface2 border-b border-line2">
              <div className="w-[150px] shrink-0 px-3 py-2 text-[11px] font-bold text-ink2 border-e border-line2 sticky left-0 z-30 bg-surface2">{t('unit')}</div>
              <div className="flex-1 grid" style={{ gridTemplateColumns: `repeat(${nCols}, minmax(${range.colWidth - 4}px, 1fr))` }}>
                {range.cols.map((c) => (
                  <div
                    key={c.key}
                    className={`text-center py-1.5 border-e border-line last:border-e-0 ${c.iso === today ? 'bg-accent-fade' : ''}`}
                    title={c.title}
                  >
                    {c.top && <div className="text-[9.5px] text-ink3 uppercase">{c.top}</div>}
                    <div className={`text-[11.5px] font-bold ${c.iso === today ? 'text-accent' : 'text-ink'}`}>{c.main}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* rows */}
            {sortedUnits.map((u) => {
              const blocks = blocksByUnit.get(u.id) || [];
              const status = u.status === 'maintenance' ? 'maintenance' : u.status === 'owner_stay' ? 'owner' : null;
              return (
                <div key={u.id} className="flex border-b border-line last:border-b-0">
                  <div className="w-[150px] shrink-0 px-3 py-2 border-e border-line2 bg-surface sticky left-0 z-30">
                    <div className="mono text-[12px] font-bold text-accent truncate">{unitCode(u)}</div>
                    <div className="text-[10.5px] text-ink3 truncate">{u.ownerName || u.owner || '—'}</div>
                    {status && (
                      <Badge tone={status === 'maintenance' ? 'red' : 'orange'} className="mt-1">
                        {status === 'maintenance' ? t('underMaint') : t('ownerStay')}
                      </Badge>
                    )}
                  </div>
                  <div className="relative flex-1 h-12">
                    {/* vacant base */}
                    <div className="absolute inset-0 grid gap-0.5 p-0.5" style={{ gridTemplateColumns: `repeat(${nCols}, minmax(${range.colWidth - 4}px, 1fr))` }}>
                      {range.cols.map((c) => (
                        <button
                          key={c.key}
                          type="button"
                          title={`${t('newReservation')} · ${c.title}`}
                          onClick={() => openReservation(u.id, c.iso)}
                          className="rounded-[3px] border border-transparent hover:border-accent/50 transition-colors"
                          style={{ background: COLORS.vacant }}
                        />
                      ))}
                    </div>

                    {/* status band (current unit status, whole range) */}
                    {status && (
                      <div
                        className="absolute top-0.5 bottom-0.5 rounded-md pointer-events-none"
                        style={{
                          left: '0.2%',
                          width: '99.6%',
                          background: status === 'maintenance' ? 'rgba(229,72,77,.18)' : 'rgba(247,107,21,.18)',
                          border: `1px dashed ${status === 'maintenance' ? COLORS.maintenance : COLORS.owner}`,
                        }}
                        title={status === 'maintenance' ? t('underMaint') : t('ownerStay')}
                      />
                    )}

                    {/* blocks */}
                    {blocks.map((b) => {
                      const left = (b.start / nCols) * 100;
                      const width = (b.span / nCols) * 100;
                      const color =
                        b.kind === 'long'
                          ? COLORS.long
                          : b.kind === 'short'
                            ? COLORS.short
                            : b.kind === 'owner'
                              ? COLORS.owner
                              : b.kind === 'unconfirmed'
                                ? COLORS.unconfirmed
                                : COLORS.maintenance;
                      const payTone =
                        b.payStatus === 'paid' ? 'rgba(255,255,255,.92)' : b.payStatus === 'partial' ? 'rgba(255,241,214,.95)' : 'rgba(255,235,235,.95)';
                      return (
                        <button
                          key={b.key}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (b.contractId) navigate(`/contracts?contract=${b.contractId}`);
                            else if (b.reservationId) {
                              const rr = reservations.find((x) => x.id === b.reservationId);
                              if (rr) setForm(rr);
                            }
                          }}
                          className="absolute top-1 bottom-1 rounded-md text-white text-[10px] font-bold px-1.5 overflow-hidden truncate border border-white/40 shadow-sm hover:brightness-110 transition-[filter]"
                          style={{ left: `${left}%`, width: `${Math.max(3, width)}%`, background: color, zIndex: 10 }}
                          title={`${b.label}${b.sub ? ' · ' + b.sub : ''}`}
                        >
                          <span className="block truncate">{b.label}</span>
                          {b.payStatus && (
                            <span
                              className="inline-block mt-0.5 px-1 rounded-[3px] text-[8.5px] font-extrabold leading-tight"
                              style={{ background: payTone, color: '#111' }}
                            >
                              {b.payStatus === 'paid' ? t('payStatusPaid') : b.payStatus === 'partial' ? t('payStatusPartial') : t('payStatusUnpaid')}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {form && (
        <ReservationForm
          editing={form}
          prefill={prefill}
          onClose={() => setForm(null)}
          onSaved={() => {
            if (params.get('reservation')) navigate('/grid', { replace: true });
          }}
        />
      )}
    </div>
  );
}
