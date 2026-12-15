import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Pencil, Trash2, Printer, ClipboardList, Search, CalendarX } from 'lucide-react';
import { useDataStore } from '../../store/data';
import { useLangStore, t } from '../../lib/i18n';
import { toast } from '../../store/toast';
import { fmtDate, fmtMoney } from '../../lib/format';
import { unitAddress, unitCode } from '../../lib/codes';
import { contractDurationLabel } from '../../lib/schedule';
import { fsUpdate } from '../../services/firestore';
import { deleteAudited } from '../../services/audit';
import { fetchPaymentsByContract } from '../../services/queries';
import { confirmDialog } from '../../components/ui/Confirm';
import { Badge } from '../../components/ui/feedback';
import { Button } from '../../components/ui/primitives';
import { IconBtn, Table, TableWrap, Td, Th } from '../../components/ui/DataTable';
import { ContractForm } from './ContractForm';
import { ContractDetail } from './ContractDetail';
import { EarlyTerminationModal } from './EarlyTerminationModal';
import { printContract } from '../../lib/print/contract';
import type { Contract } from '../../types/models';

export function ContractsPage() {
  const { contracts, units, refresh } = useDataStore();
  const lang = useLangStore((s) => s.lang);
  const [filter, setFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [editing, setEditing] = useState<Contract | 'new' | null>(null);
  const [viewing, setViewing] = useState<Contract | null>(null);
  const [terminating, setTerminating] = useState<Contract | null>(null);
  const [params, setParams] = useSearchParams();

  useEffect(() => {
    const cid = params.get('contract');
    if (!cid) return;
    const c = contracts.find((x) => x.id === cid);
    if (c) {
      setViewing(c);
      setParams({}, { replace: true });
    }
  }, [params, contracts, setParams]);

  const list = useMemo(() => {
    const f = filter.toLowerCase();
    let arr = contracts.slice();
    if (statusFilter !== 'all') arr = arr.filter((c) => c.status === statusFilter);
    if (f) {
      arr = arr.filter((c) => {
        const u = units.find((x) => x.id === c.unitId);
        return ((c.contractNo || '') + ' ' + (c.tenantName || '') + ' ' + (c.tenantPhone || '') + ' ' + (u ? unitCode(u) : '')).toLowerCase().includes(f);
      });
    }
    return arr.sort((a, b) => String(b.contractNo || '').localeCompare(String(a.contractNo || '')));
  }, [contracts, units, filter, statusFilter]);

  const remove = async (c: Contract) => {
    try {
      // a contract with recorded payments is never deleted — void the payments first
      const linked = await fetchPaymentsByContract(c.id);
      if (linked.length > 0) {
        toast(t('contractHasPayments'), 'error');
        return;
      }
      const ok = await confirmDialog(c.status === 'active' ? t('deleteResQ') : t('deleteTxQ'), true);
      if (!ok) return;
      await deleteAudited('contracts', c, `${c.contractNo || c.id} · ${c.tenantName || ''}`);
      setEditing(null);
      setViewing(null);
      toast(t('contractDeleted'), 'success');
      refresh('contracts');
    } catch (e) {
      toast('Delete failed: ' + (e as Error).message, 'error');
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[19px] font-extrabold text-ink">
          {t('nav_contracts')} <span className="text-[12px] font-semibold text-ink3 ms-1">{contracts.length} {t('contracts')}</span>
        </h1>
        <Button variant="primary" icon={<Plus size={15} />} onClick={() => setEditing('new')}>
          {t('newContract')}
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 bg-surface border border-line rounded-lg shadow-card p-3">
        <div className="relative flex-1 min-w-56">
          <Search size={14} className="absolute top-1/2 -translate-y-1/2 start-3 text-ink3 pointer-events-none" />
          <input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder={t('searchClientPh')}
            className="w-full h-9 ps-9 pe-3 bg-surface2 text-[13px] border border-line rounded-lg outline-none focus:border-accent placeholder:text-ink3"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-9 px-3 bg-surface2 text-[13px] border border-line rounded-lg cursor-pointer outline-none focus:border-accent"
        >
          <option value="all">{t('allStatuses')}</option>
          <option value="draft">{t('draft')}</option>
          <option value="active">{t('activeC')}</option>
          <option value="ended">{t('ended')}</option>
          <option value="cancelled">{t('cancelled')}</option>
        </select>
      </div>

      <TableWrap tall>
        <Table minWidth="1050px">
          <thead>
            <tr>
              <Th>{t('contractNo')}</Th>
              <Th>{t('unit')}</Th>
              <Th>{t('tenant')}</Th>
              <Th>{t('type')}</Th>
              <Th>{t('duration')}</Th>
              <Th right>{t('rentAmount')}</Th>
              <Th right>{t('deposit')}</Th>
              <Th>{t('status')}</Th>
              <Th width={155} center>{t('actions')}</Th>
            </tr>
          </thead>
          <tbody>
            {list.length === 0 ? (
              <tr>
                <Td colSpan={9}>
                  <div className="py-10 text-center text-[13px] text-ink2">{t('noData')}</div>
                </Td>
              </tr>
            ) : (
              list.map((c) => {
                const u = units.find((x) => x.id === c.unitId);
                const amt = c.type === 'long' ? Number(c.rent || 0) : Number(c.total || 0);
                return (
                  <tr key={c.id} className="hover:bg-surface2/60">
                    <Td mono><span className="font-bold text-accent">{c.contractNo || '—'}</span></Td>
                    <Td>
                      <span className="mono text-[12.5px] font-bold text-accent">{u ? unitCode(u) : '—'}</span>
                      <div className="text-[11.5px] text-ink2 max-w-52 truncate">{u ? unitAddress(u) : ''}</div>
                    </Td>
                    <Td>
                      <div className="font-semibold">{c.tenantName || '—'}</div>
                      {c.tenantPhone && <div className="mono text-[11.5px] text-ink2">{c.tenantPhone}</div>}
                    </Td>
                    <Td>{c.type === 'long' ? <Badge tone="blue">{t('longTerm').split(' (')[0]}</Badge> : <Badge tone="teal">{t('shortTerm').split(' (')[0]}</Badge>}</Td>
                    <Td mono>
                      <div className="text-[12px]">{fmtDate(c.dateFrom)} → {fmtDate(c.dateTo)}</div>
                      <div className="text-[11px] text-ink2">{contractDurationLabel(c, lang)}</div>
                    </Td>
                    <Td right mono>{fmtMoney(amt)}</Td>
                    <Td right mono>{c.deposit ? fmtMoney(c.deposit) : '—'}</Td>
                    <Td>
                      {c.status === 'active' ? <Badge tone="green">{t('activeC')}</Badge>
                        : c.status === 'draft' ? <Badge>{t('draft')}</Badge>
                        : c.status === 'ended' ? <Badge tone="blue">{t('ended')}</Badge>
                        : <Badge tone="red">{t('cancelled')}</Badge>}
                    </Td>
                    <Td>
                      <div className="flex items-center justify-center gap-0.5">
                        {c.type === 'long' && c.status === 'active' && (
                          <IconBtn title={t('endContractEarly')} onClick={() => setTerminating(c)}>
                            <CalendarX size={15} />
                          </IconBtn>
                        )}
                        <IconBtn title={t('seeDetails')} onClick={() => setViewing(c)}>
                          <ClipboardList size={15} />
                        </IconBtn>
                        <IconBtn title={t('printContract')} onClick={() => printContract(c)}>
                          <Printer size={15} />
                        </IconBtn>
                        <IconBtn title={t('edit')} onClick={() => setEditing(c)}>
                          <Pencil size={15} />
                        </IconBtn>
                        <IconBtn title={t('del')} danger onClick={() => remove(c)}>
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

      {editing && (
        <ContractForm
          key={editing === 'new' ? 'new' : editing.id}
          editing={editing}
          onClose={() => setEditing(null)}
          onSaved={() => refresh('contracts')}
        />
      )}

      {terminating && (
        <EarlyTerminationModal
          key={terminating.id}
          contract={terminating}
          onClose={() => setTerminating(null)}
          onDone={() => setTerminating(null)}
        />
      )}

      {viewing && (
        <ContractDetail
          key={viewing.id}
          contract={viewing}
          onClose={() => setViewing(null)}
          onEdit={() => {
            setEditing(viewing);
            setViewing(null);
          }}
          onDeleted={() => setViewing(null)}
        />
      )}
    </div>
  );
}
