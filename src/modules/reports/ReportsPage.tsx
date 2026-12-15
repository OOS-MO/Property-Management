import React, { useEffect, useMemo, useState } from 'react';
import { BarChart3, CalendarDays, DollarSign, Receipt, Users, Hourglass, Printer, RefreshCw, Scale, PiggyBank } from 'lucide-react';
import { useDataStore } from '../../store/data';
import { usePaymentsCache } from '../../store/paymentsCache';
import { useLangStore, t } from '../../lib/i18n';
import { fmtDate, fmtWhole as fmtMoney, signClass, todayISO } from '../../lib/format';
import { unitCode } from '../../lib/codes';
import { buildOwnerDirectory } from '../../lib/owners';
import { catLabel, expenseCategoryName } from '../../services/payments';
import { commissionForPayment, commissionPctFor } from '../../lib/schedule';
import {
  agingBuckets,
  officeReceivable,
  buildAging,
  clientReport,
  expensesByCategory,
  figures,
  incomeByCategory,
  isDeposit,
  isDepositSettlement,
  isNonCashAdjustment,
  officeFigures,
  ownerUnitNet,
  presetRange,
  type RangePreset,
} from '../../lib/analytics';
import { buildReceivables, summarizeAR, type ARRow } from '../../lib/receivables';
import { printAging, printBalanceSheet, printClients, printExpenses, printIncome, printPL, printTableReport } from '../../lib/print/reports';
import { AgingTable } from '../aging/AgingTable';
import { DepositReport } from './DepositReport';
import { ReservationsReport } from './ReservationsReport';
import { ARTable } from './ARTable';
import { WithholdingReport } from './WithholdingReport';
import { OwnersReport } from './OwnersReport';
import { AuditLog } from '../settings/AuditTab';
import { Badge, EmptyState, StatCard, Tabs } from '../../components/ui/feedback';
import { Button } from '../../components/ui/primitives';
import { Table, Td, Th } from '../../components/ui/DataTable';
import type { Payment } from '../../types/models';

/* ============================================================
   REPORTS — OFFICE ACCOUNT scope. Tabs:
   1 P&L · 2 Income · 3 Expenses · 4 Clients · 5 Aging ·
   6 Balance Sheet · 7 Deposits.
   P&L / Income / Expenses show OFFICE performance only:
   office commissions (computed on collected rent + explicit
   Commission receipts), office fees and expenses charged to the
   Office account (Payer: Office). Rent collected for owners and
   owner/tenant-borne expenses are pass-throughs shown as memo
   lines only — Owner & Tenant Statements stay the dedicated
   views for those balances.
   ============================================================ */

type TabKey = 'pl' | 'income' | 'expenses' | 'clients' | 'reservations' | 'aging' | 'balance' | 'deposits' | 'ar' | 'withholding' | 'owners' | 'audit';

/** all financial reports live in one group (second-level pills) */
const FINANCIAL_KEYS: TabKey[] = ['withholding', 'ar', 'aging', 'balance', 'expenses', 'income', 'pl'];
const isFinancial = (k: TabKey) => FINANCIAL_KEYS.includes(k);

