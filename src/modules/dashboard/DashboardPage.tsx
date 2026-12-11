import React, { useEffect, useMemo, useState } from 'react';
import { RefreshCw, Wallet, TrendingUp, Landmark, AlertCircle, Banknote } from 'lucide-react';
import { useDataStore } from '../../store/data';
import { usePaymentsCache } from '../../store/paymentsCache';
import { useSettingsStore } from '../../store/settings';
import { useLangStore, t } from '../../lib/i18n';
import { fmtMoney, todayISO } from '../../lib/format';
import { unitCode } from '../../lib/codes';
import {
  agingBuckets,
  buildAging,
  cashTrend,
  collectionsByUnit,
  expensesByCategory,
  figures,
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
  const { units, contracts, reservations, expenseCategories } = useDataStore();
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

  const trend = useMemo(() => cashTrend(contracts, reservations, payments, to, 6), [contracts, reservations, payments, to]);
  const byUnit = useMemo(() => collectionsByUnit(payments, units, period), [payments, units, period]);
  const cats = useMemo(
    () => expensesByCategory(payments, period, (p) => expenseCategoryName(p, expenseCategories, lang)),
    [payments, period, expenseCategories, lang],
  );
  const perf = useMemo(() => unitPerformance(contracts, reservations, payments, units, period), [contracts, reservations, payments, units, period]);
  const aging = useMemo(() => buildAging(contracts, reservations, payments, units, [], to), [contracts, reservations, payments, units, to]);
  const buckets = useMemo(() => agingBuckets(aging), [aging]);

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
        <StatCard tone="green" label={t('collectedRent')} value={fmtMoney(F.collectedRent)} sub={`${settings.currency || 'EGP'} · ${t('rent')}`} icon={<Banknote size={14} />} />
        <StatCard
          tone={F.netProfit >= 0 ? 'teal' : 'red'}
          label={t('netProfitKpi')}
          value={fmtMoney(F.netProfit)}
          valueClass={F.netProfit >= 0 ? 'text-green' : 'text-red'}
          sub={t('netProfitCalc')}
          icon={<TrendingUp size={14} />}
        />
        <StatCard tone="blue" label={t('cashBalance')} value={fmtMoney(F.cashBalance)} sub={t('cashBalanceNote')} icon={<Landmark size={14} />} />
        <StatCard tone="red" label={t('outstandingDue')} value={fmtMoney(F.outstanding)} sub={t('pendingRentT')} icon={<AlertCircle size={14} />} />
      </div>

      {/* Row 2 — secondary KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
        <MiniKpi label={t('revenueAccrued')} value={fmtMoney(F.accrued)} tone="indigo" />
        <MiniKpi label={t('expensesKpi')} value={fmtMoney(F.expenses)} tone="red" />
        <MiniKpi label={t('netProfitKpi')} value={fmtMoney(F.netProfit)} tone={F.netProfit >= 0 ? 'green' : 'red'} />
        <MiniKpi label={t('collectedCash')} value={fmtMoney(F.collectedCash)} tone="green" />
        <MiniKpi label={t('outstandingDue')} value={fmtMoney(F.outstanding)} tone="orange" />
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
                    <Td right mono>{fmtMoney(r.accrued)}</Td>
                    <Td right mono className="!text-green">{fmtMoney(r.collected)}</Td>
                    <Td right mono className="!text-red">{fmtMoney(r.expenses)}</Td>
                    <Td right mono className={r.profit >= 0 ? '!text-green' : '!text-red'}>{fmtMoney(r.profit)}</Td>
                    <Td right mono>{r.margin.toFixed(1)}%</Td>
                    <Td right mono className={r.outstanding > 0 ? '!text-red' : '!text-green'}>{fmtMoney(r.outstanding)}</Td>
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
                  <HBar key={c.name} label={c.name} value={c.amount} max={maxCat} color="var(--red)" money />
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

function MiniKpi({ label, value, tone }: { label: string; value: string; tone: string }) {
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
        <div className="num mt-0.5 text-[17px] font-extrabold text-ink truncate">{value}</div>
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

  let grid = '';
  for (let g = 0; g <= 4; g++) {
    const y = padT + ih - (ih * g) / 4;
    const val = (maxV * g) / 4;
    grid += `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="#EDF0F6" stroke-width="1"/>`;
    grid += `<text x="${padL - 6}" y="${y + 3}" font-size="9" fill="#94A1B6" text-anchor="end">${val >= 1000 ? (val / 1000).toFixed(val >= 10000 ? 0 : 1) + 'k' : val.toFixed(0)}</text>`;
  }

  let bars = '';
  data.forEach((d, mi) => {
    series.forEach((s, si) => {
      const v = d[s.key];
      if (v <= 0) return;
      const h = Math.max(2, Math.round((v / maxV) * ih));
      const x = padL + mi * groupW + 5 + si * (barW + 2);
      const y = padT + ih - h;
      bars += `<rect x="${x.toFixed(1)}" y="${y}" width="${barW.toFixed(1)}" height="${h}" rx="2.5" fill="${s.color}"><title>${d.label} · ${s.key}: ${v.toFixed(2)}</title></rect>`;
    });
  });

  let labels = '';
  data.forEach((d, mi) => {
    const cx = padL + mi * groupW + groupW / 2;
    labels += `<text x="${cx.toFixed(1)}" y="${H - 8}" font-size="9.5" fill="#5B6B84" text-anchor="middle">${d.label}</text>`;
  });

  return (
    <div dir="ltr" className="w-full">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="Cash trend">
        <g dangerouslySetInnerHTML={{ __html: grid + bars + labels }} />
      </svg>
    </div>
  );
}

function HBar({ label, value, max, color, money }: { label: string; value: number; max: number; color: string; money?: boolean }) {
  const pct = Math.max(3, (value * 100) / max);
  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-1">
        <span className="mono text-[12px] font-bold text-ink truncate" dir="ltr">
          {label}
        </span>
        <span className="num text-[11.5px] font-semibold text-ink2 shrink-0">{money ? fmtMoney(value) : value}</span>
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
