import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Printer, Pencil, Ban, Search, FileDown, TrendingDown, TrendingUp } from 'lucide-react';
import { useDataStore } from '../../store/data';
import { useAuthStore } from '../../store/auth';
import { useSettingsStore } from '../../store/settings';
import { useLangStore, t } from '../../lib/i18n';
import { toast } from '../../store/toast';
import { fmtDate, fmtMoney } from '../../lib/format';
import { unitCode } from '../../lib/codes';
import { fetchPaymentsInRange } from '../../services/queries';
import { catLabel, expenseCategoryName } from '../../services/payments';
import { fsUpdate } from '../../services/firestore';
import { logAudit } from '../../services/audit';
import { invalidatePaymentsCache } from '../../store/paymentsCache';
import { confirmDialog } from '../../components/ui/Confirm';
import { Badge, StatCard, Tabs } from '../../components/ui/feedback';
import { Button } from '../../components/ui/primitives';
import { IconBtn, Table, TableWrap, Td, Th } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { printPaymentGroup, printPaymentReceipt } from '../../lib/print/receipts';
import { CashierTab } from './CashierTab';
import { PaymentForm } from './PaymentForm';
import type { Payment } from '../../types/models';
import { getContract, getClient } from '../../lib/selectors';

type RangeKey = 'month' | '3m' | 'year' | 'all';

function rangeFrom(key: RangeKey): { from?: string; to?: string } {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  if (key === 'month') return { from: iso(new Date(y, m, 1)), to: iso(new Date(y, m + 1, 0)) };
  if (key === '3m') return { from: iso(new Date(y, m - 2, 1)), to: iso(new Date(y, m + 1, 0)) };
  if (key === 'year') return { from: `${y}-01-01`, to: `${y}-12-31` };
  return {};
}

