import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Pencil, Trash2, Search, History, Phone, Mail } from 'lucide-react';
import { useDataStore } from '../../store/data';
import { usePaymentsCache } from '../../store/paymentsCache';
import { useLangStore, t } from '../../lib/i18n';
import { toast } from '../../store/toast';
import { fmtDate, fmtMoney, todayISO } from '../../lib/format';
import { unitCode } from '../../lib/codes';
import { clientContracts, clientReport, type ClientReportRow } from '../../lib/analytics';
import { deleteAudited } from '../../services/audit';
import { confirmDialog } from '../../components/ui/Confirm';
import { Badge, EmptyState } from '../../components/ui/feedback';
import { Button } from '../../components/ui/primitives';
import { IconBtn, Table, TableWrap, Td, Th } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { ClientForm } from './ClientForm';
import type { Client, Payment } from '../../types/models';

/* ============================================================
   CLIENTS DIRECTORY — search by typing, contract / reservation
   counts, paid and outstanding per client (same aging engine as
   the Reports tab). Client history opens contracts & payments.
   ============================================================ */

export function ClientsPage() {
  const { clients, contracts, reservations, units, refresh } = useDataStore();
  const lang = useLangStore((s) => s.lang);
  const navigate = useNavigate();
  const today = todayISO();
  const ensure = usePaymentsCache((s) => s.ensure);

  const [filter, setFilter] = useState('');
  const [editing, setEditing] = useState<Client | 'new' | null>(null);
  const [viewing, setViewing] = useState<ClientReportRow | null>(null);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    ensure(today)
      .then((entry) => {
        if (alive) setPayments(entry.payments);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [ensure, today]);

  const rows = useMemo(
    () => clientReport(clients, contracts, reservations, payments, units, { from: '', to: today }),
    [clients, contracts, reservations, payments, units, today],
  );

  const list = useMemo(() => {
    const f = filter.toLowerCase().trim();
    if (!f) return rows;
    return rows.filter(
      (r) =>
        (r.client.clientCode || '').toLowerCase().includes(f) ||
        (r.client.name || '').toLowerCase().includes(f) ||
        (r.client.phone || '').toLowerCase().includes(f) ||
        (r.client.email || '').toLowerCase().includes(f) ||
        (r.client.idNumber || '').toLowerCase().includes(f),
    );
  }, [rows, filter]);

  const remove = async (client: Client) => {
    const hasLinks =
      reservations.some((r) => r.clientId === client.id) ||
      contracts.some((c) => c.clientId === client.id) ||
      payments.some((p) => p.clientId === client.id);
    if (hasLinks) {
      toast(t('clientHasHistory'), 'error');
      return;
    }
    const ok = await confirmDialog(t('deleteClientQ'), true);
    if (!ok) return;
    try {
      await deleteAudited('clients', client, `${client.clientCode || client.id} · ${client.name || ''}`);
      setEditing(null);
      setViewing(null);
      toast(t('clientDeleted'), 'success');
      refresh('clients');
    } catch (e) {
      toast('Delete failed: ' + (e as Error).message, 'error');
    }
  };

  const historyContracts = useMemo(
    () => (viewing ? clientContracts(viewing.client, contracts) : []),
    [viewing, contracts],
  );
  const historyReservations = useMemo(
    () => (viewing ? reservations.filter((r) => r.clientId === viewing.client.id) : []),
    [viewing, reservations],
  );
  const historyPayments = useMemo(() => {
    if (!viewing) return [];
    const csIds = new Set(historyContracts.map((c) => c.id));
    const rsIds = new Set(historyReservations.map((r) => r.id));
    return payments
      .filter(
        (p) =>
          p.clientId === viewing.client.id ||
          (p.contractId && csIds.has(p.contractId)) ||
          (p.reservationId && rsIds.has(p.reservationId)),
      )
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [viewing, historyContracts, historyReservations, payments]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[19px] font-extrabold text-ink">
          {t('clientDirectory')} <span className="text-[12px] font-semibold text-ink3 ms-1">{clients.length} {t('clientsCount')}</span>
        </h1>
        <Button variant="primary" icon={<Plus size={15} />} onClick={() => setEditing('new')}>
          {t('addClient')}
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 bg-surface border border-line rounded-lg shadow-card p-3">
        <div className="relative flex-1 min-w-56">
          <Search size={14} className="absolute top-1/2 -translate-y-1/2 start-3 text-ink3 pointer-events-none" />
          <input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder={t('searchClients')}
            className="w-full h-9 ps-9 pe-3 bg-surface2 text-[13px] border border-line rounded-lg outline-none focus:border-accent placeholder:text-ink3"
          />
        </div>
        <span className="text-[12px] text-ink2 px-1">{t('totalPaid')} / {t('outstanding')}</span>
      </div>

      <TableWrap className="!max-h-none">
        <Table minWidth="960px">
          <thead>
            <tr>
              <Th>{t('clientID')}</Th>
              <Th>{t('fullName')}</Th>
              <Th>{t('phone')}</Th>
              <Th>{t('email')}</Th>
              <Th center>{t('contractsC')}</Th>
              <Th center>{t('resCountLbl')}</Th>
              <Th right>{t('totalSpentC')}</Th>
              <Th right>{t('outstanding')}</Th>
              <Th>{t('actions')}</Th>
            </tr>
          </thead>
          <tbody>
            {list.length === 0 ? (
              <tr>
                <Td colSpan={9}>
                  <EmptyState text={loading ? t('loading') : clients.length === 0 ? t('noClients') : t('noData')} />
                </Td>
              </tr>
            ) : (
              list.map((r) => (
                <tr key={r.client.id}>
                  <Td mono>
                    <span className="text-[12.5px] font-bold text-accent">{r.client.clientCode || '—'}</span>
                  </Td>
                  <Td>
                    <b>{r.client.name}</b>
                    {r.client.notes ? <div className="text-[11px] text-ink3 max-w-56 truncate">{r.client.notes}</div> : null}
                  </Td>
                  <Td mono>
                    <span className="text-[12px]">{r.client.phone || '—'}</span>
                  </Td>
                  <Td>
                    <span className="text-[12px]">{r.client.email || '—'}</span>
                  </Td>
                  <Td center>{r.contracts}</Td>
                  <Td center>{r.reservations}</Td>
                  <Td right mono className="!text-green font-bold">
                    {fmtMoney(r.paid)}
                  </Td>
                  <Td right mono className={r.outstanding > 0 ? '!text-red font-bold' : '!text-green font-bold'}>
                    {fmtMoney(r.outstanding)}
                  </Td>
                  <Td>
                    <div className="flex items-center gap-1">
                      <IconBtn title={t('clientHistory')} onClick={() => setViewing(r)}>
                        <History size={14} />
                      </IconBtn>
                      <IconBtn title={t('edit')} onClick={() => setEditing(r.client)}>
                        <Pencil size={14} />
                      </IconBtn>
                      <IconBtn title={t('del')} danger onClick={() => remove(r.client)}>
                        <Trash2 size={14} />
                      </IconBtn>
                    </div>
                  </Td>
                </tr>
              ))
            )}
          </tbody>
        </Table>
      </TableWrap>

      {editing && (
        <ClientForm
          editing={editing}
          onClose={() => setEditing(null)}
          onSaved={(id) => {
            const c = clients.find((x) => x.id === id);
            if (c) setViewing({ client: c, contracts: 0, reservations: 0, booked: 0, paid: 0, commission: 0, outstanding: 0 });
          }}
        />
      )}

      {viewing && (
        <Modal open onClose={() => setViewing(null)} size="lg" title={`${t('clientHistory')} · ${viewing.client.name}`}>
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-surface2 border border-line rounded-lg p-3">
                <div className="text-[11px] font-semibold text-ink2">{t('clientID')}</div>
                <div className="mono text-[14px] font-bold text-accent mt-1">{viewing.client.clientCode || '—'}</div>
              </div>
              <div className="bg-surface2 border border-line rounded-lg p-3">
                <div className="text-[11px] font-semibold text-ink2">{t('phone')}</div>
                <div className="mono text-[13px] mt-1 flex items-center gap-1">
                  <Phone size={12} className="text-ink3" />
                  {viewing.client.phone || '—'}
                </div>
              </div>
              <div className="bg-surface2 border border-line rounded-lg p-3">
                <div className="text-[11px] font-semibold text-ink2">{t('email')}</div>
                <div className="text-[12px] mt-1 flex items-center gap-1 truncate">
                  <Mail size={12} className="text-ink3 shrink-0" />
                  <span className="truncate">{viewing.client.email || '—'}</span>
                </div>
              </div>
              <div className="bg-surface2 border border-line rounded-lg p-3">
                <div className="text-[11px] font-semibold text-ink2">{t('idPassport')}</div>
                <div className="mono text-[13px] mt-1">{viewing.client.idNumber || '—'}</div>
              </div>
            </div>

            <div>
              <div className="font-bold text-[13.5px] mb-2">{t('contracts')} ({historyContracts.length})</div>
              {historyContracts.length === 0 ? (
                <EmptyState text={t('noData')} />
              ) : (
                <Table minWidth="620px">
                  <thead>
                    <tr>
                      <Th>{t('contractNo')}</Th>
                      <Th>{t('unit')}</Th>
                      <Th>{t('period')}</Th>
                      <Th right>{t('rentAmount')}</Th>
                      <Th>{t('status')}</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {historyContracts.map((c) => {
                      const u = units.find((x) => x.id === c.unitId);
                      return (
                        <tr
                          key={c.id}
                          className="cursor-pointer hover:bg-surface2"
                          onClick={() => navigate(`/contracts?contract=${c.id}`)}
                        >
                          <Td mono>
                            <span className="text-[12.5px] font-bold text-accent">{c.contractNo || '—'}</span>
                          </Td>
                          <Td>
                            <span className="mono text-[12.5px] font-bold">{u ? unitCode(u) : '—'}</span>
                          </Td>
                          <Td mono>
                            <span className="text-[12px]">{fmtDate(c.dateFrom)} → {fmtDate(c.dateTo)}</span>
                          </Td>
                          <Td right mono>{fmtMoney(c.type === 'long' ? c.rent : c.total)}</Td>
                          <Td>
                            <Badge tone={c.status === 'active' ? 'green' : c.status === 'draft' ? 'gray' : 'amber'}>
                              {c.status === 'active' ? t('activeC') : c.status === 'draft' ? t('draft') : c.status === 'ended' ? t('ended') : t('cancelled')}
                            </Badge>
                          </Td>
                        </tr>
                      );
                    })}
                  </tbody>
                </Table>
              )}
            </div>

            <div>
              <div className="font-bold text-[13.5px] mb-2">{t('resCountLbl')} ({historyReservations.length})</div>
              {historyReservations.length === 0 ? (
                <EmptyState text={t('noData')} />
              ) : (
                <Table minWidth="620px">
                  <thead>
                    <tr>
                      <Th>{t('unit')}</Th>
                      <Th>{t('checkIn')}</Th>
                      <Th>{t('checkOut')}</Th>
                      <Th right>{t('totalLbl')}</Th>
                      <Th>{t('status')}</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {historyReservations.map((r) => {
                      const u = units.find((x) => x.id === r.unitId);
                      return (
                        <tr key={r.id}>
                          <Td>
                            <span className="mono text-[12.5px] font-bold">{u ? unitCode(u) : '—'}</span>
                          </Td>
                          <Td mono>{fmtDate(r.checkIn)}</Td>
                          <Td mono>{fmtDate(r.checkOut)}</Td>
                          <Td right mono>{fmtMoney(r.total)}</Td>
                          <Td>
                            <Badge tone={r.status === 'cancelled' ? 'red' : r.status === 'confirmed' ? 'green' : 'amber'}>
                              {r.status === 'confirmed' ? t('confirmed') : r.status === 'tentative' ? t('tentative') : r.status === 'completed' ? t('completed') : t('cancelledLbl')}
                            </Badge>
                          </Td>
                        </tr>
                      );
                    })}
                  </tbody>
                </Table>
              )}
            </div>

            <div>
              <div className="font-bold text-[13.5px] mb-2">{t('paymentHistory')} ({historyPayments.length})</div>
              {historyPayments.length === 0 ? (
                <EmptyState text={t('noPayments')} />
              ) : (
                <Table minWidth="620px">
                  <thead>
                    <tr>
                      <Th>{t('date')}</Th>
                      <Th>{t('receiptN')}</Th>
                      <Th>{t('type')}</Th>
                      <Th>{t('method')}</Th>
                      <Th right>{t('amount')}</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {historyPayments.map((p) => (
                      <tr key={p.id}>
                        <Td mono>{fmtDate(p.date)}</Td>
                        <Td mono>
                          <span className="text-[12px] font-semibold">{p.receiptNo || '—'}</span>
                        </Td>
                        <Td>
                          <Badge tone={p.type === 'income' ? 'green' : p.type === 'expense' ? 'red' : 'amber'}>
                            {p.type === 'income' ? t('incomeT') : p.type === 'expense' ? t('expense') : t('payoutToOwner')}
                          </Badge>
                        </Td>
                        <Td>{p.method || '—'}</Td>
                        <Td right mono className={p.type === 'income' ? '!text-green font-bold' : '!text-red font-bold'}>
                          {p.type === 'income' ? '+' : '−'}
                          {fmtMoney(p.amount)}
                        </Td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
