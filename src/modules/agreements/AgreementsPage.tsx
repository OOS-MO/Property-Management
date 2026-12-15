import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Link2, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useDataStore } from '../../store/data';
import { useLangStore, t } from '../../lib/i18n';
import { toast } from '../../store/toast';
import { fmtDate } from '../../lib/format';
import { unitAddress, unitCode } from '../../lib/codes';
import { deleteAudited } from '../../services/audit';
import { confirmDialog } from '../../components/ui/Confirm';
import type { OwnerAgreement } from '../../types/models';
import { Badge } from '../../components/ui/feedback';
import { Button } from '../../components/ui/primitives';
import { IconBtn, Table, TableWrap, Td, Th } from '../../components/ui/DataTable';
import { AgreementForm } from './AgreementForm';
import { AgreementPortalModal } from './AgreementPortalModal';

export function AgreementsPage() {
  const { agreements, units, contracts, refresh } = useDataStore();
  const lang = useLangStore((s) => s.lang);
  const [filter, setFilter] = useState('');
  const [activeOnly, setActiveOnly] = useState(true);
  const [editing, setEditing] = useState<OwnerAgreement | 'new' | null>(null);
  const [portalFor, setPortalFor] = useState<OwnerAgreement | null>(null);
  const [params] = useSearchParams();

  // prefill a new agreement from the Units page (?new=<unitId>)
  const prefillUnit = params.get('new');
  useEffect(() => {
    if (prefillUnit) {
      setEditing('new');
      params.delete('new');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefillUnit]);

  const list = useMemo(() => {
    const f = filter.toLowerCase();
    let arr = agreements.slice();
    if (activeOnly) arr = arr.filter((a) => a.status === 'active');
    if (f) {
      arr = arr.filter((a) => {
        const u = units.find((x) => x.id === a.unitId);
        return ((a.agreementNo || '') + ' ' + (a.ownerName || '') + ' ' + (u ? unitCode(u) : '') + ' ' + (a.ownerPhone || '')).toLowerCase().includes(f);
      });
    }
    return arr.sort((a, b) => (b.startDate || '').localeCompare(a.startDate || ''));
  }, [agreements, units, filter, activeOnly]);

  const remove = async (a: OwnerAgreement) => {
    const hasActiveContract = contracts.some((c) => c.unitId === a.unitId && c.status === 'active');
    if (hasActiveContract) {
      toast(t('noActiveAgreement'), 'error');
      return;
    }
    const ok = await confirmDialog(t('deleteTxQ'), true);
    if (!ok) return;
    try {
      await deleteAudited('owner_agreements', a, `${a.agreementNo || a.id} · ${a.ownerName || ''}`);
      setEditing(null);
      toast(t('agreementDeleted'), 'success');
      refresh('owner_agreements');
    } catch (e) {
      toast('Delete failed: ' + (e as Error).message, 'error');
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[19px] font-extrabold text-ink">
          {t('nav_owner_agreements')} <span className="text-[12px] font-semibold text-ink3 ms-1">{agreements.length} {t('agreements')}</span>
        </h1>
        <Button variant="primary" icon={<Plus size={15} />} onClick={() => setEditing('new')}>
          {t('newAgreement')}
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 bg-surface border border-line rounded-lg shadow-card p-3">
        <div className="relative flex-1 min-w-56">
          <Search size={14} className="absolute top-1/2 -translate-y-1/2 start-3 text-ink3 pointer-events-none" />
          <input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder={t('searchAgreements')}
            className="w-full h-9 ps-9 pe-3 bg-surface2 text-[13px] border border-line rounded-lg outline-none focus:border-accent placeholder:text-ink3"
          />
        </div>
        <label className="flex items-center gap-2 text-[12.5px] text-ink2 cursor-pointer select-none">
          <input type="checkbox" checked={activeOnly} onChange={(e) => setActiveOnly(e.target.checked)} className="w-4 h-4 accent-[var(--accent)]" />
          {t('activeOnly')}
        </label>
      </div>

      <TableWrap tall>
        <Table minWidth="950px">
          <thead>
            <tr>
              <Th>{t('agreementNo')}</Th>
              <Th>{t('unit')}</Th>
              <Th>{t('owner')}</Th>
              <Th>{t('managementType')}</Th>
              <Th right>{t('commissionShort')} / {t('commissionLong')}</Th>
              <Th right>{t('keyHolderFeeLbl')}</Th>
              <Th>{t('startDate')}</Th>
              <Th>{t('endDate')}</Th>
              <Th>{t('status')}</Th>
              <Th width={90} center>{t('actions')}</Th>
            </tr>
          </thead>
          <tbody>
            {list.length === 0 ? (
              <tr>
                <Td colSpan={10}>
                  <div className="py-10 text-center text-[13px] text-ink2">{t('noData')}</div>
                </Td>
              </tr>
            ) : (
              list.map((a) => {
                const u = units.find((x) => x.id === a.unitId);
                const mgr =
                  a.managementType === 'key_holder' ? t('keyHolder') : a.managementType === 'marketing' ? t('marketingOnly') : t('fullManagement');
                return (
                  <tr key={a.id} className="hover:bg-surface2/60">
                    <Td mono><span className="font-bold text-accent">{a.agreementNo || '—'}</span></Td>
                    <Td>
                      <span className="mono text-[12.5px] font-bold text-accent">{u ? unitCode(u) : '—'}</span>
                      <div className="text-[11.5px] text-ink2 max-w-56 truncate">{u ? unitAddress(u) : ''}</div>
                    </Td>
                    <Td>
                      <div className="font-semibold">{a.ownerName || '—'}</div>
                      {a.ownerPhone && <div className="mono text-[11.5px] text-ink2">{a.ownerPhone}</div>}
                    </Td>
                    <Td>{mgr}</Td>
                    <Td right mono>
                      {Number(a.commissionShort || 0).toFixed(1)}% / {Number(a.commissionLong || 0).toFixed(1)}%
                    </Td>
                    <Td right mono>
                      {a.managementType === 'key_holder' && Number(a.keyHolderFee || 0) > 0 ? (
                        <span className="font-bold text-ink">{Number(a.keyHolderFee).toFixed(2)}</span>
                      ) : (
                        <span className="text-ink3">—</span>
                      )}
                    </Td>
                    <Td mono>{fmtDate(a.startDate)}</Td>
                    <Td mono>{a.endDate ? fmtDate(a.endDate) : <span className="text-ink3">{t('noEnd')}</span>}</Td>
                    <Td>{a.status === 'active' ? <Badge tone="green">{t('activeAgreement')}</Badge> : <Badge>{t('ended')}</Badge>}</Td>
                    <Td>
                      <div className="flex items-center justify-center gap-0.5">
                        <IconBtn title={t('portalLink')} onClick={() => setPortalFor(a)}>
                          <Link2 size={15} />
                        </IconBtn>
                        <IconBtn title={t('edit')} onClick={() => setEditing(a)}>
                          <Pencil size={15} />
                        </IconBtn>
                        <IconBtn title={t('del')} danger onClick={() => remove(a)}>
                          <Trash2 size={15} />
                        </IconBtn>
                      </div>
                    </Td>
                  </tr>
                );
              })
            )}
          </tbody>
        </Table>
      </TableWrap>

      {portalFor && (
        <AgreementPortalModal
          agreement={portalFor}
          onClose={() => setPortalFor(null)}
          onSaved={() => {
            refresh('owner_agreements');
            // keep the modal in sync with the refreshed record
            const fresh = useDataStore.getState().agreements.find((x) => x.id === portalFor.id);
            setPortalFor(fresh || null);
          }}
        />
      )}

      {editing && (
        <AgreementForm
          key={editing === 'new' ? 'new' : editing.id}
          editing={editing}
          prefillUnitId={prefillUnit || ''}
          onClose={() => setEditing(null)}
          onSaved={() => refresh('owner_agreements')}
        />
      )}
    </div>
  );
}
