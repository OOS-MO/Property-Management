import React, { useMemo } from 'react';
import { useDataStore } from '../../store/data';
import { usePaymentsCache } from '../../store/paymentsCache';
import { useLangStore, t } from '../../lib/i18n';
import { fmtWhole as fmtMoney } from '../../lib/format';
import { Badge, EmptyState, StatCard } from '../../components/ui/feedback';
import { Table, Td, Th } from '../../components/ui/DataTable';
import { ownerUnitNet } from '../../lib/analytics';

export function OwnersReport() {
  const { units, contracts, agreements, owners: ownersList } = useDataStore();
  const { ensure } = usePaymentsCache();
  const [payments, setPayments] = React.useState<import('../../types/models').Payment[]>([]);
  
  React.useEffect(() => {
    ensure('2099-12-31').then((entry) => setPayments(entry.payments));
  }, [ensure]);
  const dir = useMemo(() => {
    const byOwner = new Map<string, { name: string; unitIds: string[]; phones: string[]; agreements: string[] }>();
    ownersList.forEach((o) => {
      const ownerUnits = units.filter((u) => u.ownerId === o.id).map((u) => u.id);
      if (ownerUnits.length === 0) return;
      const ownerAgreements = agreements
        .filter((a) => a.ownerId === o.id && a.status === 'active')
        .map((a) => a.agreementNo);
      byOwner.set(o.id, {
        name: o.name,
        unitIds: ownerUnits,
        phones: [o.phone, o.email].filter((v): v is string => Boolean(v)),
        agreements: ownerAgreements.filter((v): v is string => Boolean(v)),
      });
    });
    return [...byOwner.values()];
  }, [units, agreements, ownersList]);

  const ownerDetails = useMemo(() => {
    return dir.map((o) => {
      const net = ownerUnitNet(o.unitIds, payments, units, contracts, agreements).net;
      return {
        ...o,
        net,
        payable: net > 0 ? net : 0,
        receivable: net < 0 ? -net : 0,
      };
    });
  }, [dir, payments, units, contracts, agreements]);

  const totals = useMemo(() => ({
    payable: ownerDetails.reduce((a, o) => a + o.payable, 0),
    receivable: ownerDetails.reduce((a, o) => a + o.receivable, 0),
    count: ownerDetails.length,
  }), [ownerDetails]);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatCard tone="blue" label={t('ownersReportHint')} value={String(totals.count)} />
        <StatCard tone="green" label={t('ownerPayables')} value={fmtMoney(totals.payable)} sub={t('cashBasis')} />
        <StatCard tone="red" label={t('receivablesB')} value={fmtMoney(-totals.receivable)} valueClass="text-red" />
        <StatCard tone="amber" label={t('ownersActiveAgr')} value={String(ownerDetails.reduce((a, o) => a + o.agreements.length, 0))} />
      </div>

      <div className="bg-surface border border-line rounded-lg shadow-card overflow-hidden">
        {ownerDetails.length === 0 ? (
          <EmptyState text={t('noOwners') || 'No owners found'} icon={<span className="text-ink3" style={{fontSize: 32}}>👥</span>} />
        ) : (
          <Table minWidth="900px">
            <thead>
              <tr>
                <Th>{t('fullName')}</Th>
                <Th>{t('unit')}</Th>
                <Th>{t('ownersActiveAgr')}</Th>
                <Th right>{t('netBalance')}</Th>
                <Th right>{t('ownerPayables')}</Th>
                <Th right>{t('receivablesB')}</Th>
              </tr>
            </thead>
            <tbody>
              {ownerDetails
                .sort((a, b) => b.payable - a.payable)
                .map((o, i) => (
                  <tr key={o.name + i}>
                    <Td>
                      <b>{o.name}</b>
                      {o.phones.length > 0 && <div className="text-[11px] text-ink3">{o.phones.join(' · ')}</div>}
                    </Td>
                    <Td>{o.unitIds.map((id) => units.find((u) => u.id === id)?.code).filter(Boolean).join(', ')}</Td>
                    <Td>{o.agreements.join(', ') || '—'}</Td>
                    <Td right mono className={o.net >= 0 ? 'text-green' : 'text-red'}>
                      {fmtMoney(o.net)}
                    </Td>
                    <Td right mono className="text-green">{fmtMoney(o.payable)}</Td>
                    <Td right mono className="text-red">{fmtMoney(-o.receivable)}</Td>
                  </tr>
                ))}
            </tbody>
          </Table>
        )}
      </div>
    </div>
  );
}