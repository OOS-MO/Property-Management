import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileDown, FileText, HandCoins, RotateCcw, ArrowRightLeft, Wrench, RefreshCw } from 'lucide-react';
import { useDataStore } from '../../store/data';
import { useSettingsStore } from '../../store/settings';
import { useAuthStore } from '../../store/auth';
import { useLangStore, t } from '../../lib/i18n';
import { toast } from '../../store/toast';
import { fmtDate, fmtWhole as fmtMoney, todayISO } from '../../lib/format';
import { unitCode } from '../../lib/codes';
import { fetchPaymentsInRange } from '../../services/queries';
import {
  createPayment,
  PaymentValidationError,
  DEPOSIT_RECEIPT_CAT,
  DEPOSIT_REFUND_CAT,
  DEPOSIT_APPLIED_CAT,
  DEPOSIT_TRANSFER_CAT,
  NON_CASH_METHOD,
  type PaymentDraft,
} from '../../services/payments';
import { fsUpdate } from '../../services/firestore';
import { invalidatePaymentsCache } from '../../store/paymentsCache';
import { Badge, EmptyState, StatCard } from '../../components/ui/feedback';
import { Button, Field, FormRow, Input, Select, Textarea } from '../../components/ui/primitives';
import { IconBtn, Table, TableWrap, Td, Th } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import type { AuthUser } from '../../store/auth';
import type { Contract, Payment } from '../../types/models';

/* ============================================================
   SECURITY DEPOSIT REPORT — custody & settlement accounting.
   Deposits stay a HELD LIABILITY (never revenue):
     · CR  deposit collected & held by the Office (+ office cash receipt)
     · DR  refund to tenant (cash out)
     · DR  custody transfer Office → Owner (owner now holds the deposit)
     · DR  applied to damages / arrears (non-cash adjustment)
   Balance = CR − DR per contract, with custody & status tracking.
   Excel (.xlsx) export of the summary + full movement ledger.
   ============================================================ */

type DepositStatus = 'held' | 'partially_settled' | 'refunded' | 'transferred' | 'applied' | 'settled';
type DepositAction = 'receipt' | 'refund' | 'transfer' | 'apply';

interface DepositMovementRow {
  date: string;
  receipt: string;
  contractNo: string;
  tenant: string;
  desc: string;
  dr: number;
  cr: number;
}

interface DepositRow {
  contract: Contract;
  unitCode: string;
  tenantName: string;
  receipts: number; // CR
  refunded: number; // DR
  transferred: number; // DR
  applied: number; // DR
  dr: number;
  balance: number;
  custody: 'office' | 'owner';
  status: DepositStatus;
  lastMovement: string | null;
  movements: DepositMovementRow[];
}

function classify(r: Omit<DepositRow, 'status'>): DepositStatus {
  const dr = r.dr;
  const bal = r.balance;
  if (bal <= 0.005) {
    if (r.refunded > 0 && r.transferred === 0 && r.applied === 0) return 'refunded';
    if (r.transferred > 0 && r.refunded === 0 && r.applied === 0) return 'transferred';
    if (r.applied > 0 && r.refunded === 0 && r.transferred === 0) return 'applied';
    return 'settled';
  }
  if (dr > 0) return 'partially_settled';
  return 'held';
}

