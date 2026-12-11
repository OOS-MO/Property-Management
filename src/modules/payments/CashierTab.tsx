import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Printer, FileDown } from 'lucide-react';
import { useDataStore } from '../../store/data';
import { useSettingsStore } from '../../store/settings';
import { useLangStore, t } from '../../lib/i18n';
import { toast } from '../../store/toast';
import { esc, fmtDate, fmtMoney, todayISO } from '../../lib/format';
import { unitCode } from '../../lib/codes';
import { fetchPaymentsInRange } from '../../services/queries';
import { catLabel, expenseCategoryName } from '../../services/payments';
import { isNonCashAdjustment } from '../../lib/analytics';
import { Badge, EmptyState, StatCard } from '../../components/ui/feedback';
import { Button } from '../../components/ui/primitives';
import { Table, TableWrap, Td, Th } from '../../components/ui/DataTable';
import { printCashierSummary } from '../../lib/print/receipts';
import type { Payment } from '../../types/models';
import { getContract, getClient } from '../../lib/selectors';

/* ============================================================
   CASHIER SUMMARY — Office / Cash statement (DR/CR):
   totals in/out/net, by method, by unit, by user + detail table
   with explicit DR (cash in) / CR (cash out) columns and a
   running cash balance. Non-cash adjustments (e.g. deposit
   applied to damages) are excluded from cash totals.
   ============================================================ */

