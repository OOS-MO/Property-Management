import React, { useEffect, useState } from 'react';
import { CalendarX } from 'lucide-react';
import { Modal } from '../../components/ui/Modal';
import { Badge, EmptyState } from '../../components/ui/feedback';
import { Button, Divider } from '../../components/ui/primitives';
import { IconBtn, Table, TableWrap, Td, Th } from '../../components/ui/DataTable';
import { useDataStore } from '../../store/data';
import { useLangStore, t } from '../../lib/i18n';
import { toast } from '../../store/toast';
import { fmtDate, fmtMoney } from '../../lib/format';
import { amenityLabel, unitAddress, unitCode, unitAmenities } from '../../lib/codes';
import { markSchedulePaid, paidForContract, depositPaidForContract, scheduleTotal, commissionForPayment } from '../../lib/schedule';
import { fetchPaymentsByContract } from '../../services/queries';
import { catLabel } from '../../services/payments';
import { printContract } from '../../lib/print/contract';
import { contractClauses } from '../../lib/contractClauses';
import { printPaymentReceipt } from '../../lib/print/receipts';
import { PaymentForm } from '../payments/PaymentForm';
import { confirmDialog } from '../../components/ui/Confirm';
import { deleteAudited } from '../../services/audit';
import { EarlyTerminationModal } from './EarlyTerminationModal';
import type { Contract, Payment } from '../../types/models';