export function DepositReport() {
  const { contracts, units, refresh } = useDataStore();
  const settings = useSettingsStore((s) => s.settings);
  const currentUser = useAuthStore((s) => s.currentUser);
  const lang = useLangStore((s) => s.lang);
  const navigate = useNavigate();

  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('');
  const [action, setAction] = useState<{ kind: DepositAction; row: DepositRow } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      // deposit ledger: read every payment (single bounded query)
      setPayments(await fetchPaymentsInRange(undefined, undefined, 5000));
    } catch (e) {
      toast('Load failed: ' + (e as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const rows: DepositRow[] = useMemo(() => {
    const out: DepositRow[] = [];
    contracts.forEach((c) => {
      if (c.status === 'cancelled') return;
      const unit = units.find((u) => u.id === c.unitId);
      const movs: DepositMovementRow[] = [];
      let receipts = 0;
      let refunded = 0;
      let transferred = 0;
      let applied = 0;
      let lastMovement: string | null = null;

      payments.forEach((p) => {
        if (p.contractId !== c.id) return;
        const cat = p.category || '';
        const amt = Number(p.amount || 0);
        if (p.type === 'income' && cat === DEPOSIT_RECEIPT_CAT) {
          receipts += amt;
          movs.push({ date: p.date, receipt: p.receiptNo || '', contractNo: c.contractNo || '', tenant: c.tenantName || '', desc: `${t('depositI')} · ${t('custodyL')}: ${t('payerOffice')}`, dr: 0, cr: amt });
        } else if (p.type === 'expense' && cat === DEPOSIT_REFUND_CAT) {
          refunded += amt;
          movs.push({ date: p.date, receipt: p.receiptNo || '', contractNo: c.contractNo || '', tenant: c.tenantName || '', desc: t('depositRefundL'), dr: amt, cr: 0 });
        } else if (p.type === 'owner_share' && cat === DEPOSIT_TRANSFER_CAT) {
          transferred += amt;
          movs.push({ date: p.date, receipt: p.receiptNo || '', contractNo: c.contractNo || '', tenant: c.tenantName || '', desc: t('depositTransferL'), dr: amt, cr: 0 });
        } else if (p.type === 'expense' && cat === DEPOSIT_APPLIED_CAT) {
          applied += amt;
          movs.push({ date: p.date, receipt: p.receiptNo || '', contractNo: c.contractNo || '', tenant: c.tenantName || '', desc: `${t('depositAppliedL')}${p.notes ? ' — ' + p.notes : ''}`, dr: amt, cr: 0 });
        } else {
          return;
        }
        if (!lastMovement || p.date > lastMovement) lastMovement = p.date;
      });

      // only show contracts that expect a deposit or have any deposit movement
      if (Number(c.deposit || 0) <= 0 && movs.length === 0) return;

      const dr = refunded + transferred + applied;
      const base = {
        contract: c,
        unitCode: unit ? unitCode(unit) : '—',
        tenantName: c.tenantName || '—',
        receipts,
        refunded,
        transferred,
        applied,
        dr,
        balance: receipts - dr,
        custody: (c.depositCustody === 'owner' || transferred > 0 ? 'owner' : 'office') as 'office' | 'owner',
        lastMovement,
        movements: movs.sort((a, b) => a.date.localeCompare(b.date)),
      };
      out.push({ ...base, status: classify(base) });
    });
    return out.sort((a, b) => b.balance - a.balance || a.unitCode.localeCompare(b.unitCode));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contracts, units, payments, lang, t]);

  const filtered = useMemo(() => {
    const f = filter.toLowerCase().trim();
    if (!f) return rows;
    return rows.filter((r) => (r.unitCode + ' ' + r.tenantName + ' ' + (r.contract.contractNo || '')).toLowerCase().includes(f));
  }, [rows, filter]);

  const totals = useMemo(() => {
    let heldByOffice = 0;
    let withOwner = 0;
    let refundedTotal = 0;
    let appliedTotal = 0;
    let collected = 0;
    rows.forEach((r) => {
      collected += r.receipts;
      refundedTotal += r.refunded;
      appliedTotal += r.applied;
      if (r.custody === 'owner') withOwner += Math.max(0, r.balance);
      else heldByOffice += Math.max(0, r.balance);
    });
    return { heldByOffice, withOwner, refundedTotal, appliedTotal, collected };
  }, [rows]);

  const exportExcel = async () => {
    try {
      const XLSX = await import('xlsx');
      const currency = settings.currency || 'EGP';
      const summary = rows.map((r) => ({
        'Contract No': r.contract.contractNo || '',
        Tenant: r.tenantName,
        Unit: r.unitCode,
        [`Deposit (${currency})`]: Number(r.contract.deposit || 0),
        'CR (Collected)': r.receipts,
        'DR (Refund)': r.refunded,
        'DR (Transfer to Owner)': r.transferred,
        'DR (Applied to Damages/Arrears)': r.applied,
        'Balance (CR - DR)': r.balance,
        Custody: r.custody === 'owner' ? t('payerOwner') : t('payerOffice'),
        Status: statusLabel(r.status),
        'Last Movement': r.lastMovement || '',
      }));
      const ledger = rows.flatMap((r) =>
        r.movements.map((m) => ({
          'Contract No': m.contractNo,
          Tenant: m.tenant,
          Date: m.date,
          'Receipt #': m.receipt,
          Movement: m.desc,
          DR: m.dr,
          CR: m.cr,
        })),
      );
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summary), 'Deposits');
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(ledger.length ? ledger : [{ 'Contract No': '', Tenant: '', Date: '', 'Receipt #': '', Movement: '', DR: '', CR: '' }]), 'Deposit Ledger');
      XLSX.writeFile(wb, `deposit_report_${todayISO()}.xlsx`);
      toast('Excel file downloaded', 'success');
    } catch (e) {
      toast('Excel export failed: ' + (e as Error).message, 'error');
    }
  };

  const onActionSaved = () => {
    setAction(null);
    invalidatePaymentsCache();
    void load();
    void refresh('contracts');
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="font-bold text-[15px]">{t('depositReportL')} ({rows.length})</div>
          <div className="text-[11.5px] text-ink3 mt-0.5">{t('depositLiabilityNote')}</div>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" icon={<RefreshCw size={14} />} onClick={load}>
            {t('reset')}
          </Button>
          <Button variant="secondary" size="sm" icon={<FileDown size={14} />} onClick={exportExcel}>
            {t('exportExcel')} (.xlsx)
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-3 bg-surface border border-line rounded-lg shadow-card p-3">
        <div className="relative flex-1 min-w-56">
          <input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder={t('searchAging')}
            className="w-full h-9 px-3 bg-surface2 text-[13px] border border-line rounded-lg outline-none focus:border-accent placeholder:text-ink3"
          />
        </div>
        <span className="text-[11.5px] text-ink3">{t('officeAccountL')} · DR/CR</span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3">
        <StatCard tone="green" label={`${t('depositI')} · CR`} value={fmtMoney(totals.collected)} sub={t('depositI')} />
        <StatCard tone="blue" label={`${t('statusHeldL')} · ${t('payerOffice')}`} value={fmtMoney(totals.heldByOffice)} sub={t('depositLiabilityNote')} />
        <StatCard tone="amber" label={`${t('statusHeldL')} · ${t('payerOwner')}`} value={fmtMoney(totals.withOwner)} sub={t('depositTransferNote')} />
        <StatCard tone="red" label={t('statusRefundedL')} value={fmtMoney(totals.refundedTotal)} />
        <StatCard tone="purple" label={t('statusAppliedL')} value={fmtMoney(totals.appliedTotal)} sub={t('damagesAppliedNote')} />
      </div>

      <div className="bg-surface border border-line rounded-lg shadow-card p-4">
        {filtered.length === 0 ? (
          <EmptyState text={loading ? t('loading') : t('noDeposits')} />
        ) : (
          <TableWrap className="!max-h-none">
            <Table minWidth="1180px">
              <thead>
                <tr>
                  <Th>{t('contractNo')}</Th>
                  <Th>{t('tenant')}</Th>
                  <Th>{t('unit')}</Th>
                  <Th right>{t('crL')}</Th>
                  <Th right>{t('drL')}</Th>
                  <Th right>{t('balanceRunning')}</Th>
                  <Th center>{t('custodyL')}</Th>
                  <Th center>{t('status')}</Th>
                  <Th>{t('lastMovementL')}</Th>
                  <Th width={190} center>{t('actions')}</Th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr key={r.contract.id}>
                    <Td mono><span className="text-[12px] font-bold text-accent">{r.contract.contractNo || '—'}</span></Td>
                    <Td>{r.tenantName}</Td>
                    <Td><span className="mono text-[12.5px] font-bold text-accent">{r.unitCode}</span></Td>
                    <Td right mono className="!text-green font-bold">{r.receipts > 0 ? fmtMoney(r.receipts) : '—'}</Td>
                    <Td right mono className="!text-red font-bold">{r.dr > 0 ? fmtMoney(r.dr) : '—'}</Td>
                    <Td right mono className="font-bold">{r.balance > 0 ? fmtMoney(r.balance) : '—'}</Td>
                    <Td center>
                      <Badge tone={r.custody === 'owner' ? 'amber' : 'blue'}>{r.custody === 'owner' ? t('payerOwner') : t('payerOffice')}</Badge>
                    </Td>
                    <Td center>
                      <StatusBadge status={r.status} />
                    </Td>
                    <Td mono><span className="text-[12px]">{r.lastMovement ? fmtDate(r.lastMovement) : '—'}</span></Td>
                    <Td>
                      <div className="flex items-center justify-center gap-0.5">
                        <IconBtn title={t('viewStatementL')} onClick={() => navigate(`/tenant_statement?tenant=${encodeURIComponent(r.tenantName)}`)}>
                          <FileText size={15} />
                        </IconBtn>
                        <IconBtn title={t('recordDepositL')} onClick={() => setAction({ kind: 'receipt', row: r })}>
                          <HandCoins size={15} />
                        </IconBtn>
                        <IconBtn title={t('recordRefundL')} onClick={() => setAction({ kind: 'refund', row: r })}>
                          <RotateCcw size={15} />
                        </IconBtn>
                        <IconBtn title={t('transferToOwnerL')} onClick={() => setAction({ kind: 'transfer', row: r })}>
                          <ArrowRightLeft size={15} />
                        </IconBtn>
                        <IconBtn title={t('applyToDamagesL')} onClick={() => setAction({ kind: 'apply', row: r })}>
                          <Wrench size={15} />
                        </IconBtn>
                      </div>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </TableWrap>
        )}
      </div>

      {action && (
        <DepositActionModal
          key={action.kind + action.row.contract.id}
          action={action.kind}
          row={action.row}
          methods={settings.paymentMethods?.length ? settings.paymentMethods : ['Cash', 'Bank Transfer', 'InstaPay', 'Vodafone Cash', 'Card']}
          onClose={() => setAction(null)}
          onSaved={onActionSaved}
          currentUser={currentUser}
        />
      )}
    </div>
  );
}