export function CashierTab() {
  const { units, expenseCategories } = useDataStore();
  const settings = useSettingsStore((s) => s.settings);
  const lang = useLangStore((s) => s.lang);
  const today = todayISO();

  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [user, setUser] = useState('all');
  const [type, setType] = useState('all');
  const [rows, setRows] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(false);

  const users = useMemo(() => {
    const set = new Set<string>();
    rows.forEach((p) => {
      if (p.createdBy) set.add(p.createdBy);
    });
    return [...set].sort();
  }, [rows]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchPaymentsInRange(from || undefined, to || undefined, 1000);
      setRows(list);
    } catch (e) {
      toast('Load failed: ' + (e as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  }, [from, to]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    return rows.filter((p) => {
      // accounting entries without a cash movement never hit the cash box
      if (isNonCashAdjustment(p)) return false;
      if (type !== 'all' && p.type !== type) return false;
      if (user !== 'all') {
        const uid = p.createdByUid || '';
        const uname = p.createdBy || '';
        if (uid !== user && uname !== user) return false;
      }
      return true;
    }).sort((a, b) => a.date.localeCompare(b.date) || String(a.receiptNo || '').localeCompare(String(b.receiptNo || '')));
  }, [rows, type, user]);

  const byMethod = useMemo(() => {
    const m: Record<string, { in: number; out: number; count: number }> = {};
    filtered.forEach((p) => {
      const k = p.method || '—';
      if (!m[k]) m[k] = { in: 0, out: 0, count: 0 };
      m[k].count++;
      if (p.type === 'income') m[k].in += Number(p.amount || 0);
      else m[k].out += Number(p.amount || 0);
    });
    return Object.entries(m).sort((a, b) => b[1].in + b[1].out - (a[1].in + a[1].out));
  }, [filtered]);

  const byUnit = useMemo(() => {
    const m: Record<string, { in: number; out: number; count: number }> = {};
    filtered.forEach((p) => {
      const u = p.unitId ? units.find((x) => x.id === p.unitId) : undefined;
      const k = u ? unitCode(u) : p.ownerName || '—';
      if (!m[k]) m[k] = { in: 0, out: 0, count: 0 };
      m[k].count++;
      if (p.type === 'income') m[k].in += Number(p.amount || 0);
      else m[k].out += Number(p.amount || 0);
    });
    return Object.entries(m).sort((a, b) => b[1].in + b[1].out - (a[1].in + a[1].out));
  }, [filtered, units]);

  const grossIn = filtered.filter((p) => p.type === 'income').reduce((a, p) => a + Number(p.amount || 0), 0);
  const grossOut = filtered.filter((p) => p.type !== 'income').reduce((a, p) => a + Number(p.amount || 0), 0);

  const exportExcel = async () => {
    try {
      const XLSX = await import('xlsx');
      const data = filtered.map((p) => ({
        Date: p.date,
        'Receipt #': p.receiptNo || '',
        Type: p.type === 'income' ? 'Income' : p.type === 'expense' ? 'Expense' : 'Owner Payout',
        Category: p.category || '',
        Client: getContract(p.contractId || '')?.tenantName || getClient(p.clientId || '')?.name || '',
        Unit: p.unitId ? unitCode(units.find((x) => x.id === p.unitId)) : '',
        Method: p.method || '',
        Bank: p.bank || '',
        User: p.createdBy || '',
        Currency: p.currency || settings.currency || 'EGP',
        DR: p.type === 'income' ? Number(p.amount || 0) : 0,
        CR: p.type !== 'income' ? Number(p.amount || 0) : 0,
        Notes: p.notes || '',
      }));
      const ws = XLSX.utils.json_to_sheet(data);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Cashier Summary');
      XLSX.writeFile(wb, `cashier_${from}_to_${to}.xlsx`);
      toast('Excel file downloaded', 'success');
    } catch (e) {
      toast('Excel export failed: ' + (e as Error).message, 'error');
    }
  };

  const detailHtml = useMemo(() => {
    let run = 0;
    const rowsHtml = filtered
      .map((p) => {
        const con = getContract(p.contractId || '');
        const c = getClient(p.clientId || '');
        const u = p.unitId ? units.find((x) => x.id === p.unitId) : undefined;
        const dr = p.type === 'income' ? Number(p.amount || 0) : 0;
        const cr = p.type !== 'income' ? Number(p.amount || 0) : 0;
        run += dr - cr;
        return `<tr>
        <td>${fmtDate(p.date)}</td>
        <td>${p.receiptNo || '—'}</td>
        <td>${p.type === 'income' ? 'Income' : p.type === 'expense' ? 'Expense' : 'Owner Payout'}</td>
        <td>${(con?.tenantName || c?.name || '—') || '—'}</td>
        <td class="unit-code">${u ? unitCode(u) : '—'}</td>
        <td>${p.method || '—'}</td>
        <td>${p.createdBy || '—'}</td>
        <td class="text-right dr">${dr > 0 ? fmtMoney(dr) : '—'}</td>
        <td class="text-right cr">${cr > 0 ? fmtMoney(cr) : '—'}</td>
        <td class="text-right"><b>${fmtMoney(run)}</b> <span class="dc-flag dr">DR</span></td>
      </tr>`;
      })
      .join('');
    return `<div class="legend"><b>DR / CR</b> — ${esc(t('officeLegend'))}</div><table class="list"><thead><tr>
      <th>${t('date')}</th><th>${t('receiptN')}</th><th>${t('type')}</th><th>${t('client')}</th><th>${t('unit')}</th><th>${t('method')}</th><th>${t('user')}</th><th class="text-right">${t('drL')}</th><th class="text-right">${t('crL')}</th><th class="text-right">${t('balanceRunning')}</th>
    </tr></thead><tbody>${rowsHtml || '<tr><td colspan="10" class="text-center">—</td></tr>'}</tbody></table>`;
  }, [filtered, units, t]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3 bg-surface border border-line rounded-lg shadow-card p-3">
        <label className="text-[12px] font-semibold text-ink2">
          {t('from')}
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="block mt-1 h-9 px-3 bg-surface2 text-[13px] border border-line rounded-lg outline-none focus:border-accent" />
        </label>
        <label className="text-[12px] font-semibold text-ink2">
          {t('to')}
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="block mt-1 h-9 px-3 bg-surface2 text-[13px] border border-line rounded-lg outline-none focus:border-accent" />
        </label>
        <label className="text-[12px] font-semibold text-ink2">
          {t('user')}
          <select value={user} onChange={(e) => setUser(e.target.value)} className="block mt-1 h-9 px-3 bg-surface2 text-[13px] border border-line rounded-lg outline-none focus:border-accent">
            <option value="all">{t('all')}</option>
            {users.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
        </label>
        <label className="text-[12px] font-semibold text-ink2">
          {t('type')}
          <select value={type} onChange={(e) => setType(e.target.value)} className="block mt-1 h-9 px-3 bg-surface2 text-[13px] border border-line rounded-lg outline-none focus:border-accent">
            <option value="all">{t('all')}</option>
            <option value="income">{t('incomeT')}</option>
            <option value="expense">{t('expensesT')}</option>
            <option value="owner_share">{t('payoutToOwner')}</option>
          </select>
        </label>
        <Button variant="secondary" size="sm" onClick={() => { setFrom(today); setTo(today); setUser('all'); setType('all'); }}>
          {t('today')}
        </Button>
        <span className="flex-1" />
        <Button variant="secondary" size="sm" icon={<FileDown size={14} />} onClick={exportExcel}>
          {t('exportExcel')}
        </Button>
        <Button variant="secondary" size="sm" icon={<Printer size={14} />} onClick={() => printCashierSummary(filtered, from, to, detailHtml)}>
          {t('print')}
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <StatCard tone="blue" label={t('transactions')} value={filtered.length} sub={from === to ? fmtDate(from) : `${fmtDate(from)} → ${fmtDate(to)}`} />
        <StatCard tone="green" label={`${t('grossReceived')} (${t('drL')})`} value={fmtMoney(grossIn)} sub={t('incomeOnly')} />
        <StatCard tone="red" label={`${t('grossPaidOut')} (${t('crL')})`} value={fmtMoney(grossOut)} sub={`${t('expensesShares')} · ${t('nonCashExcluded')}`} />
        <StatCard tone={grossIn - grossOut >= 0 ? 'teal' : 'red'} label={t('netCash')} value={fmtMoney(grossIn - grossOut)} sub={`${t('inMinusOut')} · ${t('drL')}`} valueClass={grossIn - grossOut >= 0 ? 'text-green' : 'text-red'} />
      </div>

      {/* DR / CR legend */}
      <div className="bg-surface border border-line rounded-lg px-4 py-2.5 text-[11.5px] text-ink2 leading-relaxed">
        <b className="text-green">{t('drL')}</b> = {t('grossReceived')} · <b className="text-red">{t('crL')}</b> = {t('grossPaidOut')} · {t('balanceRunning')} = {t('netCash')} ({t('drL')})
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-surface border border-line rounded-lg shadow-card p-4">
          <div className="font-bold text-[13.5px] mb-3">{t('byMethod')}</div>
          {byMethod.length === 0 ? (
            <EmptyState text={t('noDataPeriod')} />
          ) : (
            <Table minWidth="0">
              <thead>
                <tr>
                  <Th>{t('method')}</Th>
                  <Th center>{t('countCol')}</Th>
                  <Th right>{t('grossReceived')}</Th>
                  <Th right>{t('grossPaidOut')}</Th>
                </tr>
              </thead>
              <tbody>
                {byMethod.map(([m, v]) => (
                  <tr key={m}>
                    <Td><b>{m}</b></Td>
                    <Td center>{v.count}</Td>
                    <Td right mono className="!text-green">{fmtMoney(v.in)}</Td>
                    <Td right mono className="!text-red">{fmtMoney(v.out)}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </div>

        <div className="bg-surface border border-line rounded-lg shadow-card p-4">
          <div className="font-bold text-[13.5px] mb-3">{t('byUnit')}</div>
          {byUnit.length === 0 ? (
            <EmptyState text={t('noDataPeriod')} />
          ) : (
            <Table minWidth="0">
              <thead>
                <tr>
                  <Th>{t('unit')}</Th>
                  <Th center>{t('countCol')}</Th>
                  <Th right>{t('grossReceived')}</Th>
                  <Th right>{t('grossPaidOut')}</Th>
                </tr>
              </thead>
              <tbody>
                {byUnit.map(([k, v]) => (
                  <tr key={k}>
                    <Td><span className="mono font-bold text-accent">{k}</span></Td>
                    <Td center>{v.count}</Td>
                    <Td right mono className="!text-green">{fmtMoney(v.in)}</Td>
                    <Td right mono className="!text-red">{fmtMoney(v.out)}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </div>
      </div>

      <div className="bg-surface border border-line rounded-lg shadow-card p-4">
        <div className="font-bold text-[13.5px] mb-3">{t('transactionDetail')} ({filtered.length}) — {t('officeAccountL')} · DR/CR</div>
        {filtered.length === 0 ? (
          <EmptyState text={loading ? t('loading') : t('noDataPeriod')} />
        ) : (
          <TableWrap className="!max-h-none">
            <Table minWidth="1000px">
              <thead>
                <tr>
                  <Th>{t('date')}</Th>
                  <Th>{t('receiptN')}</Th>
                  <Th>{t('type')}</Th>
                  <Th>{t('client')}</Th>
                  <Th>{t('unit')}</Th>
                  <Th>{t('method')}</Th>
                  <Th>{t('user')}</Th>
                  <Th right>{t('drL')}</Th>
                  <Th right>{t('crL')}</Th>
                  <Th right>{t('balanceRunning')}</Th>
                </tr>
              </thead>
              <tbody>
                {(() => {
                  let run = 0;
                  return filtered.map((p) => {
                    const con = getContract(p.contractId || '');
                    const c = getClient(p.clientId || '');
                    const u = p.unitId ? units.find((x) => x.id === p.unitId) : undefined;
                    const dr = p.type === 'income' ? Number(p.amount || 0) : 0;
                    const cr = p.type !== 'income' ? Number(p.amount || 0) : 0;
                    run += dr - cr;
                    return (
                      <tr key={p.id}>
                        <Td mono>{fmtDate(p.date)}</Td>
                        <Td mono><span className="text-[12px] font-semibold">{p.receiptNo || '—'}</span></Td>
                        <Td>
                          {p.type === 'income' ? <Badge tone="green">{catLabel(p.category || 'Rent', t)}</Badge>
                            : p.type === 'expense' ? <Badge tone="red">{expenseCategoryName(p, expenseCategories, lang)}</Badge>
                            : <Badge tone="amber">{t('payoutToOwner')}</Badge>}
                        </Td>
                        <Td>{con?.tenantName || c?.name || '—'}</Td>
                        <Td><span className="mono text-[12.5px] font-bold text-accent">{u ? unitCode(u) : '—'}</span></Td>
                        <Td>{p.method || '—'}</Td>
                        <Td><span className="text-[12px] text-ink2">{p.createdBy || '—'}</span></Td>
                        <Td right mono className={dr > 0 ? '!text-green font-bold' : ''}>{dr > 0 ? `+${fmtMoney(dr)}` : '—'}</Td>
                        <Td right mono className={cr > 0 ? '!text-red font-bold' : ''}>{cr > 0 ? `-${fmtMoney(cr)}` : '—'}</Td>
                        <Td right mono className="font-bold">{fmtMoney(run)} <span className="text-[10px] font-extrabold text-red">DR</span></Td>
                      </tr>
                    );
                  });
                })()}
              </tbody>
            </Table>
          </TableWrap>
        )}
      </div>
    </div>
  );
}
