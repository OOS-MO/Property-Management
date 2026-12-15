import React, { useEffect, useMemo, useState } from 'react';
import { RefreshCw, Wallet, TrendingUp, Landmark, AlertCircle, Banknote } from 'lucide-react';
import { useDataStore } from '../../store/data';
import { usePaymentsCache } from '../../store/paymentsCache';
import { useSettingsStore } from '../../store/settings';
import { useLangStore, t } from '../../lib/i18n';
import { fmtWhole as fmtMoney, signClass, todayISO } from '../../lib/format';
import { monthKey } from '../../lib/format';
import { unitCode } from '../../lib/codes';
import {
  agingBuckets,
  officeReceivable,
  buildAging,
  cashTrend,
  collectionsByUnit,
  expensesByCategory,
  figures,
  officeFigures,
  presetRange,
  unitPerformance,
  type RangePreset,
} from '../../lib/analytics';
import { expenseCategoryName } from '../../services/payments';
import { EmptyState, StatCard } from '../../components/ui/feedback';
import { Button } from '../../components/ui/primitives';
import { Table, Td, Th } from '../../components/ui/DataTable';
import type { Payment } from '../../types/models';

/* ============================================================
   DASHBOARD — Light ERP. One cached payment query per end date;
   period filtering happens in memory, so switching tabs or
   presets never re-reads Firestore.
   ============================================================ */

const PRESETS: { key: RangePreset; labelKey: string }[] = [
  { key: 'month', labelKey: 'thisMonth' },
  { key: '90', labelKey: 'last3Months' },
  { key: 'year', labelKey: 'thisYear' },
  { key: 'all', labelKey: 'allTime' },
];

