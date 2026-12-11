import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Printer, Wallet } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { useDataStore } from '../../store/data';
import { useLangStore, t } from '../../lib/i18n';
import { toast } from '../../store/toast';
import { fmtDate, fmtMoney, periodLabelOfISO, todayISO } from '../../lib/format';
import { unitAddress, unitCode } from '../../lib/codes';
import { catLabel, DEPOSIT_APPLIED_CAT, DEPOSIT_REFUND_CAT } from '../../services/payments';
import { fetchPaymentsByContracts } from '../../services/queries';
import { Badge, EmptyState, StatCard } from '../../components/ui/feedback';
import { Button } from '../../components/ui/primitives';
import { Table, TableWrap, Td, Th } from '../../components/ui/DataTable';
import { Combobox, type ComboItem } from '../../components/ui/Combobox';
import { PaymentForm } from '../payments/PaymentForm';
import { printTenantStatement, type StatementMovement } from '../../lib/print/statements';
import type { Contract, Installment, Payment } from '../../types/models';

/* ============================================================
   TENANT STATEMENT — Receivable account (normal balance = DR).
   · search by typing (name / phone / contract no)
   · charges: rent schedule installments posted as DR
   · tenant payments posted as CR (advance rent clearly labelled
     with its due period, e.g. "Advance Rent - Jan/2027")
   · tenant-borne expenses (Payer = Tenant) post as DR
   · deposit receipts / refunds are memo rows (held liability —
     they never touch the rent balance); "Deposit Applied" is a
     CR credit (deposit used against damages / arrears)
   · owner / office expenses are NEVER shown here (payer routing)
   · running balance = DR − CR with explicit DR / CR indicators
   ============================================================ */

interface PayInfo {
  amount: number;
  date: string;
  receiptNo?: string;
  method?: string;
  category?: string;
  notes?: string;
  type?: Payment['type'];
  payer?: Payment['payer'];
}

/** allocate a contract's credits to its installments — returns, per payment
 *  index, the first installment it settled + whether it was paid in advance */
function allocateAdvanceMap(contract: Contract, pays: PayInfo[]): Map<number, { idx: number; dueDate: string; advance: boolean }> {
  const map = new Map<number, { idx: number; dueDate: string; advance: boolean }>();
  const sched: Installment[] = (contract.schedule || []).map((i) => ({ ...i, paidAmount: 0, status: 'due' as const }));
  const order = pays
    .map((p, i) => ({ p, i }))
    // rent credits only: tenant payments (income excl. deposits) and
    // deposit amounts applied to damages / arrears (non-cash credit).
    // Owner payouts (TRF) never credit the tenant's rent schedule.
    .filter(({ p }) =>
      (p.type === 'income' && (p.category || 'Rent') !== 'Deposit') ||
      (p.type === 'expense' && p.category === DEPOSIT_APPLIED_CAT),
    )
    .sort((a, b) => a.p.date.localeCompare(b.p.date));
  for (const { p, i } of order) {
    let rest = Number(p.amount || 0);
    for (let k = 0; k < sched.length && rest > 0; k++) {
      const inst = sched[k];
      if (inst.status === 'paid') continue;
      const need = Number(inst.amount || 0) - Number(inst.paidAmount || 0);
      const apply = Math.min(need, rest);
      if (apply > 0 && !map.has(i)) {
        map.set(i, { idx: k, dueDate: inst.dueDate, advance: p.date < inst.dueDate });
      }
      inst.paidAmount += apply;
      rest -= apply;
      inst.status = inst.paidAmount >= inst.amount ? 'paid' : 'partial';
    }
  }
  return map;
}

