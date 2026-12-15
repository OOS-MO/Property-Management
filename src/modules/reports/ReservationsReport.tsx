import React, { useMemo, useState } from 'react';
import { CalendarRange, Download, Printer } from 'lucide-react';
import { useDataStore } from '../../store/data';
import { useLangStore, t } from '../../lib/i18n';
import { toast } from '../../store/toast';
import { fmtDate, fmtWhole as fmtMoney } from '../../lib/format';
import { unitCode } from '../../lib/codes';
import { occupancyRows, type OccupancyRow } from '../../lib/stays';
import { printReservations } from '../../lib/print/reports';
import { Badge, EmptyState, StatCard } from '../../components/ui/feedback';
import { Button } from '../../components/ui/primitives';
import { Table, TableWrap, Td, Th } from '../../components/ui/DataTable';
import type { Payment } from '../../types/models';

/* ============================================================
   RESERVATIONS REPORT — who occupied / reserved each unit and
   when. Rows come from the shared occupancy builder so the grid,
   the owner statement and the portal all agree.

   Filters: date range (overlapping or within), unit, stay status
   and payment status (Paid / Partial Pay / Unpaid).
   Deposits are never revenue — paid amounts exclude them.
   ============================================================ */

export function ReservationsReport({ payments, from, to }: { payments: Payment[]; from: string; to: string }) {
  const { units, reservations, contracts, clients } = useDataStore();
  const lang = useLangStore((s) => s.lang);

  const [unitFilter, setUnitFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [payFilter, setPayFilter] = useState('all');
  const [rangeMode, setRangeMode] = useState<'overlap' | 'within'>('overlap');

  const rows = useMemo(() => occupancyRows(units, reservations, contracts, clients, payments), [units, reservations, contracts, clients, payments]);

  const filtered = useMemo(() => {
    const f = from || '0000-01-01';
    const tTo = to || '9999-12-31';
    return rows.filter((r) => {
      // date range: overlapping the period (default) or fully inside it
      if (rangeMode === 'within') {
        if (r.checkIn && r.checkIn < f) return false;
        if (r.checkOut && r.checkOut > tTo) return false;
      } else if (r.checkIn || r.checkOut) {
        if (r.checkOut && r.checkOut < f) return false;
        if (r.checkIn && r.checkIn > tTo) return false;
      }
      if (unitFilter && r.unitId !== unitFilter) return false;
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (payFilter !== 'all' && r.paymentStatus !== payFilter) return false;
      return true;
    });
  }, [rows, from, to, rangeMode, unitFilter, statusFilter, payFilter]);

  const totals = useMemo(
    () => ({
      booked: filtered.reduce((a, r) => a + r.amount, 0),
      collected: filtered.reduce((a, r) => a + r.paid, 0),
      balance: filtered.reduce((a, r) => a + r.balance, 0),
      paid: filtered.filter((r) => r.paymentStatus === 'paid').length,
      partial: filtered.filter((r) => r.paymentStatus === 'partial').length,
      unpaid: filtered.filter((r) => r.paymentStatus === 'unpaid').length,
    }),
    [filtered],
  );

  const typeLabel = (r: OccupancyRow) =>
    r.typeLabel === 'reservation' ? t('resTypeReservation') : r.typeLabel === 'contract' ? t('resTypeContract') : t('resTypeOwner');

  const statusLabel = (s: string) => {
    if (s === 'tentative') return t('tentative');
    if (s === 'checked-in') return t('checkedInL');
    if (s === 'completed') return t('completed');
    if (s === 'cancelled') return t('cancelledLbl');
    return t('confirmed');
  };

  const periodLabel = `${t('period')}: ${from ? fmtDate(from) : t('beginning')} → ${fmtDate(to)} · ${rangeMode === 'overlap' ? t('overlappingL') : t('withinRangeL')}`;

  /** Excel (.xlsx) export — summary sheet + full occupancy ledger */
  const exportExcel = async () => {
    try {
      const XLSX = await import('xlsx');
      const summary = [
        { Metric: t('reservationsReport'), Value: filtered.length },
        { Metric: t('bookedTotalL'), Value: totals.booked },
        { Metric: t('collectedL'), Value: totals.collected },
        { Metric: t('remainingBalL'), Value: totals.balance },
        { Metric: t('payStatusPaid'), Value: totals.paid },
        { Metric: t('payStatusPartial'), Value: totals.partial },
        { Metric: t('payStatusUnpaid'), Value: totals.unpaid },
        { Metric: t('period'), Value: periodLabel },
      ];
      const ledger = filtered.map((r) => ({
        [t('unit')]: r.unitCode,
        [t('address')]: r.unitAddress,
        [t('occupant')]: r.occupant,
        [t('phone')]: r.contact,
        [t('checkIn')]: r.checkIn,
        [t('checkOut')]: r.checkOut,
        [t('nightsDays')]: r.nights,
        [t('typeSource')]: `${typeLabel(r)} (${r.source})`,
        [t('status')]: statusLabel(r.status),
        [t('amount')]: r.amount,
        [t('totalPaidLbl')]: r.paid,
        [t('balanceL')]: r.balance,
        [t('filterPayStatusL')]:
          r.paymentStatus === 'paid' ? t('payStatusPaid') : r.paymentStatus === 'partial' ? t('payStatusPartial') : t('payStatusUnpaid'),
      }));
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summary), 'Summary');
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(ledger), 'Reservations');
      XLSX.writeFile(wb, `reservations_report_${from || 'all'}_${to}.xlsx`);
    } catch (e) {
      toast('Export failed: ' + (e as Error).message, 'error');
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {/* filters */}
      <div className="flex flex-wrap items-end gap-2 bg-surface border border-line rounded-lg shadow-card p-3">
        <div className="flex rounded-full border border-line2 overflow-hidden text-[11.5px] font-bold">
          {(['overlap', 'within'] as const).map((m) => (
            <button
              key={m}
              onClick={() => setRangeMode(m)}
              className={`px-3 h-8 ${rangeMode === m ? 'bg-accent text-white' : 'bg-surface text-ink2'}`}
            >
              {m === 'overlap' ? t('overlappingL') : t('withinRangeL')}
            </button>
          ))}
        </div>
        <label className="text-[12px] font-semibold text-ink2">
          {t('filterUnitL')}
          <select value={unitFilter} onChange={(e) => setUnitFilter(e.target.value)} className="block mt-1 h-9 px-2 bg-surface2 text-[13px] border border-line rounded-lg outline-none focus:border-accent">
            <option value="">{t('all')}</option>
            {units
              .slice()
              .sort((a, b) => unitCode(a).localeCompare(unitCode(b)))
              .map((u) => (
                <option key={u.id} value={u.id}>
                  {unitCode(u)}
                </option>
              ))}
          </select>
        </label>
        <label className="text-[12px] font-semibold text-ink2">
          {t('filterStatusL')}
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="block mt-1 h-9 px-2 bg-surface2 text-[13px] border border-line rounded-lg outline-none focus:border-accent">
            <option value="all">{t('payAllL')}</option>
            <option value="confirmed">{t('confirmed')}</option>
            <option value="tentative">{t('tentative')}</option>
            <option value="checked-in">{t('checkedInL')}</option>
            <option value="completed">{t('completed')}</option>
            <option value="cancelled">{t('cancelledLbl')}</option>
          </select>
        </label>
        <label className="text-[12px] font-semibold text-ink2">
          {t('filterPayStatusL')}
          <select value={payFilter} onChange={(e) => setPayFilter(e.target.value)} className="block mt-1 h-9 px-2 bg-surface2 text-[13px] border border-line rounded-lg outline-none focus:border-accent">
            <option value="all">{t('payAllL')}</option>
            <option value="paid">{t('payStatusPaid')}</option>
            <option value="partial">{t('payStatusPartial')}</option>
            <option value="unpaid">{t('payStatusUnpaid')}</option>
          </select>
        </label>
        <span className="flex items-center gap-1.5 text-[11.5px] text-ink3 ms-auto">
          <CalendarRange size={13} />
          {periodLabel}
        </span>
      </div>

      {/* totals */}
      <div className="grid grid-cols-2 xl:grid-cols-6 gap-3">
        <StatCard tone="indigo" label={t('reservationsReport')} value={String(filtered.length)} sub={t('resCountLbl')} />
        <StatCard tone="blue" label={t('bookedTotalL')} value={fmtMoney(totals.booked)} sub={t('reservationsReportNote')} />
        <StatCard tone="green" label={t('collectedL')} value={fmtMoney(totals.collected)} sub={t('depositNote')} />
        <StatCard tone="red" label={t('remainingBalL')} value={fmtMoney(totals.balance)} sub={`${t('payStatusUnpaid')}: ${totals.unpaid} · ${t('payStatusPartial')}: ${totals.partial}`} />
        <StatCard tone="amber" label={t('payStatusPartial')} value={String(totals.partial)} sub={t('partiallyPaid')} />
        <StatCard tone="teal" label={t('payStatusPaid')} value={String(totals.paid)} sub={t('paidFull')} />
      </div>

      <div className="bg-surface border border-line rounded-lg shadow-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="font-bold text-[13.5px]">
            {t('reservationsReportL')} ({filtered.length})
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" icon={<Download size={14} />} onClick={exportExcel}>
              {t('exportExcel')} (.xlsx)
            </Button>
            <Button
              variant="secondary"
              size="sm"
              icon={<Printer size={14} />}
              onClick={() =>
                printReservations(
                  filtered.map((r) => ({
                    unit: r.unitCode,
                    occupant: r.occupant,
                    contact: r.contact,
                    checkIn: r.checkIn,
                    checkOut: r.checkOut,
                    nights: r.nights,
                    type: typeLabel(r),
                    source: r.source,
                    status: statusLabel(r.status),
                    amount: r.amount,
                    paid: r.paid,
                    balance: r.balance,
                    paymentStatus:
                      r.paymentStatus === 'paid' ? t('payStatusPaid') : r.paymentStatus === 'partial' ? t('payStatusPartial') : t('payStatusUnpaid'),
                  })),
                  { booked: totals.booked, collected: totals.collected, balance: totals.balance },
                  periodLabel,
                  {
                    titleEn: 'Reservations & Occupancy Report',
                    titleAr: 'تقرير الحجوزات والإشغال',
                    unit: t('unit'),
                    occupant: t('occupant'),
                    checkInOut: t('checkInOut'),
                    nightsDays: t('nightsDays'),
                    typeSource: t('typeSource'),
                    status: t('status'),
                    amount: t('amount'),
                    totalPaid: t('totalPaidLbl'),
                    balance: t('balanceL'),
                    filterPayStatusL: t('filterPayStatusL'),
                    bookedTotalL: t('bookedTotalL'),
                    collectedL: t('collectedL'),
                    remainingBalL: t('remainingBalL'),
                    resCountLbl: t('resCountLbl'),
                  },
                )
              }
            >
              {t('print')} / PDF
            </Button>
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState text={t('noReservationsR')} />
        ) : (
          <TableWrap className="!max-h-none">
            <Table minWidth="1180px">
              <thead>
                <tr>
                  <Th>{t('unit')}</Th>
                  <Th>{t('occupant')}</Th>
                  <Th>{t('checkInOut')}</Th>
                  <Th right>{t('nightsDays')}</Th>
                  <Th>{t('typeSource')}</Th>
                  <Th>{t('status')}</Th>
                  <Th right>{t('amount')}</Th>
                  <Th right>{t('totalPaidLbl')}</Th>
                  <Th right>{t('balanceL')}</Th>
                  <Th>{t('filterPayStatusL')}</Th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr key={r.key}>
                    <Td>
                      <span className="mono text-[12.5px] font-bold text-accent">{r.unitCode}</span>
                      <div className="text-[11px] text-ink3 max-w-52 truncate">{r.unitAddress}</div>
                    </Td>
                    <Td>
                      <div className="font-semibold">{r.occupant || '—'}</div>
                      {r.contact && <div className="mono text-[11px] text-ink3" dir="ltr">{r.contact}</div>}
                    </Td>
                    <Td mono>{fmtDate(r.checkIn)} → {fmtDate(r.checkOut)}</Td>
                    <Td right mono>{r.nights}</Td>
                    <Td>
                      <div>{typeLabel(r)}</div>
                      <div className="text-[11px] text-ink3">{r.source}</div>
                    </Td>
                    <Td>
                      <Badge tone={r.status === 'cancelled' ? 'red' : r.status === 'tentative' ? 'amber' : r.status === 'completed' ? 'blue' : 'green'}>
                        {statusLabel(r.status)}
                      </Badge>
                    </Td>
                    <Td right mono>{fmtMoney(r.amount)}</Td>
                    <Td right mono className="!text-green">{fmtMoney(r.paid)}</Td>
                    <Td right mono className={r.balance > 0 ? '!text-red font-bold' : ''}>{fmtMoney(r.balance)}</Td>
                    <Td>
                      {r.paymentStatus === 'paid' ? <Badge tone="green">{t('payStatusPaid')}</Badge>
                        : r.paymentStatus === 'partial' ? <Badge tone="orange">{t('payStatusPartial')}</Badge>
                          : <Badge tone="red">{t('payStatusUnpaid')}</Badge>}
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </TableWrap>
        )}
      </div>
    </div>
  );
}
