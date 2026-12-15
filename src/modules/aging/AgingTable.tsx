import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useLangStore, t } from '../../lib/i18n';
import { fmtDate, fmtWhole as fmtMoney } from '../../lib/format';
import { bucketKey, type AgingEntry } from '../../lib/analytics';
import { Badge, EmptyState } from '../../components/ui/feedback';
import { IconBtn, Table, TableWrap, Td, Th } from '../../components/ui/DataTable';

/* ============================================================
   AGING TABLE — shared by the Aging page and the Reports tab.
   Buckets: Current (due, not overdue) · 1–30 · 31–60 · 61–90 · 90+ ·
   Future (unbilled installments not yet due — clearly separated
   from due/overdue receivables).
   ============================================================ */

export function bucketLabel(days: number, isFuture?: boolean): string {
  const k = bucketKey(days, isFuture);
  return k === 'current' ? t('currentLbl')
    : k === 'd30' ? t('d1to30')
    : k === 'd60' ? t('d31to60')
    : k === 'd90' ? t('d61to90')
    : k === 'd120' ? t('d90plus')
    : t('futureB');
}

export function bucketTone(days: number, isFuture?: boolean): 'green' | 'amber' | 'orange' | 'red' | 'purple' | 'gray' {
  const k = bucketKey(days, isFuture);
  return k === 'current' ? 'green' : k === 'd30' ? 'amber' : k === 'd60' ? 'orange' : k === 'd90' ? 'red' : k === 'd120' ? 'purple' : 'gray';
}

export function AgingTable({
  entries,
  loading,
  filter = '',
  bucket = 'all',
  showActions = true,
}: {
  entries: AgingEntry[];
  loading?: boolean;
  filter?: string;
  bucket?: string;
  showActions?: boolean;
}) {
  const navigate = useNavigate();
  const lang = useLangStore((s) => s.lang);

  const rows = entries.filter((e) => {
    if (bucket !== 'all' && bucketKey(e.daysOverdue, e.isFuture) !== bucket) return false;
    const f = filter.toLowerCase().trim();
    if (!f) return true;
    return (e.unitCode + ' ' + e.tenantName + ' ' + (e.tenantPhone || '')).toLowerCase().includes(f);
  });

  return (
    <TableWrap className="!max-h-none">
      <Table minWidth="900px">
        <thead>
          <tr>
            <Th>{t('unit')}</Th>
            <Th>{t('tenant')}</Th>
            <Th>{t('phone')}</Th>
            <Th>{t('dueMonth')}</Th>
            <Th>{t('dueDateL')}</Th>
            <Th center>{t('daysOverdue')}</Th>
            <Th>{t('lastPaymentL')}</Th>
            <Th right>{t('amountPending')}</Th>
            <Th>{t('bucket')}</Th>
            <Th>{t('filterPayStatusL')}</Th>
            {showActions && <Th>{t('actions')}</Th>}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <Td colSpan={showActions ? 11 : 10}>
                <EmptyState text={loading ? t('loading') : bucket !== 'all' || filter ? t('noPendingBucket') : t('noPending')} />
              </Td>
            </tr>
          ) : (
            rows.map((e) => {
              const month = new Date(e.dueDate + 'T00:00:00').toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-GB', { month: 'long', year: 'numeric' });
              return (
                <tr key={e.key}>
                  <Td>
                    <span className="mono text-[12.5px] font-bold text-accent">{e.unitCode}</span>
                  </Td>
                  <Td>{e.tenantName}</Td>
                  <Td mono>
                    <span className="text-[12px]">{e.tenantPhone || '—'}</span>
                  </Td>
                  <Td>
                    <span className="text-[12px]">{month}</span>
                  </Td>
                  <Td mono>{fmtDate(e.dueDate)}</Td>
                  <Td
                    center
                    className={`font-bold ${e.isFuture ? '!text-ink3' : e.daysOverdue > 60 ? '!text-red' : e.daysOverdue > 0 ? '!text-amber' : '!text-green'}`}
                  >
                    {/* 0 / — when the due date is after the As-of date */}
                    {e.isFuture || e.daysOverdue === 0 ? '—' : e.daysOverdue}
                  </Td>
                  <Td mono>
                    <span className="text-[12px]">{e.lastPaymentDate ? fmtDate(e.lastPaymentDate) : '—'}</span>
                  </Td>
                  <Td right mono className="!text-red font-bold">
                    {fmtMoney(e.amount)}
                  </Td>
                  <Td>
                    <Badge tone={bucketTone(e.daysOverdue, e.isFuture)}>{bucketLabel(e.daysOverdue, e.isFuture)}</Badge>
                  </Td>
                  <Td>
                    {e.paymentStatus === 'paid' ? <Badge tone="green">{t('payStatusPaid')}</Badge>
                      : e.paymentStatus === 'partial' ? <Badge tone="orange">{t('payStatusPartial')}</Badge>
                        : <Badge tone="red">{t('payStatusUnpaid')}</Badge>}
                  </Td>
                  {showActions && (
                    <Td>
                      <div className="flex items-center gap-1">
                        <IconBtn
                          title={t('seeDetails')}
                          onClick={() =>
                            e.kind === 'contract'
                              ? navigate(`/contracts?contract=${e.contractId}`)
                              : navigate(`/grid?reservation=${e.reservationId}`)
                          }
                        >
                          <span className="text-[13px]">↗</span>
                        </IconBtn>
                      </div>
                    </Td>
                  )}
                </tr>
              );
            })
          )}
        </tbody>
      </Table>
    </TableWrap>
  );
}
