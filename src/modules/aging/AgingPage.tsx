import React, { useEffect, useMemo, useState } from 'react';
import { Printer, RefreshCw } from 'lucide-react';
import { useDataStore } from '../../store/data';
import { usePaymentsCache } from '../../store/paymentsCache';
import { useLangStore, t, tb } from '../../lib/i18n';
import { fmtDate, fmtMoney, todayISO } from '../../lib/format';
import { agingBuckets, buildAging, type AgingEntry } from '../../lib/analytics';
import { printAging } from '../../lib/print/reports';
import { AgingTable } from './AgingTable';
import { EmptyState, StatCard } from '../../components/ui/feedback';
import { Button } from '../../components/ui/primitives';

/* ============================================================
   AGING REPORT — unpaid rent by age, as of a chosen date.
   Same entries feed the dashboard Receivables Aging card.
   ============================================================ */

export function AgingPage() {
  const { units, contracts, reservations, clients } = useDataStore();
  const lang = useLangStore((s) => s.lang);
  const ensure = usePaymentsCache((s) => s.ensure);
  const invalidate = usePaymentsCache((s) => s.invalidate);

  const [asOf, setAsOf] = useState(todayISO());
  const [entries, setEntries] = useState<AgingEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('');
  const [bucket, setBucket] = useState('all');

  const load = async () => {
    setLoading(true);
    try {
      const entry = await ensure(asOf);
      setEntries(buildAging(contracts, reservations, entry.payments, units, clients, asOf));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asOf, contracts, reservations, units, clients]);

  const buckets = useMemo(() => agingBuckets(entries), [entries]);

  const labels = {
    titleEn: 'Aging Report',
    titleAr: 'تقرير الأعمار',
    unit: t('unit'),
    tenant: t('tenant'),
    phone: t('phone'),
    dueDate: t('dueDateL'),
    days: t('daysOverdue'),
    lastPayment: t('lastPaymentL'),
    amount: t('amountPending'),
    totalPending: t('totalPending'),
    asOf: t('asOf'),
    current: t('currentB'),
    d30: t('d1to30'),
    d60: t('d31to60'),
    d90: t('d61to90'),
    d120: t('d90plus'),
    future: t('futureB'),
  };

  const doPrint = () =>
    printAging(
      entries,
      buckets,
      asOf,
      labels,
      (d, isFuture) => (isFuture ? t('futureB') : d <= 0 ? t('currentLbl') : d <= 30 ? t('d1to30') : d <= 60 ? t('d31to60') : d <= 90 ? t('d61to90') : t('d90plus')),
    );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[19px] font-extrabold text-ink">{t('agingReport')}</h1>
          <div className="text-[12px] text-ink2 mt-0.5">{t('pendingRentL')} · {t('asOf')} {fmtDate(asOf)}</div>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" icon={<RefreshCw size={14} />} onClick={() => { invalidate(); void load(); }}>
            {t('reset')}
          </Button>
          <Button variant="secondary" size="sm" icon={<Printer size={14} />} onClick={doPrint}>
            {t('print')} / PDF
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-3 bg-surface border border-line rounded-lg shadow-card p-3">
        <label className="text-[12px] font-semibold text-ink2">
          {t('asOf')}
          <input
            type="date"
            value={asOf}
            onChange={(e) => setAsOf(e.target.value || todayISO())}
            className="block mt-1 h-9 px-3 bg-surface2 text-[13px] border border-line rounded-lg outline-none focus:border-accent"
          />
        </label>
        <div className="relative flex-1 min-w-56">
          <input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder={t('searchAging')}
            className="w-full h-9 px-3 bg-surface2 text-[13px] border border-line rounded-lg outline-none focus:border-accent placeholder:text-ink3"
          />
        </div>
        <select
          value={bucket}
          onChange={(e) => setBucket(e.target.value)}
          className="h-9 px-3 bg-surface2 text-[13px] border border-line rounded-lg cursor-pointer outline-none focus:border-accent"
        >
          <option value="all">{t('allBuckets')}</option>
          <option value="current">{t('currentNotDue')}</option>
          <option value="d30">{t('d1to30')}</option>
          <option value="d60">{t('d31to60')}</option>
          <option value="d90">{t('d61to90')}</option>
          <option value="d120">{t('d90plus')}</option>
          <option value="future">{t('futureB')}</option>
        </select>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
        <StatCard tone="green" label={t('currentLbl')} value={fmtMoney(buckets.current)} sub={`${buckets.currentCount} · ${t('notDueYet')}`} />
        <StatCard tone="amber" label={t('d1to30')} value={fmtMoney(buckets.d30)} sub={`${buckets.d30Count} · ${t('overdueN')}`} />
        <StatCard tone="orange" label={t('d31to60')} value={fmtMoney(buckets.d60)} sub={`${buckets.d60Count} · ${t('overdueN')}`} />
        <StatCard tone="red" label={t('d61to90')} value={fmtMoney(buckets.d90)} sub={`${buckets.d90Count} · ${t('overdueN')}`} />
        <StatCard tone="purple" label={t('d90plus')} value={fmtMoney(buckets.d120)} sub={`${buckets.d120Count} · ${t('severelyOverdue')}`} />
        <StatCard tone="gray" label={t('futureB')} value={fmtMoney(buckets.future)} sub={`${buckets.futureCount} · ${t('notDueYet')}`} />
      </div>

      <div className="bg-surface border border-line rounded-lg shadow-card p-4">
        <div className="flex items-center justify-between gap-3 mb-3">
          <div className="font-bold text-[13.5px]">
            {t('totalDueL')}: <span className="num text-accent">{fmtMoney(buckets.total)}</span>
            <span className="text-ink3 font-semibold text-[12px] ms-3">+ {t('totalFutureL')}: <span className="num">{fmtMoney(buckets.future)}</span></span>
          </div>
          <div className="text-[11.5px] text-ink3">{tb('pendingRentL')}</div>
        </div>
        {entries.length === 0 && !loading ? (
          <EmptyState text={t('noPending') + ' ' + t('everythingSettled')} />
        ) : (
          <AgingTable entries={entries} loading={loading} filter={filter} bucket={bucket} />
        )}
      </div>
    </div>
  );
}