export function ContractDetail({
  contract,
  onClose,
  onEdit,
  onDeleted,
}: {
  contract: Contract;
  onClose: () => void;
  onEdit: () => void;
  onDeleted: () => void;
}) {
  const { units, clauseTemplates, refresh } = useDataStore();
  const lang = useLangStore((s) => s.lang);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [recording, setRecording] = useState(false);
  const [showClauses, setShowClauses] = useState(true);
  const [terminating, setTerminating] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let alive = true;
    fetchPaymentsByContract(contract.id).then((p) => {
      if (alive) setPayments(p.sort((a, b) => a.date.localeCompare(b.date)));
    });
    return () => {
      alive = false;
    };
  }, [contract.id, reloadKey]);

  const u = units.find((x) => x.id === contract.unitId);
  // snapshot first, legacy contracts fall back to the active templates
  const renderedClauses = contractClauses(contract, clauseTemplates, u);
  const sched = markSchedulePaid(contract, payments);
  const paid = paidForContract(contract.id, payments);
  const deposit = depositPaidForContract(contract.id, payments);
  const totalDue = contract.type === 'long' ? scheduleTotal(contract) : Number(contract.total || 0);
  const bal = totalDue - paid;
  const ams = u ? unitAmenities(u) : [];

  const remove = async () => {
    if (payments.some((p) => p.contractId === contract.id && !p.voided)) {
      toast(t('contractHasPayments'), 'error');
      return;
    }
    const ok = await confirmDialog(contract.status === 'active' ? t('deleteResQ') : t('deleteTxQ'), true);
    if (!ok) return;
    try {
      await deleteAudited('contracts', contract, `${contract.contractNo || contract.id} · ${contract.tenantName || ''}`);
      toast(t('contractDeleted'), 'success');
      onDeleted();
    } catch (e) {
      toast('Delete failed: ' + (e as Error).message, 'error');
    }
  };

  return (
    <>
      <Modal
        open
        onClose={onClose}
        size="xl"
        title={`${t('contractDetails')} — ${contract.contractNo || ''}`}
        footer={
          <>
            {contract.type === 'long' && contract.status === 'active' && (
              <Button variant="danger" size="sm" icon={<CalendarX size={14} />} onClick={() => setTerminating(true)}>
                {t('endContractEarly')}
              </Button>
            )}
            <Button variant="danger" size="sm" onClick={remove}>
              {t('del')}
            </Button>
            <Button variant="secondary" size="sm" onClick={() => printContract(contract, showClauses)}>
              {t('printContract')}
            </Button>
            <Button variant="secondary" size="sm" onClick={onClose}>
              {t('close')}
            </Button>
            <Button variant="primary" size="sm" onClick={onEdit}>
              {t('edit')}
            </Button>
          </>
        }
      >
        {/* unit header */}
        <div className="text-center mb-4">
          <div className="mono text-[24px] font-extrabold text-accent tracking-wide">{u ? unitCode(u) : '—'}</div>
          <div className="text-[12.5px] text-ink2 mt-1">{u ? unitAddress(u) : ''}</div>
          {ams.length > 0 && (
            <div className="mt-2">
              {ams.map((a) => (
                <span key={a} className="amenity-chip">{amenityLabel(a, lang)}</span>
              ))}
            </div>
          )}
        </div>

        {/* summary grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-3 text-[13px] mb-4">
          <div>
            <div className="text-[11.5px] font-semibold text-ink2">{t('tenant')}</div>
            <b>{contract.tenantName || '—'}</b>
            <div className="mono text-[11.5px] text-ink2">{contract.tenantPhone || ''}{contract.emergencyPhone ? ' · ' + contract.emergencyPhone : ''}</div>
          </div>
          <div>
            <div className="text-[11.5px] font-semibold text-ink2">{t('type')} / {t('status')}</div>
            <div className="flex gap-1.5">
              {contract.type === 'long' ? <Badge tone="blue">{t('longTerm').split(' (')[0]}</Badge> : <Badge tone="teal">{t('shortTerm').split(' (')[0]}</Badge>}
              {contract.status === 'active' ? <Badge tone="green">{t('activeC')}</Badge>
                : contract.status === 'draft' ? <Badge>{t('draft')}</Badge>
                : contract.status === 'ended' ? <Badge tone="blue">{t('ended')}</Badge>
                : <Badge tone="red">{t('cancelled')}</Badge>}
            </div>
          </div>
          <div>
            <div className="text-[11.5px] font-semibold text-ink2">{t('duration')}</div>
            <span className="mono text-[12.5px]">{fmtDate(contract.dateFrom)} → {fmtDate(contract.dateTo)}</span>
            {contract.endedEarly && contract.actualEndDate && (
              <div className="mt-1">
                <Badge tone="red">{t('endedEarlyL')}: {fmtDate(contract.actualEndDate)}</Badge>
              </div>
            )}
          </div>
          <div>
            <div className="text-[11.5px] font-semibold text-ink2">{t('rentAmount')}</div>
            <span className="mono text-[12.5px]">{fmtMoney(contract.type === 'long' ? contract.rent : contract.total)}{contract.type === 'long' ? '/' + t('monthly') : ''}</span>
          </div>
          <div>
            <div className="text-[11.5px] font-semibold text-ink2">{t('deposit')}</div>
            <span className="mono text-[12.5px]">{contract.deposit ? fmtMoney(contract.deposit) : '—'}</span>
          </div>
          <div>
            <div className="text-[11.5px] font-semibold text-ink2">{t('paymentDay')}</div>
            <span className="mono text-[12.5px]">{contract.type !== 'long' ? '—' : contract.paymentDay ? `${t('paymentDay')} ${contract.paymentDay}` : `${t('paymentDayStartL')} (${contract.dateFrom ? Number(contract.dateFrom.slice(8, 10)) : '—'})`}</span>
          </div>
          <div>
            <div className="text-[11.5px] font-semibold text-ink2">{t('totalLbl')}</div>
            <span className="mono text-[12.5px]">{fmtMoney(totalDue)}</span>
          </div>
          <div>
            <div className="text-[11.5px] font-semibold text-ink2">{t('totalPaidLbl')}</div>
            <span className="mono text-[12.5px] text-green">{fmtMoney(paid)}</span>
          </div>
          <div>
            <div className="text-[11.5px] font-semibold text-ink2">{t('depositHeldLbl')}</div>
            <span className="mono text-[12.5px] text-amber">{fmtMoney(deposit)}</span>
          </div>
          <div>
            <div className="text-[11.5px] font-semibold text-ink2">{t('balance')}</div>
            <span className={`mono text-[12.5px] font-bold ${bal > 0 ? 'text-red' : 'text-green'}`}>{fmtMoney(bal)}</span>
          </div>
        </div>

        {/* early termination reason */}
        {contract.endedEarly && (
          <div className="mb-4 text-[12.5px] border border-line rounded-lg bg-surface2 px-3 py-2.5">
            <b className="text-red">{t('endedEarlyL')}</b>
            {contract.actualEndDate ? <span className="mono"> · {fmtDate(contract.actualEndDate)}</span> : null}
            {contract.terminationReason ? <div className="text-ink2 mt-1">{contract.terminationReason}</div> : null}
          </div>
        )}

        {/* schedule */}
        <div className="flex items-center justify-between gap-3 mb-2">
          <div className="font-bold text-[13.5px]">{t('schedule')} ({sched.length})</div>
          <Button variant="primary" size="sm" onClick={() => setRecording(true)}>
            {t('recordPayment')}
          </Button>
        </div>
        {sched.length === 0 ? (
          <p className="text-[12.5px] text-ink2 pb-3">{t('noScheduleYet')}</p>
        ) : (
          <>
            <p className="text-[11.5px] text-ink3 mb-2">
              {t('invoicePostedNote')}
              {contract.activatedAt ? ` · ${t('activeC')}: ${fmtDate(contract.activatedAt)}` : ''}
            </p>
          <TableWrap className="!max-h-60 mb-4">
            <Table minWidth="520px">
              <thead>
                <tr>
                  <Th width={40}>#</Th>
                  <Th>{t('postingDate')}</Th>
                  <Th>{t('dueDate')}</Th>
                  <Th right>{t('amount')}</Th>
                  <Th right>{t('paid')}</Th>
                  <Th>{t('status')}</Th>
                </tr>
              </thead>
              <tbody>
                {sched.map((inst, ix) => (
                  <tr key={ix}>
                    <Td mono>{ix + 1}</Td>
                    <Td mono>{fmtDate(inst.postedAt || inst.dueDate)}</Td>
                    <Td mono>{fmtDate(inst.dueDate)}</Td>
                    <Td right mono>{fmtMoney(inst.amount)}</Td>
                    <Td right mono className="!text-green">{fmtMoney(inst.paidAmount)}</Td>
                    <Td>
                      {inst.status === 'paid' ? <Badge tone="green">{t('paid')}</Badge>
                        : inst.status === 'partial' ? <Badge tone="orange">{t('partial')}</Badge>
                        : inst.status === 'overdue' ? <Badge tone="red">{t('overdue')}</Badge>
                        : <Badge tone="amber">{t('unpaid')}</Badge>}
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </TableWrap>
          </>
        )}

        {/* payment history */}
        <div className="font-bold text-[13.5px] mb-2">{t('paymentHistory')}</div>
        {payments.length === 0 ? (
          <p className="text-[12.5px] text-ink3">—</p>
        ) : (
          <TableWrap className="!max-h-56">
            <Table minWidth="620px">
              <thead>
                <tr>
                  <Th>{t('date')}</Th>
                  <Th>{t('receiptN')}</Th>
                  <Th>{t('category')}</Th>
                  <Th>{t('method')}</Th>
                  <Th right>{t('amount')}</Th>
                  <Th width={50} center>{t('print')}</Th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p.id}>
                    <Td mono>{fmtDate(p.date)}</Td>
                    <Td mono><span className="text-[12px]">{p.receiptNo || '—'}</span></Td>
                    <Td>
                      {p.type === 'income' ? <Badge tone="green">{catLabel(p.category || 'Rent', t)}</Badge>
                        : p.type === 'expense' ? <Badge tone="red">{catLabel(p.category || 'Expense', t)}</Badge>
                        : <Badge tone="amber">{t('payoutToOwner')}</Badge>}
                    </Td>
                    <Td>{p.method || '—'}</Td>
                    <Td right mono className={p.type === 'income' ? '!text-green' : '!text-red'}>
                      {p.type === 'income' ? '+' : '-'}{fmtMoney(p.amount)}
                    </Td>
                    <Td center>
                      <IconBtn title={t('print')} onClick={() => printPaymentReceipt(p.id)}>
                        <span className="text-[11px] font-bold">PDF</span>
                      </IconBtn>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </TableWrap>
        )}

        {/* clauses — snapshot (or active templates for legacy contracts) */}
        {renderedClauses.length > 0 && (
          <>
            <Divider />
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <div className="font-bold text-[13.5px]">{t('clauses')}</div>
              <label className="flex items-center gap-2 text-[12px] font-semibold text-ink2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showClauses}
                  onChange={(e) => setShowClauses(e.target.checked)}
                  className="w-4 h-4 accent-[var(--accent)]"
                />
                {showClauses ? t('clausesOn') : t('clausesOff')}
              </label>
            </div>
            {showClauses && (
              <div className="flex flex-col gap-2">
                {renderedClauses.map((cl, i) => (
                  <div key={i} className={`clause-box ${cl.locked ? 'locked' : ''}`}>
                    <div className="clause-head">
                      <div className="clause-title" dir="auto">{cl.title}</div>
                      <Badge tone={cl.locked ? 'orange' : 'green'}>{cl.locked ? t('clauseLockedTag') : t('editable')}</Badge>
                    </div>
                    <div className="text-[12.5px] leading-relaxed">
                      {cl.lines.length === 0 ? (
                        <span className="text-ink3">—</span>
                      ) : (
                        cl.lines.map((line, li) => (
                          <p key={li} dir="auto" className="whitespace-pre-wrap text-start">{line}</p>
                        ))
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
        {renderedClauses.length === 0 && sched.length === 0 && payments.length === 0 && <EmptyState text={t('noData')} />}
      </Modal>

      {terminating && (
        <EarlyTerminationModal
          contract={contract}
          onClose={() => setTerminating(false)}
          onDone={() => {
            setTerminating(false);
            onClose();
          }}
        />
      )}

      {recording && (
        <PaymentForm
          key={'record-' + reloadKey}
          prefill={{ contractId: contract.id }}
          onClose={() => setRecording(false)}
          onSaved={() => {
            setRecording(false);
            setReloadKey((k) => k + 1);
            refresh('contracts');
          }}
        />
      )}
    </>
  );
}
