import React, { useMemo, useState } from 'react';
import { useLangStore, t } from '../../lib/i18n';
import { fmtDate, fmtWhole as fmtMoney } from '../../lib/format';
import { Badge, EmptyState, StatCard } from '../../components/ui/feedback';
import { Button } from '../../components/ui/primitives';
import { Table, Td, Th } from '../../components/ui/DataTable';
import { printTableReport } from '../../lib/print/reports';
import type { ARRow, ARSummary } from '../../lib/receivables';
import { Download, Filter, Search } from 'lucide-react';

interface ARTableProps {
  rows: ARRow[];
  summary: ARSummary;
  from: string;
  to: string;
}

export function ARTable({ rows, summary, from, to }: ARTableProps) {
  const lang = useLangStore((s) => s.lang);
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [unitFilter, setUnitFilter] = useState<string>('all');
  const [search, setSearch] = useState('');

  const types = useMemo(() => [...new Set(rows.map((r) => r.type))], [rows]);
  const units = useMemo(() => [...new Set(rows.map((r) => r.unitCode))], [rows]);

  const filtered = useMemo(() => {
    return rows.filter((r) => {
      if (typeFilter !== 'all' && r.type !== typeFilter) return false;
      if (unitFilter !== 'all' && r.unitCode !== unitFilter) return false;
      if (search) {
        const s = search.toLowerCase();
        if (!r.party.toLowerCase().includes(s) && !r.ref.toLowerCase().includes(s) && !r.unitCode.toLowerCase().includes(s)) return false;
      }
      return true;
    });
  }, [rows, typeFilter, unitFilter, search]);

  const filteredSummary = useMemo(() => {
    const total = filtered.reduce((a, r) => a + r.remaining, 0);
    const od = filtered.filter((r) => r.overdue);
    return {
      total,
      overdueTotal: od.reduce((a, r) => a + r.remaining, 0),
      overdueCount: od.length,
      count: filtered.length,
    };
  }, [filtered]);

  const typeLabel = (type: ARRow['type']) => {
    switch (type) {
      case 'rent': return t('arTypeRent') || 'Rent';
      case 'reservation': return t('arTypeReservation') || 'Reservation';
      case 'tenant_charge': return t('arTypeTenantCharge') || 'Tenant Charge';
      case 'key_holder': return t('arTypeKeyHolder') || 'Key Holder';
    }
  };

  const statusBadge = (status: ARRow['status'], overdue: boolean) => {
    if (status === 'partial') return <Badge tone="amber">{t('arPartial')}</Badge>;
    if (status === 'overdue') return <Badge tone="red">{t('arOverdue')}</Badge>;
    return <Badge tone="gray">{t('arUnpaid')}</Badge>;
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-5 gap-3">
        <StatCard tone="blue" label={t('arTotalL')} value={fmtMoney(summary.total)} sub={`${summary.count} ${t('arItemsL')}`} />
        <StatCard tone="red" label={t('arOverdueL')} value={fmtMoney(summary.overdueTotal)} sub={`${summary.overdueCount} ${t('arItemsL')}`} />
        <StatCard tone="amber" label={t('arOfficeShareL')} value={fmtMoney(summary.officeShare)} sub={t('arOfficeShareNote')} />
        <StatCard tone="green" label={t('arFilteredL')} value={fmtMoney(filteredSummary.total)} sub={`${filteredSummary.count} ${t('arItemsL')}`} />
        <StatCard tone="indigo" label={t('whtCreditL')} value={fmtMoney(summary.officeShare)} sub={t('whtCreditNote')} />
      </div>

      <div className="flex flex-wrap items-center gap-2 bg-surface border border-line rounded-lg shadow-card p-3">
        <div className="flex gap-2">
          <label className="text-[12px] font-semibold text-ink2">{t('arAllTypes')}</label>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="h-9 px-3 bg-surface2 text-[13px] border border-line rounded-lg outline-none focus:border-accent"
          >
            <option value="all">{t('arAllTypes')}</option>
            {types.map((tp) => (
              <option key={tp} value={tp}>{typeLabel(tp)}</option>
            ))}
          </select>
        </div>
        <div className="flex gap-2">
          <label className="text-[12px] font-semibold text-ink2">{t('arAllUnits')}</label>
          <select
            value={unitFilter}
            onChange={(e) => setUnitFilter(e.target.value)}
            className="h-9 px-3 bg-surface2 text-[13px] border border-line rounded-lg outline-none focus:border-accent"
          >
            <option value="all">{t('arAllUnits')}</option>
            {units.map((u) => (
              <option key={u} value={u}>{u}</option>
            ))}
          </select>
        </div>
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-ink3" size={16} />
          <input
            type="text"
            placeholder={t('search') || 'Search...'}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full h-9 pl-10 pr-3 bg-surface2 text-[13px] border border-line rounded-lg outline-none focus:border-accent"
          />
        </div>
        <Button variant="secondary" size="sm" icon={<Download size={14} />} onClick={() => printTableReport(
          t('arReportT'),
          t('arReportT'),
          `${t('period')}: ${from || t('allTime')} → ${to}`,
          [t('arPartyL'), t('arRefL'), t('arTotalCol'), t('arPaidCol'), t('arRemainingCol'), t('arDaysOverdueL')],
          filtered.map((r) => [r.party, r.ref, fmtMoney(r.total), fmtMoney(r.paid), fmtMoney(r.remaining), String(r.daysOverdue)]),
          `<td colspan="5">${t('arTotalL')}</td><td class="text-right">${fmtMoney(filteredSummary.total)}</td>`,
          `<div class="os-summary"><div class="stat-card"><div class="stat-label">${t('arTotalL')}</div><div class="stat-value">${fmtMoney(filteredSummary.total)}</div></div><div class="stat-card"><div class="stat-label">${t('arOverdueL')}</div><div class="stat-value text-red">${fmtMoney(filteredSummary.overdueTotal)}</div></div><div class="stat-card"><div class="stat-label">${t('arOfficeShareL')}</div><div class="stat-value text-amber">${fmtMoney(summary.officeShare)}</div></div></div>`,
        )}>
          {t('print')} / PDF
        </Button>
      </div>

      <div className="bg-surface border border-line rounded-lg shadow-card overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState text={t('arNone')} icon={<Filter size={32} />} />
        ) : (
          <Table minWidth="1000px">
            <thead>
              <tr>
                <Th>{t('arPartyL')}</Th>
                <Th>{t('arRefL')}</Th>
                <Th>{t('arTotalCol')}</Th>
                <Th>{t('arPaidCol')}</Th>
                <Th>{t('arRemainingCol')}</Th>
                <Th>{t('arDaysOverdueL')}</Th>
                <Th>{t('arTypeCol') || 'Type'}</Th>
                <Th>{t('unit')}</Th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r, i) => (
                <tr key={`${r.key}-${i}`}>
                  <Td>
                    <b>{r.party}</b>
                    {r.phone && <div className="text-[11px] text-ink3">{r.phone}</div>}
                  </Td>
                  <Td>{r.ref}</Td>
                  <Td right mono>{fmtMoney(r.total)}</Td>
                  <Td right mono className="text-green">{fmtMoney(r.paid)}</Td>
                  <Td right mono className="font-bold">{fmtMoney(r.remaining)}</Td>
                  <Td center>
                    {r.daysOverdue > 0 ? (
                      <Badge tone="red">{r.daysOverdue} {t('days')}</Badge>
                    ) : (
                      <Badge tone="green">{t('currentLbl')}</Badge>
                    )}
                  </Td>
                  <Td>{typeLabel(r.type)}</Td>
                  <Td><span className="mono text-[12.5px] font-bold text-accent">{r.unitCode}</span></Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </div>
    </div>
  );
}