function statusLabel(s: DepositStatus): string {
  switch (s) {
    case 'held': return t('statusHeldL');
    case 'partially_settled': return t('statusPartialL');
    case 'refunded': return t('statusRefundedL');
    case 'transferred': return t('statusTransferredL');
    case 'applied': return t('statusAppliedL');
    default: return t('settled');
  }
}

function StatusBadge({ status }: { status: DepositStatus }) {
  const tone = status === 'held' ? 'green' : status === 'partially_settled' ? 'amber' : status === 'refunded' ? 'blue' : status === 'transferred' ? 'indigo' : status === 'applied' ? 'purple' : 'gray';
  return <Badge tone={tone as 'green'}>{statusLabel(status)}</Badge>;
}

/* ---------------- action modal (receipt / refund / transfer / apply) ---------------- */

function DepositActionModal({
  action,
  row,
  methods,
  onClose,
  onSaved,
  currentUser,
}: {
  action: DepositAction;
  row: DepositRow;
  methods: string[];
  onClose: () => void;
  onSaved: () => void;
  currentUser: AuthUser | null;
}) {
  const isNonCash = action === 'apply';
  const suggested = action === 'receipt'
    ? Math.max(0, Number(row.contract.deposit || 0) - row.receipts)
    : Math.max(0, row.balance);
  const [amount, setAmount] = useState(String(suggested || ''));
  const [date, setDate] = useState(todayISO());
  const [method, setMethod] = useState(methods[0] || 'Cash');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);

  const title =
    action === 'receipt' ? t('recordDepositL')
    : action === 'refund' ? t('recordRefundL')
    : action === 'transfer' ? t('transferToOwnerL')
    : t('applyToDamagesL');

  const hint =
    action === 'receipt' ? `${t('depositI')} · CR → ${t('payerOffice')} · ${t('statusHeldL')}`
    : action === 'refund' ? `${t('depositRefundL')} · DR · ${t('availableDepositL')}: ${fmtMoney(Math.max(0, row.balance))}`
    : action === 'transfer' ? t('depositTransferNote')
    : t('damagesAppliedNote');

  const save = async () => {
    const amt = Number(amount) || 0;
    if (amt <= 0) {
      toast(t('amountRequired'), 'error');
      return;
    }
    if (action !== 'receipt' && amt > row.balance + 0.005) {
      toast(t('refundAmountExceeds'), 'error');
      return;
    }
    setBusy(true);
    try {
      const base = {
        date,
        amount: amt,
        method: isNonCash ? NON_CASH_METHOD : method,
        notes: notes.trim(),
        contractId: row.contract.id,
        unitId: row.contract.unitId,
        clientId: row.contract.clientId || null,
      };
      let draft: PaymentDraft;
      if (action === 'receipt') {
        draft = { ...base, type: 'income', category: DEPOSIT_RECEIPT_CAT };
      } else if (action === 'refund') {
        draft = { ...base, type: 'expense', category: DEPOSIT_REFUND_CAT, payer: 'office' };
      } else if (action === 'transfer') {
        const unit = useDataStore.getState().units.find((u) => u.id === row.contract.unitId);
        draft = { ...base, type: 'owner_share', category: DEPOSIT_TRANSFER_CAT, ownerName: unit?.ownerName || unit?.owner || '' };
      } else {
        draft = { ...base, type: 'expense', category: DEPOSIT_APPLIED_CAT, payer: '' };
      }
      await createPayment(draft, currentUser);
      if (action === 'transfer') {
        // custody moves from the Office to the Owner
        await fsUpdate('contracts', row.contract.id, { depositCustody: 'owner' });
      }
      toast(t('paymentSaved'), 'success');
      onSaved();
    } catch (err) {
      if (err instanceof PaymentValidationError) toast(t(err.i18nKey), 'error');
      else toast('Save failed: ' + (err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={`${title} — ${row.contract.contractNo || ''} · ${row.tenantName}`}
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button variant="primary" size="sm" disabled={busy} onClick={save}>
            {t('save')}
          </Button>
        </>
      }
    >
      <div className="text-[12px] text-ink2 mb-3 leading-relaxed">{hint}</div>
      <FormRow>
        <Field label={`${t('amount')} *`}>
          <Input type="number" step="0.01" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus />
        </Field>
        <Field label={`${t('date')} *`}>
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
      </FormRow>
      {!isNonCash && (
        <Field label={`${t('transferMethod')} *`}>
          <Select value={method} onChange={(e) => setMethod(e.target.value)}>
            {methods.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </Select>
        </Field>
      )}
      {isNonCash && (
        <Field label={t('terminationReason')}>
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} className="!min-h-[60px]" placeholder={`${t('applyToDamagesL')}…`} />
        </Field>
      )}
      {!isNonCash && (
        <Field label={t('notes')}>
          <Input value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
      )}
    </Modal>
  );
}