export function ReportsPage() {
  const { units, contracts, reservations, clients, expenseCategories, agreements, owners: ownersList } = useDataStore();
  const lang = useLangStore((s) => s.lang);
  const ensure = usePaymentsCache((s) => s.ensure);
  const invalidate = usePaymentsCache((s) => s.invalidate);

  const today = todayISO();
  const [tab, setTab] = useState<TabKey>('pl');
  const [preset, setPreset] = useState<RangePreset>('month');
  const [from, setFrom] = useState(presetRange('month', today).from);
  const [to, setTo] = useState(today);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    ensure(to)
      .then((entry) => {
        if (alive) setPayments(entry.payments);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [ensure, to]);

  const period = useMemo(() => ({ from, to }), [from, to]);
  // consolidated figures (memo lines + balance sheet inputs)
  const F = useMemo(() => figures(contracts, reservations, payments, units, period), [contracts, reservations, payments, units, period]);
  // OFFICE ACCOUNT performance — the basis of P&L / Income / Expenses
  const OF = useMemo(() => officeFigures(contracts, payments, units, period, agreements), [contracts, payments, units, period, agreements]);
  const entries = useMemo(() => buildAging(contracts, reservations, payments, units, clients, to), [contracts, reservations, payments, units, clients, to]);
  const buckets = useMemo(() => agingBuckets(entries), [entries]);

  /** OFFICE income rows: computed commission on every rent receipt +
   *  explicit office income categories (Commission, Key Holder Fee,
   *  Cleaning Fee, Other). Rent itself is a pass-through (memo). */
  const incomeRows = useMemo(() => {
    const out: { date: string; receipt: string; category: string; client: string; unit: string; method: string; amount: number }[] = [];
    payments
      .filter((p) => p.type === 'income' && !isDeposit(p) && p.date >= (from || '0000-01-01') && p.date <= to)
      .sort((a, b) => b.date.localeCompare(a.date))
      .forEach((p) => {
        const u = p.unitId ? units.find((x) => x.id === p.unitId) : undefined;
        const con = p.contractId ? contracts.find((c) => c.id === p.contractId) : undefined;
        const c = p.clientId ? clients.find((x) => x.id === p.clientId) : undefined;
        const who = con?.tenantName || c?.name || '';
        const code = u ? unitCode(u) : '';
        const cat = p.category || 'Rent';
        if (cat === 'Rent') {
          const comm = commissionForPayment(p, u, con);
          if (comm > 0) {
            out.push({
              date: p.date,
              receipt: p.receiptNo || '',
              category: `${t('commissionOnRentL')} (${commissionPctFor(p, u, con, agreements).toFixed(1)}%)`,
              client: who,
              unit: code,
              method: p.method || '',
              amount: comm,
            });
          }
        } else {
          out.push({
            date: p.date,
            receipt: p.receiptNo || '',
            category: catLabel(cat, t),
            client: who,
            unit: code,
            method: p.method || '',
            amount: Number(p.amount || 0),
          });
        }
      });
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [payments, from, to, units, contracts, clients, lang, t]);

  /** OFFICE expenses only: Payer = Office. Deposit settlements and
   *  non-cash adjustments are liability movements, never expenses. */
  const expenseRows = useMemo(
    () =>
      payments
        .filter(
          (p) =>
            p.type === 'expense' &&
            p.payer === 'office' &&
            !isDepositSettlement(p) &&
            !isNonCashAdjustment(p) &&
            p.date >= (from || '0000-01-01') &&
            p.date <= to,
        )
        .sort((a, b) => b.date.localeCompare(a.date))
        .map((p) => {
          const u = p.unitId ? units.find((x) => x.id === p.unitId) : undefined;
          return {
            date: p.date,
            receipt: p.receiptNo || '',
            category: expenseCategoryName(p, expenseCategories, lang),
            unit: u ? unitCode(u) : '',
            method: p.method || '',
            notes: p.notes || '',
            amount: Number(p.amount || 0),
          };
        }),
    [payments, from, to, units, expenseCategories, lang],
  );

  const incomeCats = useMemo(() => {
    const m = new Map<string, { amount: number; count: number }>();
    incomeRows.forEach((r) => {
      const v = m.get(r.category) || { amount: 0, count: 0 };
      v.amount += r.amount;
      v.count += 1;
      m.set(r.category, v);
    });
    return [...m.entries()].map(([name, v]) => ({ name, amount: v.amount, count: v.count })).sort((a, b) => b.amount - a.amount);
  }, [incomeRows]);

  const expenseCats = useMemo(
    () => expensesByCategory(
      payments.filter((p) => p.type === 'expense' && p.payer === 'office' && !isDepositSettlement(p) && !isNonCashAdjustment(p)),
      period,
      (p) => expenseCategoryName(p, expenseCategories, lang),
    ),
    [payments, period, expenseCategories, lang],
  );
  const clientRows = useMemo(
    () => clientReport(clients, contracts, reservations, payments, units, period),
    [clients, contracts, reservations, payments, units, period],
  );

  /* ---------- Accounts Receivable ---------- */
  const { rows: arRows, aging: arAging } = useMemo(
    () => buildReceivables({ contracts, reservations, payments, units, clients, agreements, owners: ownersList, asOf: to }),
    [contracts, reservations, payments, units, clients, agreements, ownersList, to],
  );
  const arSummary = useMemo(
    () => summarizeAR(arRows, arAging, units, contracts, agreements),
    [arRows, arAging, units, contracts, agreements],
  );

  /* ---------- Withholding Tax ---------- */
  const whtRows = useMemo(() => {
    return payments
      .filter((p) => p.type === 'income' && (p.withholdingAmount || 0) > 0 && p.date >= (from || '0000-01-01') && p.date <= to)
      .sort((a, b) => b.date.localeCompare(a.date))
      .map((p) => {
        const u = p.unitId ? units.find((x) => x.id === p.unitId) : undefined;
        const con = p.contractId ? contracts.find((c) => c.id === p.contractId) : undefined;
        const c = p.clientId ? clients.find((x) => x.id === p.clientId) : undefined;
        return {
          date: p.date,
          receipt: p.receiptNo || '',
          category: p.category || 'Rent',
          client: con?.tenantName || c?.name || p.ownerName || '—',
          unit: u ? unitCode(u) : '',
          method: p.method || '',
          gross: Number(p.amount || 0),
          rate: Number(p.withholdingRate || 0),
          tax: Number(p.withholdingAmount || 0),
          net: Number(p.amount || 0) - Number(p.withholdingAmount || 0),
        };
      });
  }, [payments, from, to, units, contracts, clients]);

  /* ---------- Balance Sheet (Office Account, as of `to`, same cached receipts) ---------- */
  const BS = useMemo(() => {
    // owners resolved through the owner directory (one owner = all their units)
    const dir = buildOwnerDirectory(agreements, units, ownersList);
    let ownerPayables = 0;
    let dueFromOwners = 0;
    const ownerRows = dir
      .map((o) => {
        const net = ownerUnitNet(o.unitIds, payments, units, contracts, agreements, to).net;
        return { owner: o.name, payable: Math.max(0, net), net };
      })
      .filter((r) => Math.abs(r.net) > 0.005);
    ownerRows.forEach((r) => {
      if (r.net > 0) ownerPayables += r.net;
      else dueFromOwners += -r.net;
    });
    // OFFICE receivables = commission slice of unpaid rent + overpaid owners.
    // The tenants' gross rent arrears belong to the owners, so they are memo only.
    const receivables = officeReceivable(entries, units, contracts, agreements) + dueFromOwners;
    const cash = F.cashBalance;
    const depositsHeld = F.depositsHeld;
    const withholdingCredit = F.withholdingCredit;
    // office retained earnings = balancing figure
    const officeEquity = cash + receivables + withholdingCredit - depositsHeld - ownerPayables;
    const totalAssets = cash + receivables + withholdingCredit;
    const totalLiab = depositsHeld + ownerPayables + officeEquity;
    return {
      cash, receivables, withholdingCredit, depositsHeld, ownerPayables, officeEquity, totalAssets, totalLiab,
      ownerRows: ownerRows.filter((r) => r.payable > 0.005).sort((a, b) => b.payable - a.payable),
      grossArrears: F.outstanding,
    };
  }, [units, payments, contracts, agreements, ownersList, entries, F]);

  const incomeTotal = incomeRows.reduce((a, r) => a + r.amount, 0);
  const expenseTotal = expenseRows.reduce((a, r) => a + r.amount, 0);
  const periodLabel = `${t('period')}: ${from || t('allTime')} → ${fmtDate(to)}`;

  const applyPreset = (k: RangePreset) => {
    const r = presetRange(k, today);
    setPreset(k);
    setFrom(r.from);
    setTo(r.to);
  };

  const labels = (titleEn: string, titleAr: string) => ({
    titleEn,
    titleAr,
    date: t('date'),
    receipt: t('receiptN'),
    category: t('category'),
    client: t('client'),
    unit: t('unit'),
    method: t('method'),
    notes: t('notes'),
    amount: t('amount'),
    total: t('total'),
    lineItem: t('lineItem'),
    netProfitLine: t('officeNetProfitL'),
    depositNote: t('excludedPayersNote'),
    cashBasis: t('cashBasis'),
    tenant: t('tenant'),
    phone: t('phone'),
    dueDate: t('dueDateL'),
    days: t('daysOverdue'),
    lastPayment: t('lastPaymentL'),
    totalPending: t('totalDueL'),
    asOf: t('asOf'),
    current: t('currentB'),
    d30: t('d1to30'),
    d60: t('d31to60'),
    d90: t('d61to90'),
    d120: t('d90plus'),
    future: t('futureB'),
    totalDueL: t('totalDueL'),
    clientID: t('clientID'),
    fullName: t('fullName'),
    contracts: t('contractsC'),
    reservations: t('resCountLbl'),
    totalBooked: t('totalBookedLbl'),
    totalPaid: t('totalSpentC'),
    commissionEarned: t('commissionEarnedL'),
    outstanding: t('outstanding'),
    balanceSheet: t('balanceSheet'),
    assets: t('assets'),
    liabilitiesEquity: t('liabilitiesEquity'),
    cashOnHand: t('cashOnHandB'),
    receivables: t('receivablesB'),
    depositsHeldB: t('depositsHeld'),
    ownerPayables: t('ownerPayables'),
    officeEquity: t('officeEquity'),
    totalAssets: t('totalAssets'),
    totalLiabEq: t('totalLiabEq'),
    bsBalanced: t('bsBalanced'),
    byOwnerLbl: t('byOwner'),
    // new report labels
    arTotalL: t('arTotalL'),
    arItemsL: t('arItemsL'),
    arOverdueL: t('arOverdueL'),
    arOfficeShareL: t('arOfficeShareL'),
    arOfficeShareNote: t('arOfficeShareNote'),
    arFilteredL: t('arFilteredL'),
    arAllTypes: t('arAllTypes'),
    arAllUnits: t('arAllUnits'),
    arNone: t('arNone'),
    arPartyL: t('arPartyL'),
    arRefL: t('arRefL'),
    arDaysOverdueL: t('arDaysOverdueL'),
    arTotalCol: t('arTotalCol'),
    arPaidCol: t('arPaidCol'),
    arRemainingCol: t('arRemainingCol'),
    whtCreditL: t('whtCreditL'),
    whtGrossL: t('whtGrossL'),
    whtTotalL: t('whtTotalL'),
    whtCreditNote: t('whtCreditNote'),
    receipts: t('receipts'),
    whtNone: t('whtNone'),
    ownersReportHint: t('ownersReportHint'),
    ownersActiveAgr: t('ownersActiveAgr'),
  });

  const printCurrent = () => {
    const L = labels(
      tab === 'pl'
        ? 'Profit & Loss — Office Account'
        : tab === 'income'
          ? 'Office Income Report'
          : tab === 'expenses'
            ? 'Office Expenses Report'
            : tab === 'clients'
              ? 'Client Report'
              : tab === 'reservations'
                ? 'Reservations & Occupancy Report'
                : tab === 'balance'
                  ? 'Balance Sheet — Office Account'
                  : tab === 'ar'
                    ? 'Accounts Receivable'
                    : tab === 'withholding'
                      ? 'Withholding Tax Report'
                      : tab === 'owners'
                        ? 'Owners Report'
                        : 'Audit Log',
      tab === 'pl'
        ? 'الأرباح والخسائر — حساب المكتب'
        : tab === 'income'
          ? 'تقرير دخل المكتب'
          : tab === 'expenses'
            ? 'تقرير مصروفات المكتب'
            : tab === 'clients'
              ? 'تقرير العملاء'
              : tab === 'balance'
                ? 'الميزانية العمومية — حساب المكتب'
                : tab === 'ar'
                  ? 'الذمم المدينة'
                  : tab === 'withholding'
                    ? 'تقرير ضريبة الخصم والإضافة'
                    : tab === 'owners'
                      ? 'تقرير الملاك'
                      : 'سجل التدقيق',
    );
    if (tab === 'pl') {
      printPL(
        [
          { label: t('officeRevenueL'), amount: OF.officeRevenue, cls: 'text-green' },
          { label: t('officeExpensesL'), amount: -OF.officeExpenses, cls: 'text-red' },
        ],
        OF.officeNetProfit,
        periodLabel,
        L,
      );
    } else if (tab === 'income') {
      printIncome(incomeRows, incomeTotal, periodLabel, L);
    } else if (tab === 'expenses') {
      printExpenses(expenseRows, expenseTotal, periodLabel, L);
    } else if (tab === 'clients') {
      printClients(
        clientRows.map((r) => ({
          code: r.client.clientCode || '',
          name: r.client.name || '',
          phone: r.client.phone || '',
          contracts: r.contracts,
          reservations: r.reservations,
          booked: r.booked,
          paid: r.paid,
          commission: r.commission,
          outstanding: r.outstanding,
        })),
        periodLabel,
        L,
      );
    } else if (tab === 'balance') {
      printBalanceSheet(BS, to, L);
    } else if (tab === 'ar') {
      printTableReport(
        'Accounts Receivable',
        'الذمم المدينة',
        periodLabel,
        [L.arPartyL, L.arRefL, L.arTotalCol, L.arPaidCol, L.arRemainingCol, L.arDaysOverdueL],
        arRows.map((r) => [r.party, r.ref, fmtMoney(r.total), fmtMoney(r.paid), fmtMoney(r.remaining), String(r.daysOverdue)]),
        `<td colspan="5">${L.arTotalL}</td><td class="text-right">${fmtMoney(arSummary.total)}</td>`,
        `<div class="os-summary"><div class="stat-card"><div class="stat-label">${L.arTotalL}</div><div class="stat-value">${fmtMoney(arSummary.total)}</div></div><div class="stat-card"><div class="stat-label">${L.arOverdueL}</div><div class="stat-value text-red">${fmtMoney(arSummary.overdueTotal)}</div></div><div class="stat-card"><div class="stat-label">${L.arOfficeShareL}</div><div class="stat-value text-amber">${fmtMoney(arSummary.officeShare)}</div></div></div>`,
      );
    } else if (tab === 'withholding') {
      const whtTotal = whtRows.reduce((a, r) => a + r.tax, 0);
      const whtGross = whtRows.reduce((a, r) => a + r.gross, 0);
      printTableReport(
        'Withholding Tax Report',
        'تقرير ضريبة الخصم والإضافة',
        periodLabel,
        [L.date, L.receipts, L.category, L.client, L.unit, L.method, L.whtGrossL, 'Rate %', L.whtTotalL, 'Net'],
        whtRows.map((r) => [fmtDate(r.date), r.receipt, r.category, r.client, r.unit, r.method, fmtMoney(r.gross), String(r.rate), fmtMoney(r.tax), fmtMoney(r.net)]),
        `<td colspan="7">${L.whtTotalL}</td><td class="text-right">${fmtMoney(whtTotal)}</td><td class="text-right"></td><td class="text-right"></td>`,
        `<div class="os-summary"><div class="stat-card"><div class="stat-label">${L.whtGrossL}</div><div class="stat-value">${fmtMoney(whtGross)}</div></div><div class="stat-card"><div class="stat-label">${L.whtTotalL}</div><div class="stat-value text-red">${fmtMoney(whtTotal)}</div></div><div class="stat-card"><div class="stat-label">${L.whtCreditL}</div><div class="stat-value text-green">${fmtMoney(whtTotal)}</div></div></div>`,
      );
    } else {
      printAging(
        entries,
        buckets,
        to,
        L,
        (d, isFuture) => (isFuture ? t('futureB') : d <= 0 ? t('currentLbl') : d <= 30 ? t('d1to30') : d <= 60 ? t('d31to60') : d <= 90 ? t('d61to90') : t('d90plus')),
      );
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[19px] font-extrabold text-ink">
            {t('reportsT')}{' '}
            <Badge tone="indigo" className="ms-1 !text-[10px]">{t('officeAccountL')}</Badge>
          </h1>
          <div className="text-[12px] text-ink2 mt-0.5">{t('officeScopeNote')}</div>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" icon={<RefreshCw size={14} />} onClick={async () => { invalidate(); const e = await ensure(to); setPayments(e.payments); }}>
            {t('reset')}
          </Button>
          {tab !== 'deposits' && tab !== 'reservations' && (
            <Button variant="secondary" size="sm" icon={<Printer size={14} />} onClick={printCurrent}>
              {t('print')} / PDF
            </Button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-2 bg-surface border border-line rounded-lg shadow-card p-3">
        <div className="flex rounded-full border border-line2 overflow-hidden text-[11.5px] font-bold">
          {([
            ['month', t('thisMonth')],
            ['90', t('last3Months')],
            ['year', t('thisYear')],
            ['all', t('allTime')],
          ] as [RangePreset, string][]).map(([k, label]) => (
            <button key={k} onClick={() => applyPreset(k)} className={`px-3 h-8 ${preset === k ? 'bg-accent text-white' : 'bg-surface text-ink2'}`}>
              {label}
            </button>
          ))}
        </div>
        <label className="text-[12px] font-semibold text-ink2">
          {t('from')}
          <input
            type="date"
            value={from}
            onChange={(e) => {
              setPreset('all');
              setFrom(e.target.value);
            }}
            className="block mt-1 h-9 px-3 bg-surface2 text-[13px] border border-line rounded-lg outline-none focus:border-accent"
          />
        </label>
        <label className="text-[12px] font-semibold text-ink2">
          {t('to')}
          <input
            type="date"
            value={to}
            onChange={(e) => {
              setPreset('all');
              setTo(e.target.value || today);
            }}
            className="block mt-1 h-9 px-3 bg-surface2 text-[13px] border border-line rounded-lg outline-none focus:border-accent"
          />
        </label>
        <span className="text-[11.5px] text-ink3 ms-1">{t('depositNote')}</span>
      </div>

      <Tabs
        active={isFinancial(tab) ? 'financial' : tab}
        onChange={(k) => setTab(k === 'financial' ? (isFinancial(tab) ? tab : 'pl') : (k as TabKey))}
        tabs={[
          { key: 'financial', label: lang === 'ar' ? 'التقارير المالية' : 'Financial Reports', icon: <BarChart3 size={14} /> },
          { key: 'clients', label: t('clientsReport'), icon: <Users size={14} /> },
          { key: 'reservations', label: t('reservationsReport'), icon: <CalendarDays size={14} /> },
          { key: 'deposits', label: t('depositsTabL'), icon: <PiggyBank size={14} /> },
          { key: 'owners', label: t('ownersReportT'), icon: <Users size={14} /> },
          { key: 'audit', label: t('hubLogs'), icon: <Hourglass size={14} /> },
        ]}
      />

      {isFinancial(tab) && (
        <div className="flex flex-wrap gap-2 -mt-2">
          {([
            ['withholding', t('whtReportT')],
            ['ar', t('arReportT')],
            ['aging', t('agingReport')],
            ['balance', t('balanceSheet')],
            ['expenses', t('expensesReport')],
            ['income', t('incomeReport')],
            ['pl', t('pl')],
          ] as [TabKey, string][]).map(([k, label]) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={`px-3.5 h-8 rounded-full border text-[12px] font-bold transition-colors ${tab === k ? 'bg-accent text-white border-accent' : 'bg-surface text-ink2 border-line2 hover:text-ink'}`}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {tab === 'pl' && (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
            <StatCard tone="green" label={t('officeRevenueL')} value={fmtMoney(OF.officeRevenue)} valueClass={signClass(OF.officeRevenue)} sub={`${t('commissionOnRentL')}: ${fmtMoney(OF.commissionOnRent)} + ${t('commissionReceiptsL')}: ${fmtMoney(OF.commissionReceipts)} + ${t('feeIncomeL')}: ${fmtMoney(OF.feeIncome)} · ${t('keyHolderFeeLbl')}: ${fmtMoney(OF.keyHolderFeesCollected)}`} />
            <StatCard tone="red" label={t('officeExpensesL')} value={fmtMoney(-OF.officeExpenses)} valueClass={signClass(-OF.officeExpenses)} />
            <StatCard tone="amber" label={t('passThroughRentL')} value={fmtMoney(OF.passThroughRent)} sub={t('officeScopeNote')} />
            <StatCard
              tone={OF.officeNetProfit >= 0 ? 'teal' : 'red'}
              label={t('officeNetProfitL')}
              value={fmtMoney(OF.officeNetProfit)}
              valueClass={OF.officeNetProfit >= 0 ? 'text-green' : 'text-red'}
              sub={`${t('officeRevenueL')} − ${t('officeExpensesL')}`}
            />
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
            <div className="xl:col-span-2 bg-surface border border-line rounded-lg shadow-card p-4">
              <div className="font-bold text-[13.5px] mb-3">{t('pl')} — {t('officeAccountL')}</div>
              <Table minWidth="520px">
                <thead>
                  <tr>
                    <Th>{t('lineItem')}</Th>
                    <Th right>{t('amount')}</Th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <Td>
                      <b>{t('officeRevenueL')}</b>
                    </Td>
                    <Td right mono className="!text-green font-bold">
                      {fmtMoney(OF.officeRevenue)}
                    </Td>
                  </tr>
                  <tr>
                    <Td className="ps-6">{t('commissionOnRentL')}</Td>
                    <Td right mono className="!text-green">
                      {fmtMoney(OF.commissionOnRent)}
                    </Td>
                  </tr>
                  <tr>
                    <Td className="ps-6">{t('commissionReceiptsL')}</Td>
                    <Td right mono className="!text-green">
                      {fmtMoney(OF.commissionReceipts)}
                    </Td>
                  </tr>
                  <tr>
                    <Td className="ps-6">{t('feeIncomeL')}</Td>
                    <Td right mono className="!text-green">
                      {fmtMoney(OF.feeIncome)}
                    </Td>
                  </tr>
                  <tr>
                    <Td className="ps-12">{t('keyHolderFeeLbl')} ({t('payStatusPaid')})</Td>
                    <Td right mono className="!text-green">
                      {fmtMoney(OF.keyHolderFeesCollected)}
                    </Td>
                  </tr>
                  <tr>
                    <Td className="ps-12 text-ink3">{t('keyHolderFeeLbl')} ({t('officeAccountL')})</Td>
                    <Td right mono className="text-ink3">
                      {fmtMoney(OF.keyHolderFeesAccrued)}
                    </Td>
                  </tr>
                  <tr>
                    <Td className="ps-6">{t('officeExpensesL')}</Td>
                    <Td right mono className="!text-red">
                      {fmtMoney(-OF.officeExpenses)}
                    </Td>
                  </tr>
                  <tr className="bg-surface2">
                    <Td>
                      <b>{t('officeNetProfitL')}</b>
                    </Td>
                    <Td right mono className={`font-bold ${OF.officeNetProfit >= 0 ? '!text-green' : '!text-red'}`}>
                      {fmtMoney(OF.officeNetProfit)}
                    </Td>
                  </tr>
                </tbody>
              </Table>
            </div>

            <div className="bg-surface border border-line rounded-lg shadow-card p-4">
              <div className="font-bold text-[13.5px] mb-3">{t('memo')} — {t('officeAccountL')}</div>
              <div className="flex flex-col gap-2.5 text-[12.5px]">
                <MemoRow label={t('passThroughRentL')} value={fmtMoney(OF.passThroughRent)} />
                <MemoRow label={t('ownerPayoutsLbl')} value={fmtMoney(OF.ownerPayouts)} />
                <MemoRow label={t('depositsHeld')} value={fmtMoney(OF.depositsHeld)} />
                <MemoRow label={t('collectedCash')} value={fmtMoney(F.collectedCash)} />
                <MemoRow label={t('cashBalance')} value={fmtMoney(F.cashBalance)} />
                <MemoRow label={t('outstandingDue')} value={fmtMoney(F.outstanding)} tone={F.outstanding > 0 ? 'red' : 'green'} />
                <div className="text-[11px] text-ink3 border-t border-line pt-2 mt-1">{t('excludedPayersNote')}</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'income' && (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
            <StatCard tone="green" label={t('officeRevenueL')} value={fmtMoney(incomeTotal)} valueClass={signClass(incomeTotal)} sub={t('officeAccountL')} />
            <StatCard tone="indigo" label={t('commissionOnRentL')} value={fmtMoney(OF.commissionOnRent)} sub={t('passThroughRentL') + ': ' + fmtMoney(OF.passThroughRent)} />
            <StatCard tone="blue" label={t('feeIncomeL')} value={fmtMoney(OF.feeIncome + OF.commissionReceipts)} sub={`${t('keyHolderFeeLbl')}: ${fmtMoney(OF.keyHolderFeesCollected)}`} />
            <StatCard tone="gray" label={t('depositsHeld')} value={fmtMoney(OF.depositsHeld)} sub={t('depositsNote')} />
          </div>

          <div className="bg-surface border border-line rounded-lg shadow-card p-4">
            <div className="font-bold text-[13.5px] mb-3">{t('incomeByCategory')}</div>
            {incomeCats.length === 0 ? (
              <EmptyState text={t('noIncome')} />
            ) : (
              <Table minWidth="520px">
                <thead>
                  <tr>
                    <Th>{t('category')}</Th>
                    <Th center>{t('countCol')}</Th>
                    <Th right>{t('amount')}</Th>
                  </tr>
                </thead>
                <tbody>
                  {incomeCats.map((c) => (
                    <tr key={c.name}>
                      <Td>
                        <Badge tone="green">{c.name}</Badge>
                      </Td>
                      <Td center>{c.count}</Td>
                      <Td right mono className="!text-green font-bold">
                        {fmtMoney(c.amount)}
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </div>

          <div className="bg-surface border border-line rounded-lg shadow-card p-4">
            <div className="font-bold text-[13.5px] mb-3">{t('incomeReportTotal')} ({incomeRows.length})</div>
            {incomeRows.length === 0 ? (
              <EmptyState text={loading ? t('loading') : t('noIncome')} />
            ) : (
              <Table minWidth="760px">
                <thead>
                  <tr>
                    <Th>{t('date')}</Th>
                    <Th>{t('receiptN')}</Th>
                    <Th>{t('category')}</Th>
                    <Th>{t('client')}</Th>
                    <Th>{t('unit')}</Th>
                    <Th>{t('method')}</Th>
                    <Th right>{t('amount')}</Th>
                  </tr>
                </thead>
                <tbody>
                  {incomeRows.map((r, i) => (
                    <tr key={`${r.receipt}-${i}`}>
                      <Td mono>{fmtDate(r.date)}</Td>
                      <Td mono>
                        <span className="text-[12px] font-semibold">{r.receipt || '—'}</span>
                      </Td>
                      <Td>{r.category}</Td>
                      <Td>{r.client || '—'}</Td>
                      <Td>
                        <span className="mono text-[12.5px] font-bold text-accent">{r.unit || '—'}</span>
                      </Td>
                      <Td>{r.method || '—'}</Td>
                      <Td right mono className="!text-green font-bold">
                        {fmtMoney(r.amount)}
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </div>
        </div>
      )}

      {tab === 'expenses' && (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
            <StatCard tone="red" label={t('officeExpensesL')} value={fmtMoney(-expenseTotal)} valueClass={signClass(-expenseTotal)} sub={`${expenseRows.length} ${t('expensesT')}`} />
            <StatCard tone="green" label={t('officeRevenueL')} value={fmtMoney(OF.officeRevenue)} />
            <StatCard tone="amber" label={t('passThroughRentL')} value={fmtMoney(OF.passThroughRent)} />
            <StatCard tone={OF.officeNetProfit >= 0 ? 'teal' : 'red'} label={t('officeNetProfitL')} value={fmtMoney(OF.officeNetProfit)} valueClass={OF.officeNetProfit >= 0 ? 'text-green' : 'text-red'} />
          </div>

          <div className="text-[11.5px] text-ink3 bg-surface border border-line rounded-lg px-3 py-2">
            {t('excludedPayersNote')} · {t('depositNote')}
          </div>

          <div className="bg-surface border border-line rounded-lg shadow-card p-4">
            <div className="font-bold text-[13.5px] mb-3">{t('expensesByCategory')}</div>
            {expenseCats.length === 0 ? (
              <EmptyState text={t('noExpensesR')} />
            ) : (
              <Table minWidth="520px">
                <thead>
                  <tr>
                    <Th>{t('category')}</Th>
                    <Th center>{t('countCol')}</Th>
                    <Th right>{t('amount')}</Th>
                    <Th right>{t('pctTotal')}</Th>
                  </tr>
                </thead>
                <tbody>
                  {expenseCats.map((c) => (
                    <tr key={c.name}>
                      <Td>
                        <Badge tone="red">{c.name}</Badge>
                      </Td>
                      <Td center>{c.count}</Td>
                      <Td right mono className="!text-red font-bold">
                        {fmtMoney(-c.amount)}
                      </Td>
                      <Td right mono>{expenseTotal ? ((c.amount * 100) / expenseTotal).toFixed(1) : 0}%</Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </div>

          <div className="bg-surface border border-line rounded-lg shadow-card p-4">
            <div className="font-bold text-[13.5px] mb-3">{t('expensesDetail')} ({expenseRows.length})</div>
            {expenseRows.length === 0 ? (
              <EmptyState text={loading ? t('loading') : t('noExpensesR')} />
            ) : (
              <Table minWidth="820px">
                <thead>
                  <tr>
                    <Th>{t('date')}</Th>
                    <Th>{t('receiptN')}</Th>
                    <Th>{t('category')}</Th>
                    <Th>{t('unit')}</Th>
                    <Th>{t('method')}</Th>
                    <Th>{t('notes')}</Th>
                    <Th right>{t('amount')}</Th>
                  </tr>
                </thead>
                <tbody>
                  {expenseRows.map((r, i) => (
                    <tr key={`${r.receipt}-${i}`}>
                      <Td mono>{fmtDate(r.date)}</Td>
                      <Td mono>
                        <span className="text-[12px] font-semibold">{r.receipt || '—'}</span>
                      </Td>
                      <Td>{r.category}</Td>
                      <Td>
                        <span className="mono text-[12.5px] font-bold text-accent">{r.unit || '—'}</span>
                      </Td>
                      <Td>{r.method || '—'}</Td>
                      <Td>
                        <span className="text-[12px]">{r.notes || '—'}</span>
                      </Td>
                      <Td right mono className="!text-red font-bold">
                        {fmtMoney(-r.amount)}
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </div>
        </div>
      )}

      {tab === 'clients' && (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
            <StatCard tone="blue" label={t('clientsCount')} value={String(clientRows.length)} />
            <StatCard tone="indigo" label={t('totalBookedLbl')} value={fmtMoney(clientRows.reduce((a, r) => a + r.booked, 0))} />
            <StatCard tone="green" label={t('commissionEarnedL')} value={fmtMoney(clientRows.reduce((a, r) => a + r.commission, 0))} sub={t('officeAccountL')} />
            <StatCard tone="red" label={t('outstandingDue')} value={fmtMoney(clientRows.reduce((a, r) => a + r.outstanding, 0))} />
          </div>

          <div className="bg-surface border border-line rounded-lg shadow-card p-4">
            <div className="font-bold text-[13.5px] mb-3">{t('clientReportLbl')} ({clientRows.length})</div>
            {clientRows.length === 0 ? (
              <EmptyState text={t('noClientsR')} />
            ) : (
              <Table minWidth="960px">
                <thead>
                  <tr>
                    <Th>{t('clientID')}</Th>
                    <Th>{t('fullName')}</Th>
                    <Th>{t('phone')}</Th>
                    <Th center>{t('contractsC')}</Th>
                    <Th center>{t('resCountLbl')}</Th>
                    <Th right>{t('totalBookedLbl')}</Th>
                    <Th right>{t('totalSpentC')}</Th>
                    <Th right>{t('commissionEarnedL')}</Th>
                    <Th right>{t('outstanding')}</Th>
                  </tr>
                </thead>
                <tbody>
                  {clientRows.map((r) => (
                    <tr key={r.client.id}>
                      <Td mono>
                        <span className="text-[12.5px] font-bold text-accent">{r.client.clientCode || '—'}</span>
                      </Td>
                      <Td>
                        <b>{r.client.name}</b>
                      </Td>
                      <Td mono>
                        <span className="text-[12px]">{r.client.phone || '—'}</span>
                      </Td>
                      <Td center>{r.contracts}</Td>
                      <Td center>{r.reservations}</Td>
                      <Td right mono>{fmtMoney(r.booked)}</Td>
                      <Td right mono className="!text-green font-bold">
                        {fmtMoney(r.paid)}
                      </Td>
                      <Td right mono className="!text-green font-bold">
                        {fmtMoney(r.commission)}
                      </Td>
                      <Td right mono className={r.outstanding > 0 ? '!text-red font-bold' : '!text-green font-bold'}>
                        {fmtMoney(-r.outstanding)}
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </div>
        </div>
      )}

      {tab === 'aging' && (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
            <StatCard tone="green" label={t('currentLbl')} value={fmtMoney(buckets.current)} sub={`${buckets.currentCount} · ${t('notDueYet')}`} />
            <StatCard tone="amber" label={t('d1to30')} value={fmtMoney(buckets.d30)} sub={`${buckets.d30Count} · ${t('overdueN')}`} />
            <StatCard tone="orange" label={t('d31to60')} value={fmtMoney(buckets.d60)} sub={`${buckets.d60Count} · ${t('overdueN')}`} />
            <StatCard tone="red" label={t('d61to90')} value={fmtMoney(buckets.d90)} sub={`${buckets.d90Count} · ${t('overdueN')}`} />
            <StatCard tone="purple" label={t('d90plus')} value={fmtMoney(buckets.d120)} sub={`${buckets.d120Count} · ${t('severelyOverdue')}`} />
            <StatCard tone="gray" label={t('futureB')} value={fmtMoney(buckets.future)} sub={`${buckets.futureCount} · ${t('notDueYet')}`} />
          </div>
          <div className="bg-surface border border-line rounded-lg shadow-card p-4">
            <div className="flex items-center justify-between gap-3 mb-3">
              <div className="font-bold text-[13.5px]">
                {t('totalDueL')}: <span className="num text-accent">{fmtMoney(buckets.total)}</span>
                <span className="text-ink3 font-semibold text-[12px] ms-3">+ {t('totalFutureL')}: <span className="num">{fmtMoney(buckets.future)}</span></span>
              </div>
              <div className="text-[11.5px] text-ink3">
                {t('asOf')} {fmtDate(to)}
              </div>
            </div>
            <AgingTable entries={entries} loading={loading} />
          </div>
        </div>
      )}

      {tab === 'balance' && (
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <div className="text-[12px] text-ink2">
              {t('officeAccountL')} · {t('asOf')} <b>{fmtDate(to)}</b> · {t('cashBasis')}
            </div>
            <Badge tone={Math.abs(BS.totalAssets - BS.totalLiab) < 0.01 ? 'green' : 'red'}>{t('bsBalanced')}</Badge>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            {/* Assets */}
            <div className="bg-surface border border-line rounded-lg shadow-card p-4">
              <div className="font-bold text-[13.5px] mb-3">{t('assets')}</div>
              <Table minWidth="380px">
                <thead>
                  <tr>
                    <Th>{t('lineItem')}</Th>
                    <Th right>{t('amount')}</Th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <Td>{t('cashOnHandB')}</Td>
                    <Td right mono className="!text-green font-bold">{fmtMoney(BS.cash)}</Td>
                  </tr>
                  <tr>
                    <Td>{t('receivablesB')}</Td>
                    <Td right mono className={BS.receivables > 0 ? '!text-green font-bold' : 'font-bold'}>{fmtMoney(BS.receivables)}</Td>
                  </tr>
                  <tr className="bg-surface2">
                    <Td>
                      <b>{t('totalAssets')}</b>
                    </Td>
                    <Td right mono className="font-extrabold">{fmtMoney(BS.totalAssets)}</Td>
                  </tr>
                </tbody>
              </Table>
              <div className="text-[11px] text-ink3 mt-2">{t('cashBalanceNote')}</div>
              <div className="text-[11px] text-ink3 mt-1">{t('memo')}: {t('grossArrearsL')} {fmtMoney(BS.grossArrears)} — {t('grossArrearsNote')}</div>
            </div>

            {/* Liabilities & Equity */}
            <div className="bg-surface border border-line rounded-lg shadow-card p-4">
              <div className="font-bold text-[13.5px] mb-3">{t('liabilitiesEquity')}</div>
              <Table minWidth="380px">
                <thead>
                  <tr>
                    <Th>{t('lineItem')}</Th>
                    <Th right>{t('amount')}</Th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <Td>{t('depositsHeld')}</Td>
                    <Td right mono className="!text-green font-bold">{fmtMoney(BS.depositsHeld)}</Td>
                  </tr>
                  <tr>
                    <Td>{t('ownerPayables')}</Td>
                    <Td right mono className="!text-green font-bold">{fmtMoney(BS.ownerPayables)}</Td>
                  </tr>
                  <tr>
                    <Td>{t('officeEquity')}</Td>
                    <Td right mono className={BS.officeEquity >= 0 ? '!text-green font-bold' : '!text-red font-bold'}>
                      {fmtMoney(BS.officeEquity)}
                    </Td>
                  </tr>
                  <tr className="bg-surface2">
                    <Td>
                      <b>{t('totalLiabEq')}</b>
                    </Td>
                    <Td right mono className="font-extrabold">{fmtMoney(BS.totalLiab)}</Td>
                  </tr>
                </tbody>
              </Table>
              <div className="text-[11px] text-ink3 mt-2">{t('depositNote')}</div>
            </div>
          </div>

          {BS.ownerRows.length > 0 && (
            <div className="bg-surface border border-line rounded-lg shadow-card p-4">
              <div className="font-bold text-[13.5px] mb-3">{t('ownerPayables')} — {t('byOwner')}</div>
              <Table minWidth="460px">
                <thead>
                  <tr>
                    <Th>{t('ownerCol')}</Th>
                    <Th right>{t('netBalance')}</Th>
                    <Th right>{t('ownerPayables')}</Th>
                  </tr>
                </thead>
                <tbody>
                  {BS.ownerRows.map((r) => (
                    <tr key={r.owner}>
                      <Td>
                        <b>{r.owner}</b>
                      </Td>
                      <Td right mono>{fmtMoney(r.net)}</Td>
                      <Td right mono className="!text-amber font-bold">{fmtMoney(r.payable)}</Td>
                    </tr>
                  ))}
                  <tr className="bg-surface2">
                    <Td colSpan={2}>
                      <b>{t('total')}</b>
                    </Td>
                    <Td right mono className="font-extrabold">{fmtMoney(BS.ownerPayables)}</Td>
                  </tr>
                </tbody>
              </Table>
            </div>
          )}
        </div>
      )}

      {tab === 'reservations' && <ReservationsReport payments={payments} from={from} to={to} />}

      {tab === 'deposits' && <DepositReport />}
      {tab === 'ar' && <ARTable rows={arRows} summary={arSummary} from={from} to={to} />}
      {tab === 'withholding' && <WithholdingReport rows={whtRows} from={from} to={to} />}
      {tab === 'owners' && <OwnersReport />}
      {tab === 'audit' && <AuditLog />}
    </div>
  );
}

function MemoRow({ label, value, tone }: { label: string; value: string; tone?: 'red' | 'green' }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-ink2">{label}</span>
      <span className={`num font-bold ${tone === 'red' ? 'text-red' : tone === 'green' ? 'text-green' : 'text-ink'}`}>{value}</span>
    </div>
  );
}
