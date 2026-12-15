import React, { useMemo } from 'react';
import { useLangStore, t } from '../../lib/i18n';
import { fmtDate, fmtWhole as fmtMoney } from '../../lib/format';
import { Badge, EmptyState, StatCard } from '../../components/ui/feedback';
import { Button } from '../../components/ui/primitives';
import { Table, Td, Th } from '../../components/ui/DataTable';
import { printTableReport } from '../../lib/print/reports';
import { Download } from 'lucide-react';

interface WithholdingReportProps {
  rows: Array<{
    date: string;
    receipt: string;
    category: string;
    client: string;
    unit: string;
    method: string;
    gross: number;
    rate: number;
    tax: number;
    net: number;
  }>;
  from: string;
  to: string;
}

export function WithholdingReport({ rows, from, to }: WithholdingReportProps) {
  const totals = useMemo(() => {
    const gross = rows.reduce((a, r) => a + r.gross, 0);
    const tax = rows.reduce((a, r) => a + r.tax, 0);
    const net = rows.reduce((a, r) => a + r.net, 0);
    return { gross, tax, net };
  }, [rows]);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatCard tone="green" label={t('whtGrossL')} value={fmtMoney(totals.gross)} sub={`${rows.length} ${t('receipts')}`} />
        <StatCard tone="red" label={t('whtTotalL')} value={fmtMoney(totals.tax)} sub={t('whtCreditNote')} />
        <StatCard tone="amber" label={t('whtCreditL')} value={fmtMoney(totals.tax)} sub={t('whtCreditNote')} />
        <StatCard tone="blue" label="Net Received" value={fmtMoney(totals.net)} sub={t('whtCreditNote')} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 bg-surface border border-line rounded-lg shadow-card p-3">
        <Button variant="secondary" size="sm" icon={<Download size={14} />} onClick={() => printTableReport(
          t('whtReportT'),
          t('whtReportT'),
          `${t('period')}: ${from || t('allTime')} → ${to}`,
          [t('date'), t('receipts'), t('category'), t('client'), t('unit'), t('method'), t('whtGrossL'), t('whtRateL'), t('whtTotalL'), t('whtNetL')],
          rows.map((r) => [fmtDate(r.date), r.receipt, r.category, r.client, r.unit, r.method, fmtMoney(r.gross), String(r.rate), fmtMoney(r.tax), fmtMoney(r.net)]),
          `<td colspan="7">${t('whtTotalL')}</td><td class="text-right">${fmtMoney(totals.tax)}</td><td class="text-right"></td><td class="text-right"></td>`,
          `<div class="os-summary"><div class="stat-card"><div class="stat-label">${t('whtGrossL')}</div><div class="stat-value">${fmtMoney(totals.gross)}</div></div><div class="stat-card"><div class="stat-label">${t('whtTotalL')}</div><div class="stat-value text-red">${fmtMoney(totals.tax)}</div></div><div class="stat-card"><div class="stat-label">${t('whtCreditL')}</div><div class="stat-value text-green">${fmtMoney(totals.tax)}</div></div></div>`,
        )}>
          {t('print')} / PDF
        </Button>
      </div>

      <div className="bg-surface border border-line rounded-lg shadow-card overflow-hidden">
        {rows.length === 0 ? (
          <EmptyState text={t('whtNone')} icon={<span className="text-ink3" style={{fontSize: 32}}>📄</span>} />
        ) : (
          <Table minWidth="1100px">
            <thead>
              <tr>
                <Th>{t('date')}</Th>
                <Th>{t('receipts')}</Th>
                <Th>{t('category')}</Th>
                <Th>{t('client')}</Th>
                <Th>{t('unit')}</Th>
                <Th>{t('method')}</Th>
                <Th right>{t('whtGrossL')}</Th>
                <Th center>{t('whtRateL')}</Th>
                <Th right>{t('whtTotalL')}</Th>
                <Th right>{t('whtNetL')}</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={`${r.receipt}-${i}`}>
                  <Td mono>{fmtDate(r.date)}</Td>
                  <Td mono><span className="text-[12px] font-semibold">{r.receipt || '—'}</span></Td>
                  <Td>{r.category}</Td>
                  <Td>{r.client || '—'}</Td>
                  <Td><span className="mono text-[12.5px] font-bold text-accent">{r.unit || '—'}</span></Td>
                  <Td>{r.method || '—'}</Td>
                  <Td right mono className="text-green">{fmtMoney(r.gross)}</Td>
                  <Td center mono>{r.rate}%</Td>
                  <Td right mono className="text-red">{fmtMoney(r.tax)}</Td>
                  <Td right mono className="font-bold">{fmtMoney(r.net)}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </div>
    </div>
  );
}