export function DashboardPage() {
  const { units, contracts, reservations, expenseCategories, agreements } = useDataStore();
  const settings = useSettingsStore((s) => s.settings);
  const lang = useLangStore((s) => s.lang);
  const ensure = usePaymentsCache((s) => s.ensure);
  const invalidate = usePaymentsCache((s) => s.invalidate);

  const today = todayISO();
  const [preset, setPreset] = useState<RangePreset>('month');
  const [from, setFrom] = useState(presetRange('month', today).from);
  const [to, setTo] = useState(today);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    ensure(to)
      .then((entry) => {
        if (alive) setPayments(entry.payments);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [ensure, to]);

  const applyPreset = (k: RangePreset) => {
    const r = presetRange(k, today);
    setPreset(k);
    setFrom(r.from);
    setTo(r.to);
  };

  const period = useMemo(() => ({ from, to }), [from, to]);
  const F = useMemo(
    () => figures(contracts, reservations, payments, units, period),
    [contracts, reservations, payments, units, period],
  );

  // same definition as Reports → Office Net Profit (commissions + office fees − office expenses)
  const OF = useMemo(() => officeFigures(contracts, payments, units, period, agreements), [contracts, payments, units, period, agreements]);

  const officeNet = OF.officeNetProfit;
  const trend = useMemo(() => cashTrend(contracts, reservations, payments, to, 6, units), [contracts, reservations, payments, to, units]);
  const byUnit = useMemo(() => collectionsByUnit(payments, units, period, 8, contracts), [payments, units, period, contracts]);
  const cats = useMemo(
    () => expensesByCategory(payments, period, (p) => expenseCategoryName(p, expenseCategories, lang)),
    [payments, period, expenseCategories, lang],
  );
  const perf = useMemo(() => unitPerformance(contracts, reservations, payments, units, period), [contracts, reservations, payments, units, period]);
  const aging = useMemo(() => buildAging(contracts, reservations, payments, units, [], to), [contracts, reservations, payments, units, to]);
  const buckets = useMemo(() => agingBuckets(aging), [aging]);
  const officeDue = useMemo(() => officeReceivable(aging, units, contracts, agreements), [aging, units, contracts, agreements]);

  // monthly reservations (by check-in month) + occupancy rate over the same 6 months
  const resTrend = useMemo(() => {
    const out: { key: string; label: string; count: number; nights: number; occupancy: number }[] = [];
    const activeUnits = Math.max(1, units.length);
    for (let i = 5; i >= 0; i--) {
      const d = new Date(to + 'T00:00:00');
      d.setDate(1);
      d.setMonth(d.getMonth() - i);
      const y = d.getFullYear();
      const m = d.getMonth();
      const key = `${y}-${String(m + 1).padStart(2, '0')}`;
      const dim = new Date(y, m + 1, 0).getDate();
      const mStart = new Date(y, m, 1).getTime();
      const mEnd = new Date(y, m + 1, 1).getTime();
      let count = 0;
      let nights = 0;
      reservations.forEach((r) => {
        if (r.status === 'cancelled') return;
        if (monthKey(r.checkIn) === key) count += 1;
        const a = new Date(r.checkIn + 'T00:00:00').getTime();
        const b = new Date(r.checkOut + 'T00:00:00').getTime();
        if (isNaN(a) || isNaN(b)) return;
        const ov = Math.min(b, mEnd) - Math.max(a, mStart);
        if (ov > 0) nights += Math.round(ov / 86400000);
      });
      out.push({
        key,
        label: new Date(key + '-01T00:00:00').toLocaleDateString('en-GB', { month: 'short', year: '2-digit' }),
        count,
        nights,
        occupancy: Math.min(100, (nights * 100) / (activeUnits * dim)),
      });
    }
    return out;
  }, [reservations, units, to]);

  const maxUnit = Math.max(1, ...byUnit.map((x) => x[1]));
  const maxCat = Math.max(1, ...cats.map((x) => x.amount));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[19px] font-extrabold text-ink">{t('nav_dashboard')}</h1>
          <div className="text-[12px] text-ink2 mt-0.5">
            {`${t('period')}: ${from || t('allTime')} → ${to}`}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-full border border-line2 overflow-hidden text-[11.5px] font-bold">
            {PRESETS.map((p) => (
              <button
                key={p.key}
                onClick={() => applyPreset(p.key)}
                className={`px-3 h-8 ${preset === p.key ? 'bg-accent text-white' : 'bg-surface text-ink2 hover:text-ink'}`}
              >
                {t(p.labelKey)}
              </button>
            ))}
          </div>
          <label className="text-[11.5px] font-semibold text-ink2">
            {t('from')}
            <input
              type="date"
              value={from}
              onChange={(e) => {
                setPreset('all');
                setFrom(e.target.value);
              }}
              className="block mt-0.5 h-8 px-2 bg-surface2 text-[12px] border border-line rounded-lg outline-none focus:border-accent"
            />
          </label>
          <label className="text-[11.5px] font-semibold text-ink2">
            {t('to')}
            <input
              type="date"
              value={to}
              onChange={(e) => {
                setPreset('all');
                setTo(e.target.value || today);
              }}
              className="block mt-0.5 h-8 px-2 bg-surface2 text-[12px] border border-line rounded-lg outline-none focus:border-accent"
            />
          </label>
          <Button
            variant="secondary"
            size="sm"
            icon={<RefreshCw size={13} />}
            onClick={async () => {
              invalidate();
              const entry = await ensure(to);
              setPayments(entry.payments);
            }}
          >
            {t('reset')}
          </Button>
        </div>
      </div>

      {/* Row 1 — primary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <StatCard tone="green" label={t('officeRevenueL')} value={fmtMoney(OF.officeRevenue)} valueClass={signClass(OF.officeRevenue)} sub={t('officeAccountL')} icon={<Banknote size={14} />} />
        <StatCard
          tone={officeNet >= 0 ? 'teal' : 'red'}
          label={t('netProfitKpi')}
          value={fmtMoney(officeNet)}
          valueClass={officeNet >= 0 ? 'text-green' : 'text-red'}
          sub={t('netProfitCalc')}
          icon={<TrendingUp size={14} />}
        />
        <StatCard tone="red" label={t('officeExpensesL')} value={fmtMoney(-OF.officeExpenses)} valueClass={signClass(-OF.officeExpenses)} sub={t('excludedPayersNote')} icon={<Landmark size={14} />} />
        <StatCard tone="orange" label={t('officeReceivableL')} value={fmtMoney(officeDue)} valueClass={signClass(officeDue)} sub={t('officeReceivableNote')} icon={<AlertCircle size={14} />} />
      </div>

      {/* Row 2 — secondary KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
        <MiniKpi label={t('commissionOnRentL')} value={fmtMoney(OF.commissionOnRent + OF.commissionReceipts)} num={OF.commissionOnRent + OF.commissionReceipts} tone="indigo" />
        <MiniKpi label={t('feeIncomeL')} value={fmtMoney(OF.feeIncome)} num={OF.feeIncome} tone="green" />
        <MiniKpi label={t('memo') + ': ' + t('passThroughRentL')} value={fmtMoney(OF.passThroughRent)} num={OF.passThroughRent} tone="blue" />
        <MiniKpi label={t('memo') + ': ' + t('depositsHeld')} value={fmtMoney(OF.depositsHeld)} num={OF.depositsHeld} tone="orange" />
        <MiniKpi label={t('memo') + ': ' + t('cashBalance')} value={fmtMoney(F.cashBalance)} num={F.cashBalance} tone="indigo" />
        <MiniKpi label={t('activeContracts')} value={String(F.activeContracts)} tone="blue" />
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2 bg-surface border border-line rounded-lg shadow-card p-4">
          <div className="flex items-center justify-between gap-2 mb-2">
            <div className="font-bold text-[13.5px]">{t('consolidatedCashTrend')}</div>
            <Legend />
          </div>
          {trend.every((x) => x.accrued === 0 && x.collected === 0 && x.expenses === 0) ? (
            <EmptyState text={t('noData')} />
          ) : (
            <TrendChart data={trend} />
          )}
        </div>

        <div className="bg-surface border border-line rounded-lg shadow-card p-4">
          <div className="font-bold text-[13.5px] mb-2">{lang === 'ar' ? 'الحجوزات الشهرية / نسبة الإشغال' : 'Monthly Reservations / Occupancy rate'}</div>
          <ReservationsChart data={resTrend} lang={lang} />
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="bg-surface border border-line rounded-lg shadow-card p-4">
          <div className="font-bold text-[13.5px] mb-3">{t('collectionsByUnit')}</div>
          {byUnit.length === 0 ? (
            <EmptyState text={t('noData')} />
          ) : (
            <div className="flex flex-col gap-2.5">
              {byUnit.map(([code, v]) => (
                <HBar key={code} label={code} value={v} max={maxUnit} color="var(--accent)" money />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Table + right column */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2 bg-surface border border-line rounded-lg shadow-card p-4">
          <div className="font-bold text-[13.5px] mb-3">{t('unitPerformance')}</div>
          {perf.length === 0 ? (
            <EmptyState text={t('noUnitsYet')} />
          ) : (
            <Table minWidth="860px">
              <thead>
                <tr>
                  <Th>{t('unit')}</Th>
                  <Th right>{t('revenue')}</Th>
                  <Th right>{t('collected2')}</Th>
                  <Th right>{t('expensesKpi')}</Th>
                  <Th right>{t('profit')}</Th>
                  <Th right>{t('margin')}</Th>
                  <Th right>{t('outstanding')}</Th>
                  <Th center>{t('contractsC')}</Th>
                </tr>
              </thead>
              <tbody>
                {perf.map((r) => (
                  <tr key={r.unit.id}>
                    <Td>
                      <span className="mono text-[12.5px] font-bold text-accent">{r.code}</span>
                    </Td>
                    <Td right mono className={`!${signClass(r.accrued) || 'text-ink'}`}>{fmtMoney(r.accrued)}</Td>
                    <Td right mono className={`!${signClass(r.collected) || 'text-ink'}`}>{fmtMoney(r.collected)}</Td>
                    <Td right mono className={`!${signClass(-r.expenses) || 'text-ink'}`}>{fmtMoney(-r.expenses)}</Td>
                    <Td right mono className={r.profit >= 0 ? '!text-green' : '!text-red'}>{fmtMoney(r.profit)}</Td>
                    <Td right mono>{r.margin.toFixed(1)}%</Td>
                    <Td right mono className={`!${signClass(-r.outstanding) || 'text-green'}`}>{fmtMoney(-r.outstanding)}</Td>
                    <Td center>{r.contracts}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </div>

        <div className="flex flex-col gap-4">
          <div className="bg-surface border border-line rounded-lg shadow-card p-4">
            <div className="font-bold text-[13.5px] mb-3">{t('topExpenseCategories')}</div>
            {cats.length === 0 ? (
              <EmptyState text={t('noData')} />
            ) : (
              <div className="flex flex-col gap-2.5">
                {cats.slice(0, 6).map((c) => (
                  <HBar key={c.name} label={c.name} value={c.amount} max={maxCat} color="var(--red)" money negative />
                ))}
              </div>
            )}
          </div>

          <div className="bg-surface border border-line rounded-lg shadow-card p-4">
            <div className="font-bold text-[13.5px] mb-3">{t('receivablesAging')}</div>
            <AgingBar buckets={buckets} />
            <div className="grid grid-cols-1 gap-1.5 mt-3">
              {(
                [
                  ['current', t('currentB'), 'var(--green)'],
                  ['d30', t('d1to30'), 'var(--amber)'],
                  ['d60', t('d31to60'), 'var(--orange)'],
                  ['d90', t('d61to90'), 'var(--red)'],
                  ['d120', t('d90plus'), 'var(--purple)'],
                ] as const
              ).map(([k, label, color]) => (
                <div key={k} className="flex items-center justify-between text-[12px]">
                  <span className="flex items-center gap-2 text-ink2">
                    <span className="w-2.5 h-2.5 rounded-sm inline-block" style={{ background: color }} />
                    {label}
                  </span>
                  <span className="num font-bold">{fmtMoney(buckets[k])}</span>
                </div>
              ))}
              <div className="flex items-center justify-between text-[12px] pt-1.5 border-t border-line">
                <span className="font-bold text-ink">{t('totalPending')}</span>
                <span className="num font-extrabold text-accent">{fmtMoney(buckets.total)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {loading && (
        <div className="text-[11.5px] text-ink3 text-end" dir="ltr">
          {t('loading')}
        </div>
      )}
    </div>
  );
}

function MiniKpi({ label, value, tone, num }: { label: string; value: string; tone: string; num?: number }) {
  const colors: Record<string, string> = {
    green: 'bg-green',
    red: 'bg-red',
    blue: 'bg-blue',
    amber: 'bg-amber',
    teal: 'bg-teal',
    indigo: 'bg-accent',
    orange: 'bg-orange',
  };
  return (
    <div className="bg-surface border border-line rounded-lg shadow-card p-3 relative overflow-hidden">
      <div className={`absolute top-0 bottom-0 ${typeof document !== 'undefined' && document.documentElement.dir === 'rtl' ? 'right-0' : 'left-0'} w-1 ${colors[tone] || 'bg-ink3'}`} />
      <div className="ps-2.5">
        <div className="text-[11px] font-semibold text-ink2 truncate">{label}</div>
        <div className={`num mt-0.5 text-[17px] font-extrabold truncate ${num === undefined ? 'text-ink' : signClass(num) || 'text-ink'}`}>{value}</div>
      </div>
    </div>
  );
}

function Legend() {
  const items = [
    { label: t('invoiced'), color: '#7C86E8' },
    { label: t('collected'), color: '#16A34A' },
    { label: t('expensesChart'), color: '#E5484D' },
  ];
  return (
    <div className="flex items-center gap-3 text-[11px] text-ink2" dir="ltr">
      {items.map((i) => (
        <span key={i.label} className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-sm inline-block" style={{ background: i.color }} />
          {i.label}
        </span>
      ))}
    </div>
  );
}

function TrendChart({ data }: { data: { label: string; accrued: number; collected: number; expenses: number }[] }) {
  const W = 760;
  const H = 260;
  const padT = 16;
  const padB = 30;
  const padL = 44;
  const padR = 10;
  const iw = W - padL - padR;
  const ih = H - padT - padB;
  const maxV = Math.max(1, ...data.flatMap((d) => [d.accrued, d.collected, d.expenses]));
  const groupW = iw / Math.max(1, data.length);
  const barW = Math.max(6, Math.min(18, (groupW - 10) / 3));
  const series = [
    { key: 'accrued', color: '#7C86E8' },
    { key: 'collected', color: '#16A34A' },
    { key: 'expenses', color: '#E5484D' },
  ] as const;

  const [hover, setHover] = useState<number | null>(null);
  const names: Record<string, string> = { accrued: t('invoiced'), collected: t('collected'), expenses: t('expensesChart') };
  const gridLines = [0, 1, 2, 3, 4].map((g) => ({ y: padT + ih - (ih * g) / 4, val: (maxV * g) / 4 }));
  const net = hover === null ? 0 : data[hover].collected - data[hover].expenses;

  return (
    <div dir="ltr" className="w-full relative" onMouseLeave={() => setHover(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="Income vs Expenses">
        {gridLines.map((g, i) => (
          <g key={i}>
            <line x1={padL} y1={g.y} x2={W - padR} y2={g.y} stroke="#EDF0F6" strokeWidth="1" />
            <text x={padL - 6} y={g.y + 3} fontSize="9" fill="#94A1B6" textAnchor="end">
              {g.val >= 1000 ? (g.val / 1000).toFixed(g.val >= 10000 ? 0 : 1) + 'k' : g.val.toFixed(0)}
            </text>
          </g>
        ))}
        {data.map((d, mi) => (
          <g key={d.label}>
            {hover === mi && <rect x={padL + mi * groupW + 1} y={padT} width={groupW - 2} height={ih} fill="#7C86E8" opacity="0.08" rx="4" />}
            {series.map((s, si) => {
              const v = d[s.key];
              if (v <= 0) return null;
              const h = Math.max(2, Math.round((v / maxV) * ih));
              return (
                <rect
                  key={s.key}
                  x={padL + mi * groupW + 5 + si * (barW + 2)}
                  y={padT + ih - h}
                  width={barW}
                  height={h}
                  rx="2.5"
                  fill={s.color}
                  opacity={hover === null || hover === mi ? 1 : 0.55}
                />
              );
            })}
            <text x={padL + mi * groupW + groupW / 2} y={H - 8} fontSize="9.5" fill="#5B6B84" textAnchor="middle">{d.label}</text>
            {/* full-height hover target: hovering anywhere over the month shows its details */}
            <rect
              x={padL + mi * groupW}
              y={padT}
              width={groupW}
              height={ih + padB}
              fill="transparent"
              style={{ cursor: 'pointer' }}
              onMouseEnter={() => setHover(mi)}
              onMouseMove={() => setHover(mi)}
              onTouchStart={() => setHover(mi)}
            />
          </g>
        ))}
      </svg>
      {hover !== null && (
        <div
          className="absolute z-10 pointer-events-none bg-surface border border-line rounded-lg shadow-card px-3 py-2 text-[11.5px] min-w-[150px]"
          style={{ top: 8, left: `${Math.min(78, Math.max(0, ((padL + hover * groupW + groupW / 2) / W) * 100 + 2))}%` }}
        >
          <div className="font-bold text-ink mb-1">{data[hover].label}</div>
          {series.map((s) => (
            <div key={s.key} className="flex items-center justify-between gap-4">
              <span className="inline-flex items-center gap-1.5 text-ink2">
                <span className="w-2 h-2 rounded-sm inline-block" style={{ background: s.color }} />
                {names[s.key]}
              </span>
              <span className={`num font-bold ${s.key === 'expenses' ? signClass(-data[hover!][s.key]) : signClass(data[hover!][s.key])}`}>
                {fmtMoney(s.key === 'expenses' ? -data[hover!][s.key] : data[hover!][s.key])}
              </span>
            </div>
          ))}
          <div className="flex items-center justify-between gap-4 border-t border-line mt-1 pt-1">
            <span className="text-ink2">{t('netProfitKpi')}</span>
            <span className={`num font-bold ${signClass(net)}`}>{fmtMoney(net)}</span>
          </div>
        </div>
      )}
    </div>
  );
}

function ReservationsChart({ data, lang }: { data: { key: string; label: string; count: number; nights: number; occupancy: number }[]; lang: string }) {
  const W = 360;
  const H = 230;
  const padT = 14;
  const padB = 28;
  const padL = 28;
  const padR = 30;
  const iw = W - padL - padR;
  const ih = H - padT - padB;
  const maxC = Math.max(1, ...data.map((d) => d.count));
  const groupW = iw / Math.max(1, data.length);
  const barW = Math.max(10, Math.min(26, groupW - 14));
  const [hover, setHover] = useState<number | null>(null);
  const ar = lang === 'ar';
  const points = data.map((d, i) => `${(padL + i * groupW + groupW / 2).toFixed(1)},${(padT + ih - (d.occupancy / 100) * ih).toFixed(1)}`).join(' ');

  return (
    <div dir="ltr" className="w-full relative" onMouseLeave={() => setHover(null)}>
      <div className="flex items-center gap-3 text-[11px] text-ink2 mb-1">
        <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-sm inline-block" style={{ background: '#7C86E8' }} />{ar ? 'الحجوزات' : 'Reservations'}</span>
        <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full inline-block" style={{ background: '#F59E0B' }} />{ar ? 'الإشغال %' : 'Occupancy %'}</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="Monthly reservations">
        {[0, 1, 2, 3, 4].map((g) => {
          const y = padT + ih - (ih * g) / 4;
          return (
            <g key={g}>
              <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="#EDF0F6" strokeWidth="1" />
              <text x={padL - 5} y={y + 3} fontSize="9" fill="#94A1B6" textAnchor="end">{Math.round((maxC * g) / 4)}</text>
              <text x={W - padR + 5} y={y + 3} fontSize="9" fill="#F59E0B" textAnchor="start">{g * 25}%</text>
            </g>
          );
        })}
        {data.map((d, i) => {
          const h = d.count > 0 ? Math.max(2, Math.round((d.count / maxC) * ih)) : 0;
          return (
            <g key={d.key}>
              {hover === i && <rect x={padL + i * groupW + 1} y={padT} width={groupW - 2} height={ih} fill="#7C86E8" opacity="0.08" rx="4" />}
              <rect x={padL + i * groupW + (groupW - barW) / 2} y={padT + ih - h} width={barW} height={h} rx="2.5" fill="#7C86E8" opacity={hover === null || hover === i ? 1 : 0.55} />
              <text x={padL + i * groupW + groupW / 2} y={H - 8} fontSize="9" fill="#5B6B84" textAnchor="middle">{d.label}</text>
            </g>
          );
        })}
        <polyline points={points} fill="none" stroke="#F59E0B" strokeWidth="2" />
        {data.map((d, i) => (
          <circle key={d.key} cx={padL + i * groupW + groupW / 2} cy={padT + ih - (d.occupancy / 100) * ih} r={hover === i ? 4.5 : 3} fill="#F59E0B" />
        ))}
        {data.map((d, i) => (
          <rect
            key={'h' + d.key}
            x={padL + i * groupW}
            y={padT}
            width={groupW}
            height={ih + padB}
            fill="transparent"
            style={{ cursor: 'pointer' }}
            onMouseEnter={() => setHover(i)}
            onMouseMove={() => setHover(i)}
            onTouchStart={() => setHover(i)}
          />
        ))}
      </svg>
      {hover !== null && (
        <div
          className="absolute z-10 pointer-events-none bg-surface border border-line rounded-lg shadow-card px-3 py-2 text-[11.5px] min-w-[140px]"
          style={{ top: 28, left: `${Math.min(55, Math.max(0, ((padL + hover * groupW + groupW / 2) / W) * 100 + 2))}%` }}
        >
          <div className="font-bold text-ink mb-1">{data[hover].label}</div>
          <div className="flex justify-between gap-4"><span className="text-ink2">{ar ? 'الحجوزات' : 'Reservations'}</span><span className="num font-bold">{data[hover].count}</span></div>
          <div className="flex justify-between gap-4"><span className="text-ink2">{ar ? 'الليالي' : 'Nights'}</span><span className="num font-bold">{data[hover].nights}</span></div>
          <div className="flex justify-between gap-4"><span className="text-ink2">{ar ? 'الإشغال' : 'Occupancy'}</span><span className="num font-bold">{data[hover].occupancy.toFixed(0)}%</span></div>
        </div>
      )}
    </div>
  );
}

function HBar({ label, value, max, color, money, negative }: { label: string; value: number; max: number; color: string; money?: boolean; negative?: boolean }) {
  const pct = Math.max(3, (value * 100) / max);
  const shown = negative ? -value : value;
  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-1">
        <span className="mono text-[12px] font-bold text-ink truncate" dir="ltr">
          {label}
        </span>
        <span className={`num text-[11.5px] font-semibold shrink-0 ${money ? signClass(shown) || 'text-ink2' : 'text-ink2'}`} title={money ? fmtMoney(shown) : undefined}>{money ? fmtMoney(shown) : value}</span>
      </div>
      <div className="h-2 bg-surface2 border border-line rounded-full overflow-hidden">
        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  );
}

function compact(n: number): string {
  return new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(n);
}

function AgingBar({ buckets }: { buckets: ReturnType<typeof agingBuckets> }) {
  const total = buckets.total;
  const segs = [
    { k: 'current', color: 'var(--green)' },
    { k: 'd30', color: 'var(--amber)' },
    { k: 'd60', color: 'var(--orange)' },
    { k: 'd90', color: 'var(--red)' },
    { k: 'd120', color: 'var(--purple)' },
  ] as const;
  if (total <= 0) {
    return <div className="text-[12px] text-ink2 bg-surface2 border border-line rounded-lg px-3 py-2 text-center">{t('noPending')}</div>;
  }
  return (
    <div>
      <div className="aging-bar">
        {segs.map((s) =>
          buckets[s.k] > 0 ? (
            <div
              key={s.k}
              className="aging-seg"
              style={{ width: `${(buckets[s.k] * 100) / total}%`, background: s.color }}
              title={`${fmtMoney(buckets[s.k])}`}
            >
              {(buckets[s.k] * 100) / total >= 14 ? compact(buckets[s.k]) : ''}
            </div>
          ) : null,
        )}
      </div>
      {buckets.future > 0 && (
        <div className="text-[11px] text-ink3 mt-1.5">
          + {t('totalFutureL')}: <span className="num font-bold">{fmtMoney(buckets.future)}</span>
        </div>
      )}
    </div>
  );
}