export function PaymentsPage() {
  const { units, contracts, clients, reservations, expenseCategories, refresh } = useDataStore();
  const currentUser = useAuthStore((s) => s.currentUser);
  const settings = useSettingsStore((s) => s.settings);
  const lang = useLangStore((s) => s.lang);
  const [tab, setTab] = useState<'expenses' | 'income' | 'cashier'>('expenses');
  const [rangeKey, setRangeKey] = useState<RangeKey>('month');
  const [rows, setRows] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [showVoided, setShowVoided] = useState(false);
  const [form, setForm] = useState<{ open: boolean; editing?: Payment; prefill?: { contractId?: string; type?: 'income' | 'expense' | 'owner_share' } }>({ open: false });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { from, to } = rangeFrom(rangeKey);
      const list = await fetchPaymentsInRange(from, to, rangeKey === 'all' ? 1000 : 500, true);
      setRows(list);
    } catch (e) {
      console.error(e);
      toast('Load failed: ' + (e as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  }, [rangeKey]);

  useEffect(() => {
    load();
  }, [load]);

  const filterRows = (type: 'income' | 'expense') => {
    const f = search.toLowerCase();
    return rows
      .filter((p) => {
        if (p.type !== type) return false;
        if (p.voided && !showVoided) return false;
        if (!f) return true;
        const c = p.clientId ? getClient(p.clientId) : undefined;
        const u = p.unitId ? units.find((x) => x.id === p.unitId) : undefined;
        const con = p.contractId ? getContract(p.contractId) : undefined;
        const blob = (c?.name || '') + ' ' + (u ? unitCode(u) : '') + ' ' + (p.method || '') + ' ' + (p.notes || '') + ' ' + (p.receiptNo || '') + ' ' + (con?.tenantName || '') + ' ' + (p.category || '');
        return blob.toLowerCase().includes(f);
      })
      .sort((a, b) => (b.date || '').localeCompare(a.date || '') || String(b.receiptNo || '').localeCompare(String(a.receiptNo || '')));
  };

  const activeRows = useMemo(() => rows.filter((p) => !p.voided), [rows]);
  const totals = useMemo(() => {
    const income = activeRows.filter((p) => p.type === 'income').reduce((a, p) => a + Number(p.amount || 0), 0);
    const exp = activeRows.filter((p) => p.type === 'expense').reduce((a, p) => a + Number(p.amount || 0), 0);
    const payouts = activeRows.filter((p) => p.type === 'owner_share').reduce((a, p) => a + Number(p.amount || 0), 0);
    return { income, exp, payouts };
  }, [activeRows]);

  /** payments are never deleted: a void keeps the record + receipt number and is audited */
  const voidPayment = async (p: Payment) => {
    if (!(await confirmDialog(t('voidPaymentQ'), true))) return;
    const reason = (window.prompt(t('voidReasonPrompt')) || '').trim();
    if (!reason) {
      toast(t('voidReasonRequired'), 'error');
      return;
    }
    try {
      await fsUpdate('payments', p.id, {
        voided: true,
        voidedAt: new Date().toISOString(),
        voidedBy: currentUser?.name || currentUser?.username || '',
        voidReason: reason,
      });
      await logAudit({
        action: 'delete',
        entity: 'payments',
        entityId: p.id,
        reason,
        summary: `${p.receiptNo || p.id} · ${p.type} · ${p.amount}`,
        snapshot: JSON.stringify(p),
      });
      invalidatePaymentsCache();
      toast(t('paymentVoided'), 'success');
      load();
    } catch (e) {
      toast('Void failed: ' + (e as Error).message, 'error');
    }
  };

  const payerLabel = (v?: string) => (v === 'owner' ? t('payerOwner') : v === 'tenant' ? t('payerTenant') : v === 'office' ? t('payerOffice') : '—');

  const paymentsTable = (type: 'income' | 'expense') => {
    const list = filterRows(type);
    const total = list.filter((p) => !p.voided).reduce((a, p) => a + Number(p.amount || 0), 0);
    return (
      <>
        <div className="flex flex-wrap items-center gap-2.5 mb-3">
          <div className="relative flex-1 min-w-56">
            <Search size={14} className="absolute top-1/2 -translate-y-1/2 start-3 text-ink3 pointer-events-none" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('searchPayments')}
              className="w-full h-9 ps-9 pe-3 bg-surface text-[13px] border border-line rounded-lg outline-none focus:border-accent placeholder:text-ink3"
            />
          </div>
          <Button variant="secondary" size="sm" icon={<Printer size={14} />} onClick={() => printPaymentGroup(type, list, search ? `${t('search')}: "${search}"` : '')}>
            {t('groupPrint')} ({list.length})
          </Button>
        </div>
        <TableWrap tall>
          <Table minWidth="980px">
            <thead>
              <tr>
                <Th>{t('date')}</Th>
                <Th>{t('receiptN')}</Th>
                <Th>{t('type')}</Th>
                <Th>{t('client')}</Th>
                <Th>{t('unit')}</Th>
                <Th>{t('method')}</Th>
                <Th>{t('notes')}</Th>
                <Th right>{t('amount')}</Th>
                <Th width={100} center>{t('actions')}</Th>
              </tr>
            </thead>
            <tbody>
              {list.length === 0 ? (
                <tr>
                  <Td colSpan={9}>
                    <div className="py-10 text-center text-[13px] text-ink2">{loading ? t('loading') : t('noPayments')}</div>
                  </Td>
                </tr>
              ) : (
                list.map((p) => {
                  const con = p.contractId ? getContract(p.contractId) : undefined;
                  const c = p.clientId ? getClient(p.clientId) : undefined;
                  const u = p.unitId ? units.find((x) => x.id === p.unitId) : undefined;
                  return (
                    <tr key={p.id} className={`hover:bg-surface2/60 ${p.voided ? 'opacity-50 line-through' : ''}`} title={p.voided ? `${t('voidedL')}: ${p.voidReason || ''}` : undefined}>
                      <Td mono>{fmtDate(p.date)}</Td>
                      <Td mono>
                        <span className="text-[12px] font-semibold">{p.receiptNo || '—'}</span>
                        {p.needsApproval && !p.approved && <Badge tone="amber" className="ms-1">{t('needsApproval')}</Badge>}
                      </Td>
                      <Td>
                        {p.type === 'income' ? <Badge tone="green">{catLabel(p.category || 'Rent', t)}</Badge>
                          : p.type === 'expense' ? <Badge tone="red">{expenseCategoryName(p, expenseCategories, lang)}</Badge>
                          : <Badge tone="amber">{t('payoutToOwner')}</Badge>}
                      </Td>
                      <Td>
                        {con ? <b>{con.tenantName || '—'}</b> : (c?.name || (type === 'expense' ? payerLabel(p.payer) : '—'))}
                      </Td>
                      <Td><span className="mono text-[12.5px] font-bold text-accent">{u ? unitCode(u) : '—'}</span></Td>
                      <Td>{p.method || '—'}</Td>
                      <Td><div className="text-[12px] text-ink2 max-w-56 truncate">{p.notes || ''}</div></Td>
                      <Td right mono className={type === 'expense' ? '!text-red font-bold' : '!text-green font-bold'}>
                        {type === 'expense' ? '-' : '+'}{fmtMoney(p.amount)}
                      </Td>
                      <Td>
                        <div className="flex items-center justify-center gap-0.5">
                          <IconBtn title={t('print')} onClick={() => printPaymentReceipt(p)}>
                            <Printer size={15} />
                          </IconBtn>
                          {!p.voided && (
                            <>
                              <IconBtn title={t('edit')} onClick={() => setForm({ open: true, editing: p })}>
                                <Pencil size={15} />
                              </IconBtn>
                              <IconBtn title={t('voidL')} danger onClick={() => voidPayment(p)}>
                                <Ban size={15} />
                              </IconBtn>
                            </>
                          )}
                        </div>
                      </Td>
                    </tr>
                  );
                })
              )}
              <tr className="bg-surface2 font-bold">
                <Td colSpan={7}>{t('total')} ({list.length})</Td>
                <Td right mono className={type === 'expense' ? '!text-red' : '!text-green'}>{fmtMoney(total)}</Td>
                <Td>{''}</Td>
              </tr>
            </tbody>
          </Table>
        </TableWrap>
      </>
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[19px] font-extrabold text-ink">
          {t('nav_payments')} <span className="text-[12px] font-semibold text-ink3 ms-1">{settings.currency || 'EGP'}</span>
        </h1>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-1.5 text-[12px] text-ink2 cursor-pointer">
            <input type="checkbox" checked={showVoided} onChange={(e) => setShowVoided(e.target.checked)} className="accent-[var(--accent)]" />
            {t('showVoided')}
          </label>
          <select
            value={rangeKey}
            onChange={(e) => setRangeKey(e.target.value as RangeKey)}
            className="h-9 px-3 bg-surface text-[13px] border border-line rounded-lg cursor-pointer outline-none focus:border-accent"
          >
            <option value="month">{t('thisMonth')}</option>
            <option value="3m">{t('last3Months')}</option>
            <option value="year">{t('thisYear')}</option>
            <option value="all">{t('allTime')}</option>
          </select>
          <Button variant="secondary" size="sm" icon={<FileDown size={14} />} onClick={load}>
            {t('reset')}
          </Button>
          {/* two separate record buttons — expense / income */}
          <Button variant="danger" size="sm" icon={<TrendingDown size={14} />} onClick={() => setForm({ open: true, prefill: { type: 'expense' } })}>
            {t('recordExpense')}
          </Button>
          <Button variant="success" size="sm" icon={<TrendingUp size={14} />} onClick={() => setForm({ open: true, prefill: { type: 'income' } })}>
            {t('recordIncome')}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <StatCard tone="green" label={t('totalIncomeT')} value={fmtMoney(totals.income)} sub={`${activeRows.filter((p) => p.type === 'income').length} ${t('receipt')}`} />
        <StatCard tone="red" label={t('totalExpensesT')} value={fmtMoney(totals.exp)} sub={`${activeRows.filter((p) => p.type === 'expense').length} ${t('expensesT')}`} />
        <StatCard tone="amber" label={t('paidToOwnerT')} value={fmtMoney(totals.payouts)} sub={`${activeRows.filter((p) => p.type === 'owner_share').length} ${t('payoutToOwner')}`} />
        <StatCard tone="teal" label={t('netCash')} value={fmtMoney(totals.income - totals.exp - totals.payouts)} sub={t('inMinusOut')} />
      </div>

      <Tabs
        tabs={[
          { key: 'expenses', label: t('expensesT') },
          { key: 'income', label: t('incomeT') },
          { key: 'cashier', label: t('cashierSummary') },
        ]}
        active={tab}
        onChange={(k) => setTab(k as 'expenses' | 'income' | 'cashier')}
      />

      {tab === 'expenses' && paymentsTable('expense')}
      {tab === 'income' && paymentsTable('income')}
      {tab === 'cashier' && <CashierTab />}

      {form.open && (
        <PaymentForm
          key={form.editing ? form.editing.id : 'new-' + (form.prefill?.type || 'x')}
          editing={form.editing}
          prefill={form.prefill}
          onClose={() => setForm({ open: false })}
          onSaved={() => {
            setForm({ open: false });
            load();
          }}
        />
      )}
    </div>
  );
}