export function TenantStatementPage() {
  const { contracts, units } = useDataStore();
  const lang = useLangStore((s) => s.lang);
  const [searchParams] = useSearchParams();

  const [tenant, setTenant] = useState(searchParams.get('tenant') || '');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState(todayISO());
  const [payments, setPayments] = useState<Record<string, PayInfo[]>>({});
  const [loading, setLoading] = useState(false);
  const [collectOpen, setCollectOpen] = useState(false);

  const tenants = useMemo(() => {
    const map = new Map<string, { name: string; phone: string; contracts: number }>();
    contracts.forEach((c) => {
      if (c.status === 'cancelled') return;
      const key = c.tenantName || '—';
      if (!map.has(key)) map.set(key, { name: key, phone: c.tenantPhone || '', contracts: 0 });
      map.get(key)!.contracts++;
    });
    return [...map.values()];
  }, [contracts]);

  useEffect(() => {
    if (!tenant && tenants.length) setTenant(searchParams.get('tenant') || tenants[0].name);
  }, [tenants, tenant, searchParams]);

  const tenantContracts = useMemo(
    () => contracts.filter((c) => c.tenantName === tenant && c.status !== 'cancelled'),
    [contracts, tenant],
  );

  /** statement header address — first contracted unit's full address (+N when more) */
  const address = useMemo(() => {
    const us = tenantContracts
      .map((c) => units.find((x) => x.id === c.unitId))
      .filter((x): x is NonNullable<typeof x> => !!x);
    if (us.length === 0) return '';
    const first = unitAddress(us[0]);
    return us.length > 1 ? `${first} (+${us.length - 1})` : first;
  }, [tenantContracts, units]);

  const load = useCallback(async () => {
    if (tenantContracts.length === 0) {
      setPayments({});
      return;
    }
    setLoading(true);
    try {
      const all = await fetchPaymentsByContracts(tenantContracts.map((c) => c.id));
      const byContract: Record<string, PayInfo[]> = {};
      all.forEach((p) => {
        if (!p.contractId) return;
        if (!byContract[p.contractId]) byContract[p.contractId] = [];
        byContract[p.contractId].push({
          amount: Number(p.amount || 0),
          date: p.date,
          receiptNo: p.receiptNo,
          method: p.method,
          category: p.category,
          notes: p.notes,
          type: p.type,
          payer: p.payer,
        });
      });
      setPayments(byContract);
    } catch (e) {
      toast('Load failed: ' + (e as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  }, [tenantContracts]);

  useEffect(() => {
    load();
  }, [load]);

  const tenantItems: ComboItem[] = tenants.map((tn) => ({
    key: tn.name,
    title: tn.name,
    subtitle: tn.phone || '',
    trailing: `${tn.contracts} ${t('contractLbl')}`,
  }));

  const { rows, totals } = useMemo(() => {
    const movs: {
      date: string; dueDate: string | null; receipt: string; kind: 'Charge' | 'Payment' | 'Deposit' | 'DepositRefund' | 'TenantExpense';
      unit: string; method: string; desc: string; dr: number; cr: number; sortKey: string;
    }[] = [];
    tenantContracts.forEach((c) => {
      const u = units.find((x) => x.id === c.unitId);
      const code = u ? unitCode(u) : '—';
      const contractPays = payments[c.id] || [];

      // rent schedule charges — the invoice POSTS on the activation date
      // (first period) or on its due date (later periods); the due date is
      // always shown separately so advance payments stay unambiguous
      (c.schedule || []).forEach((inst, i) => {
        const postDate = inst.postedAt || inst.dueDate;
        if (from && postDate < from) return;
        if (to && postDate > to) return;
        movs.push({
          date: postDate,
          dueDate: inst.dueDate,
          receipt: `${c.contractNo || ''} #${i + 1}`,
          kind: 'Charge',
          unit: code,
          method: '',
          desc: c.type === 'long'
            ? `${t('rentLbl')} - ${periodLabelOfISO(inst.dueDate)} · ${t('receiptN')} ${c.contractNo || ''} #${i + 1}`
            : `${t('shortTerm')} · ${t('receiptN')} ${c.contractNo || ''} #${i + 1}`,
          dr: Number(inst.amount || 0),
          cr: 0,
          sortKey: postDate + '_0_' + (c.contractNo || '') + i,
        });
      });

      // payments & routed expenses
      const advanceMap = allocateAdvanceMap(c, contractPays);
      contractPays.forEach((p, pi) => {
        if (from && p.date < from) return;
        if (to && p.date > to) return;
        const alloc = advanceMap.get(pi);

        if (p.type === 'expense') {
          const cat = p.category || '';
          if (cat === DEPOSIT_REFUND_CAT) {
            // deposit refunded at move-out — memo row (liability settlement)
            movs.push({
              date: p.date, dueDate: null, receipt: p.receiptNo || '', kind: 'DepositRefund', unit: code, method: p.method || '',
              desc: `${t('depositRefundL')}${p.notes ? ' — ' + p.notes : ''}`, dr: Number(p.amount || 0), cr: 0,
              sortKey: p.date + '_4_' + (p.receiptNo || '') + pi,
            });
          } else if (cat === DEPOSIT_APPLIED_CAT) {
            // deposit applied to damages / arrears — CREDIT to the tenant account
            movs.push({
              date: p.date, dueDate: alloc?.dueDate || null, receipt: p.receiptNo || '', kind: 'Payment', unit: code, method: '',
              desc: `${t('depositAppliedL')}${p.notes ? ' — ' + p.notes : ''}`, dr: 0, cr: Number(p.amount || 0),
              sortKey: p.date + '_1_' + (p.receiptNo || '') + pi,
            });
          } else if (p.payer === 'tenant') {
            // tenant-borne expense — charge (DR) on the tenant account
            movs.push({
              date: p.date, dueDate: null, receipt: p.receiptNo || '', kind: 'TenantExpense', unit: code, method: p.method || '',
              desc: `${catLabel(cat || 'Expense', t)}${p.notes ? ' — ' + p.notes : ''}`, dr: Number(p.amount || 0), cr: 0,
              sortKey: p.date + '_2_' + (p.receiptNo || '') + pi,
            });
          }
          // owner / office expenses are NEVER displayed on the tenant statement
          return;
        }

        const isDeposit = (p.category || 'Rent') === 'Deposit';
        if (isDeposit) {
          // deposit received — held liability, memo row outside the rent balance
          movs.push({
            date: p.date, dueDate: null, receipt: p.receiptNo || '', kind: 'Deposit', unit: code, method: p.method || '',
            desc: `${t('depositI')} · ${c.contractNo || ''}${p.notes ? ' — ' + p.notes : ''}`, dr: 0, cr: Number(p.amount || 0),
            sortKey: p.date + '_3_' + (p.receiptNo || '') + pi,
          });
          return;
        }

        // rent / fee payment — CR. When posted before the covered period's
        // due date it is ADVANCE RENT for that period (e.g. "Advance Rent - Jan/2027").
        const period = alloc ? periodLabelOfISO(alloc.dueDate) : '';
        const desc = alloc?.advance
          ? `${t('advanceRent')} - ${period} · ${t('receiptN')} ${p.receiptNo || ''}`
          : alloc
            ? `${t('rentLbl')} - ${period} · ${t('receiptN')} ${p.receiptNo || ''}`
            : p.notes || catLabel(p.category || 'Rent', t);
        movs.push({
          date: p.date,
          dueDate: alloc?.dueDate || null,
          receipt: p.receiptNo || '',
          kind: 'Payment',
          unit: code,
          method: p.method || '',
          desc,
          dr: 0,
          cr: Number(p.amount || 0),
          sortKey: p.date + '_1_' + (p.receiptNo || '') + pi,
        });
      });
    });
    movs.sort((a, b) => a.sortKey.localeCompare(b.sortKey));

    let run = 0;
    const out: StatementMovement[] = movs.map((m) => {
      const side: 'DR' | 'CR' | null = m.kind === 'Deposit' || m.kind === 'DepositRefund' ? null : null;
      if (m.kind === 'Deposit' || m.kind === 'DepositRefund') {
        // memo rows: no effect on the rent running balance
        return {
          date: m.date, dueDate: m.dueDate, receipt: m.receipt, type: m.kind === 'Deposit' ? t('depositI') : t('depositRefundL'),
          unit: m.unit, method: m.method, desc: m.desc, dr: m.dr, cr: m.cr, balance: null, balanceSide: side, cls: 'amber',
        };
      }
      run += m.dr - m.cr;
      return {
        date: m.date,
        dueDate: m.dueDate,
        receipt: m.receipt,
        type: m.kind === 'Charge' ? t('chargesS') : m.kind === 'TenantExpense' ? t('expense') : t('paymentsMade'),
        unit: m.unit,
        method: m.method,
        desc: m.desc,
        dr: m.dr,
        cr: m.cr,
        balance: run,
        balanceSide: run >= 0 ? 'DR' : 'CR',
        cls: m.dr > 0 ? 'red' : 'green',
      };
    });

    const charges = movs.filter((m) => m.kind === 'Charge' || m.kind === 'TenantExpense').reduce((a, m) => a + m.dr, 0);
    const pays = movs.filter((m) => m.kind === 'Payment').reduce((a, m) => a + m.cr, 0);
    const deposits = movs.filter((m) => m.kind === 'Deposit').reduce((a, m) => a + m.cr, 0);
    const netBalance = charges - pays;

    return { rows: out, totals: { charges, payments: pays, deposits, netBalance } };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenantContracts, payments, units, from, to, lang, t]);

  if (tenants.length === 0) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-[19px] font-extrabold text-ink">{t('nav_tenant_statement')}</h1>
        <div className="bg-surface border border-line rounded-lg shadow-card">
          <EmptyState text={`${t('noData')} — ${t('nav_contracts')}`} />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[19px] font-extrabold text-ink">
          {t('nav_tenant_statement')} <span className="text-[12px] font-semibold text-ink3 ms-1">EGP</span>
        </h1>
        <div className="flex gap-2 print:hidden">
          <Button variant="secondary" size="sm" icon={<Printer size={14} />} onClick={() => printTenantStatement(tenant, address, rows, totals, from, to)}>
            {t('printStatement')}
          </Button>
          {tenantContracts.length > 0 && (
            <Button variant="primary" size="sm" icon={<Wallet size={14} />} onClick={() => setCollectOpen(true)}>
              {t('recordTenantPayment')}
            </Button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-3 bg-surface border border-line rounded-lg shadow-card p-3 print:hidden">
        <div className="min-w-72">
          <div className="text-[12px] font-semibold text-ink2 mb-1.5">{t('searchTenantPlaceholder')}</div>
          <Combobox
            value={tenant}
            items={tenantItems}
            filter={(it, q) => (it.title + ' ' + (it.subtitle || '')).toLowerCase().includes(q)}
            onPick={(key) => setTenant(key)}
          />
        </div>
        <label className="text-[12px] font-semibold text-ink2">
          {t('from')}
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="block mt-1 h-9 px-3 bg-surface2 text-[13px] border border-line rounded-lg outline-none focus:border-accent" />
        </label>
        <label className="text-[12px] font-semibold text-ink2">
          {t('to')}
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="block mt-1 h-9 px-3 bg-surface2 text-[13px] border border-line rounded-lg outline-none focus:border-accent" />
        </label>
        <Button variant="secondary" size="sm" onClick={() => { setFrom(''); setTo(todayISO()); }}>
          {t('reset')}
        </Button>
      </div>

      {/* header bar — NAME on the right, ADDRESS on the left (also shown in print) */}
      <div className="bg-surface border border-line rounded-lg shadow-card px-4 py-3 print:shadow-none">
        <div dir="ltr" className="flex items-start justify-between gap-4">
          <div className="text-left">
            <div className="text-[9.5px] font-bold text-ink3 uppercase tracking-wider">{t('address')}</div>
            <div className="text-[12.5px] font-semibold text-ink">{address || '—'}</div>
          </div>
          <div className="text-right">
            <div className="text-[9.5px] font-bold text-ink3 uppercase tracking-wider">{t('tenantCol')}</div>
            <div className="font-extrabold text-accent text-[17px] leading-tight">{tenant}</div>
          </div>
        </div>
        <div className="text-center text-[11.5px] text-ink3 mt-1.5">
          {t('tenantStatementT')} · {t('period')}: {from ? fmtDate(from) : t('beginning')} → {fmtDate(to)}
        </div>
      </div>

      {/* DR / CR legend — also rendered in print */}
      <div className="bg-surface border border-line rounded-lg px-4 py-2.5 text-[11.5px] text-ink2 leading-relaxed print:shadow-none print:border-0 print:px-0">
        <b className="text-red">{t('drL')}</b> = {t('chargesS')} · <b className="text-green">{t('crL')}</b> = {t('paymentsMade')} · {t('balanceRunning')} = {t('drL')} − {t('crL')} ({t('receivableL')})
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 print:hidden">
        <StatCard tone="indigo" label={`${t('chargesS')} (${t('drL')})`} value={fmtMoney(totals.charges)} sub={`${rows.filter((r) => r.dr > 0 && r.type === t('chargesS')).length} ${t('installment')}`} />
        <StatCard tone="green" label={`${t('totalPaidLbl')} (${t('crL')})`} value={fmtMoney(totals.payments)} sub={`${rows.filter((r) => r.cr > 0 && r.type === t('paymentsMade')).length} ${t('paymentsMade')}`} />
        <StatCard tone="gray" label={t('depositHeldLbl')} value={fmtMoney(totals.deposits)} sub={t('depositsNote')} />
        <StatCard tone="blue" label={t('contractLbl')} value={String(tenantContracts.length)} sub={t('contractsC')} />
      </div>

      {/* BIG net balance card — red when the tenant still owes (DR), green when settled / in credit (CR) */}
      <div
        className={`bg-surface border rounded-lg shadow-card px-5 py-4 flex flex-wrap items-center justify-between gap-3 print:border-2 ${
          totals.netBalance > 0 ? 'border-red' : 'border-green'
        }`}
      >
        <div>
          <div className="text-[13px] font-bold text-ink2">
            {t('netBalance')} <span className={`text-[11px] font-extrabold ${totals.netBalance > 0 ? 'text-red' : 'text-green'}`}>({totals.netBalance > 0 ? t('drL') : t('crL')})</span>
          </div>
          <div className="text-[11.5px] text-ink3">{totals.netBalance > 0 ? t('statementBalance') : t('settled')}</div>
        </div>
        <div className={`num text-[34px] leading-tight font-extrabold ${totals.netBalance > 0 ? 'text-red' : 'text-green'}`}>
          {fmtMoney(Math.abs(totals.netBalance))}
        </div>
      </div>

      <div className="bg-surface border border-line rounded-lg shadow-card p-4 print:shadow-none print:border-0 print:p-0">
        <div className="font-bold text-[13.5px] mb-3 print:hidden">{t('movements')} ({rows.length})</div>
        {rows.length === 0 ? (
          <EmptyState text={loading ? t('loading') : t('noMovements')} />
        ) : (
          <TableWrap className="!max-h-none">
            <Table minWidth="1000px">
              <thead>
                <tr>
                  <Th>{t('postingDate')}</Th>
                  <Th>{t('dueDateL')}</Th>
                  <Th>{t('receiptN')}</Th>
                  <Th>{t('type')}</Th>
                  <Th>{t('unit')}</Th>
                  <Th>{t('method')}</Th>
                  <Th>{t('transferMovement')}</Th>
                  <Th right>{t('drL')}</Th>
                  <Th right>{t('crL')}</Th>
                  <Th right>{t('balanceRunning')}</Th>
                </tr>
              </thead>
              <tbody>
                {rows.map((m, i) => (
                  <tr key={i}>
                    <Td mono>{fmtDate(m.date)}</Td>
                    <Td mono><span className="text-[12px]">{m.dueDate ? fmtDate(m.dueDate) : '—'}</span></Td>
                    <Td mono><span className="text-[12px]">{m.receipt || '—'}</span></Td>
                    <Td>
                      <Badge tone={m.cls === 'red' ? 'indigo' : m.cls === 'amber' ? 'amber' : 'green'}>{m.type}</Badge>
                    </Td>
                    <Td><span className="mono text-[12.5px] font-bold text-accent">{m.unit}</span></Td>
                    <Td>{m.method || '—'}</Td>
                    <Td>{m.desc}</Td>
                    <Td right mono className={m.dr > 0 ? '!text-red font-bold' : ''}>{m.dr > 0 ? fmtMoney(m.dr) : '—'}</Td>
                    <Td right mono className={m.cr > 0 ? '!text-green font-bold' : ''}>{m.cr > 0 ? fmtMoney(m.cr) : '—'}</Td>
                    <Td right mono className="font-bold">
                      {m.balance === null ? (
                        <span className="text-ink3">—</span>
                      ) : (
                        <>
                          {fmtMoney(Math.abs(m.balance))}{' '}
                          <span className={`text-[10px] font-extrabold ${m.balanceSide === 'CR' ? 'text-green' : 'text-red'}`}>{m.balanceSide}</span>
                        </>
                      )}
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </TableWrap>
        )}
      </div>

      {collectOpen && (
        <PaymentForm
          prefill={{ contractId: tenantContracts[0]?.id }}
          onClose={() => setCollectOpen(false)}
          onSaved={() => {
            setCollectOpen(false);
            load();
          }}
        />
      )}
    </div>
  );
}
