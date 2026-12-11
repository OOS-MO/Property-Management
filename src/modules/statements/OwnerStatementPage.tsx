import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Printer, Send } from 'lucide-react';
import { useDataStore } from '../../store/data';
import { useLangStore, t } from '../../lib/i18n';
import { toast } from '../../store/toast';
import { fmtDate, fmtMoney, todayISO } from '../../lib/format';
import { unitAddress, unitCode } from '../../lib/codes';
import { fetchOwnerPayments } from '../../services/queries';
import { Badge, EmptyState, StatCard } from '../../components/ui/feedback';
import { Button } from '../../components/ui/primitives';
import { Table, TableWrap, Td, Th } from '../../components/ui/DataTable';
import { Combobox, type ComboItem } from '../../components/ui/Combobox';
import { TransferForm } from '../payments/TransferForm';
import { printOwnerStatement, type StatementMovement } from '../../lib/print/statements';
import { buildOwnerStatement } from '../../lib/ownerStatement';
import { occupancyRows, reservationPaymentStatus } from '../../lib/stays';
import type { Payment, Reservation, Unit } from '../../types/models';

/* ============================================================
   OWNER STATEMENT — Payable account (normal balance = CR).
   · search by owner name, unit code (incl. custom numeric codes)
     and address — two owners sharing a name are separated by phone
   · filter the statement to one unit or a subset of units
   · CR: collected rent / credits attributable to the owner
   · DR: office commission, owner-borne expenses, payouts, and the
     Key Holder Fee of key-holder agreements (office income)
   · deposits and their settlements never touch the owner P&L
   ============================================================ */

interface OwnerRec {
  key: string;
  name: string;
  phone: string;
}

function ownerKeyOf(name: string, phone?: string | null): string {
  return `${name}::${phone || ''}`;
}

export function OwnerStatementPage() {
  const { units, agreements, expenseCategories, reservations, clients } = useDataStore();
  const lang = useLangStore((s) => s.lang);

  const [ownerKey, setOwnerKey] = useState('');
  const [ownerQuery, setOwnerQuery] = useState('');
  const [unitQuery, setUnitQuery] = useState('');
  const [addressQuery, setAddressQuery] = useState('');
  const [selectedUnits, setSelectedUnits] = useState<string[] | 'all'>('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState(todayISO());
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);

  /** every distinct owner (name + phone) from agreements and units */
  const owners = useMemo(() => {
    const map = new Map<string, OwnerRec>();
    agreements.forEach((a) => {
      if (!a.ownerName) return;
      const key = ownerKeyOf(a.ownerName, a.ownerPhone);
      if (!map.has(key)) map.set(key, { key, name: a.ownerName, phone: a.ownerPhone || '' });
    });
    units.forEach((u) => {
      const name = u.ownerName || u.owner;
      if (!name) return;
      const key = ownerKeyOf(name, u.ownerPhone);
      if (!map.has(key)) map.set(key, { key, name, phone: u.ownerPhone || '' });
    });
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [agreements, units]);

  useEffect(() => {
    if (!ownerKey && owners.length) setOwnerKey(owners[0].key);
  }, [owners, ownerKey]);

  const owner = owners.find((o) => o.key === ownerKey) || null;
  const ownerName = owner?.name || '';

  /** units of this owner — a shared name is split by phone when known */
  const ownerUnits = useMemo(
    () =>
      units.filter((u) => {
        const name = u.ownerName || u.owner;
        if (name !== ownerName) return false;
        if (owner?.phone && u.ownerPhone) return u.ownerPhone === owner.phone;
        return true;
      }),
    [units, ownerName, owner],
  );

  /** unit / address search narrows the selectable chips */
  const visibleUnits = useMemo(() => {
    const q = unitQuery.trim().toLowerCase();
    const aq = addressQuery.trim().toLowerCase();
    return ownerUnits.filter((u) => {
      if (q && !unitCode(u).toLowerCase().includes(q) && !(u.unitNo || '').toLowerCase().includes(q) && !u.id.toLowerCase().includes(q)) return false;
      if (aq && !unitAddress(u).toLowerCase().includes(aq)) return false;
      return true;
    });
  }, [ownerUnits, unitQuery, addressQuery]);

  const unitIds = useMemo(() => (selectedUnits === 'all' ? ownerUnits.map((u) => u.id) : selectedUnits), [ownerUnits, selectedUnits]);

  const load = useCallback(async () => {
    if (!ownerName) return;
    setLoading(true);
    try {
      const all = await fetchOwnerPayments(ownerName, ownerUnits.map((u) => u.id));
      setPayments(all.filter((p) => (!from || p.date >= from) && (!to || p.date <= to)).sort((a, b) => a.date.localeCompare(b.date)));
    } catch (e) {
      toast('Load failed: ' + (e as Error).message, 'error');
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ownerName, from, to, ownerUnits.map((u) => u.id).join(',')]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    // keep the unit selection valid when the owner changes
    setSelectedUnits('all');
    setUnitQuery('');
    setAddressQuery('');
  }, [ownerKey]);

  const { rows, totals } = useMemo(
    () =>
      buildOwnerStatement({
        payments,
        units,
        agreements,
        expenseCategories,
        unitIds,
        from,
        to,
        lang,
        t,
      }),
    [payments, units, agreements, expenseCategories, unitIds, from, to, lang, t],
  );

  /** stays of the selected units with their payment status (Paid / Partial / Unpaid) */
  const stays = useMemo(() => occupancyRows(units, reservations, [], clients, payments, unitIds), [units, reservations, clients, payments, unitIds]);
  const stayTotals = useMemo(
    () => ({
      paid: stays.filter((s) => s.paymentStatus === 'paid').length,
      partial: stays.filter((s) => s.paymentStatus === 'partial').length,
      unpaid: stays.filter((s) => s.paymentStatus === 'unpaid').length,
    }),
    [stays],
  );

  const ownerItems: ComboItem[] = owners
    .filter((o) => {
      const q = ownerQuery.trim().toLowerCase();
      if (!q) return true;
      return o.name.toLowerCase().includes(q) || o.phone.toLowerCase().includes(q);
    })
    .map((o) => ({
      key: o.key,
      title: o.name,
      subtitle: o.phone || '',
      trailing: `${units.filter((x) => (x.ownerName || x.owner) === o.name).length} ${t('units')}`,
    }));

  const address = useMemo(() => {
    const scoped = selectedUnits === 'all' ? ownerUnits : ownerUnits.filter((u) => selectedUnits.includes(u.id));
    if (scoped.length === 0) return '';
    const first = unitAddress(scoped[0]);
    return scoped.length > 1 ? `${first} (+${scoped.length - 1})` : first;
  }, [ownerUnits, selectedUnits]);

  const printRows: StatementMovement[] = rows.map((r) => ({
    date: r.date,
    dueDate: r.dueDate,
    receipt: r.receipt,
    type: r.type,
    unit: r.unit,
    method: r.method,
    desc: r.desc,
    dr: r.dr,
    cr: r.cr,
    balance: r.balance,
    balanceSide: r.balanceSide,
    cls: r.cls,
  }));

  if (owners.length === 0) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-[19px] font-extrabold text-ink">{t('nav_owner_statement')}</h1>
        <div className="bg-surface border border-line rounded-lg shadow-card">
          <EmptyState text={`${t('noData')} — ${t('nav_owner_agreements')}`} />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[19px] font-extrabold text-ink">
          {t('nav_owner_statement')} <span className="text-[12px] font-semibold text-ink3 ms-1">EGP</span>
        </h1>
        <div className="flex gap-2 print:hidden">
          <Button variant="secondary" size="sm" icon={<Printer size={14} />} onClick={() => printOwnerStatement(ownerName, address, printRows, totals, from, to)}>
            {t('printStatement')}
          </Button>
          <Button variant="primary" size="sm" icon={<Send size={14} />} onClick={() => setTransferOpen(true)}>
            {t('recordTransferOwner')}
          </Button>
        </div>
      </div>

      {/* filters — owner name / unit code / address / unit subset */}
      <div className="bg-surface border border-line rounded-lg shadow-card p-3 print:hidden flex flex-col gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-72">
            <div className="text-[12px] font-semibold text-ink2 mb-1.5">{t('ownerCol')}</div>
            <Combobox
              value={ownerName}
              items={ownerItems}
              filter={(it, q) => (it.title + ' ' + (it.subtitle || '')).toLowerCase().includes(q)}
              onPick={(key) => setOwnerKey(key)}
            />
          </div>
          <label className="text-[12px] font-semibold text-ink2">
            {t('unitCode')}
            <input
              value={unitQuery}
              onChange={(e) => setUnitQuery(e.target.value)}
              placeholder="0001 / MB1-1-109"
              className="block mt-1 h-9 px-3 w-44 bg-surface2 text-[13px] border border-line rounded-lg outline-none focus:border-accent"
            />
          </label>
          <label className="text-[12px] font-semibold text-ink2">
            {t('address')}
            <input
              value={addressQuery}
              onChange={(e) => setAddressQuery(e.target.value)}
              className="block mt-1 h-9 px-3 w-56 bg-surface2 text-[13px] border border-line rounded-lg outline-none focus:border-accent"
            />
          </label>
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

        {/* unit subset filter — all units or only the selected ones */}
        {ownerUnits.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5 border-t border-line pt-2.5">
            <span className="text-[11.5px] font-semibold text-ink2 me-1">{t('agreementUnits')}:</span>
            <button
              type="button"
              onClick={() => setSelectedUnits('all')}
              className={`px-2.5 h-7 rounded-full border text-[11.5px] font-bold ${selectedUnits === 'all' ? 'bg-accent text-white border-accent' : 'bg-surface text-ink2 border-line'}`}
            >
              {t('all')}
            </button>
            {visibleUnits.map((u) => {
              const active = selectedUnits === 'all' ? ownerUnits.map((x) => x.id) : selectedUnits;
              const on = active.includes(u.id);
              return (
                <button
                  key={u.id}
                  type="button"
                  title={unitAddress(u)}
                  onClick={() => setSelectedUnits(on ? active.filter((id) => id !== u.id) : [...active, u.id])}
                  className={`px-2.5 h-7 rounded-full border text-[11.5px] font-bold mono ${on ? 'bg-accent text-white border-accent' : 'bg-surface text-ink2 border-line'}`}
                >
                  {unitCode(u)}
                </button>
              );
            })}
            {visibleUnits.length === 0 && <span className="text-[11px] text-ink3">{t('noData')}</span>}
          </div>
        )}
      </div>

      {/* header bar — NAME on the right, ADDRESS on the left (also shown in print) */}
      <div className="bg-surface border border-line rounded-lg shadow-card px-4 py-3 print:shadow-none">
        <div dir="ltr" className="flex items-start justify-between gap-4">
          <div className="text-left">
            <div className="text-[9.5px] font-bold text-ink3 uppercase tracking-wider">{t('address')}</div>
            <div className="text-[12.5px] font-semibold text-ink">{address || '—'}</div>
          </div>
          <div className="text-right">
            <div className="text-[9.5px] font-bold text-ink3 uppercase tracking-wider">{t('ownerCol')}</div>
            <div className="font-extrabold text-accent text-[17px] leading-tight">{ownerName}</div>
            {owner?.phone && <div className="mono text-[11px] text-ink2" dir="ltr">{owner.phone}</div>}
          </div>
        </div>
        <div className="text-center text-[11.5px] text-ink3 mt-1.5">
          {t('ownerStatementT')} · {t('period')}: {from ? fmtDate(from) : t('beginning')} → {fmtDate(to)}
        </div>
      </div>

      {/* DR / CR legend — also rendered in print */}
      <div className="bg-surface border border-line rounded-lg px-4 py-2.5 text-[11.5px] text-ink2 leading-relaxed print:shadow-none print:border-0 print:px-0">
        <b className="text-green">{t('crL')}</b> = {t('incomeT')} · <b className="text-red">{t('drL')}</b> = {t('commissionI')} / {t('expense')} / {t('payoutToOwner')} / {t('keyHolderFeeCharged')} · {t('balanceRunning')} = {t('crL')} − {t('drL')} ({t('payableL')})
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-7 gap-3 print:hidden">
        <StatCard tone="green" label={`${t('totalIncomeLbl')} (${t('crL')})`} value={fmtMoney(totals.totalIncome)} sub={`${rows.filter((r) => r.cr > 0 && r.type === t('incomeT')).length} ${t('movements')}`} />
        <StatCard tone="red" label={`${t('totalExpensesLbl')} (${t('drL')})`} value={fmtMoney(totals.totalExpense)} sub={t('payerOwner')} />
        <StatCard tone="amber" label={t('commissionLbl')} value={fmtMoney(totals.commission)} />
        <StatCard tone="orange" label={t('keyHolderFeeCharged')} value={fmtMoney(totals.keyHolderFees)} sub={t('keyHolderFeeNote')} />
        <StatCard tone="blue" label={t('alreadyTransferred')} value={fmtMoney(totals.transferred)} />
        <StatCard tone="gray" label={t('depositsHeld')} value={fmtMoney(totals.depositsHeld)} sub={t('depositsNote')} />
        <StatCard tone="indigo" label={t('ownerCol')} value={String(selectedUnits === 'all' ? ownerUnits.length : selectedUnits.length)} sub={t('units')} />
      </div>

      {/* BIG net balance card — green when owed TO the owner (CR), red when overdrawn (DR) */}
      <div
        className={`bg-surface border rounded-lg shadow-card px-5 py-4 flex flex-wrap items-center justify-between gap-3 print:border-2 ${
          totals.netBalance >= 0 ? 'border-green' : 'border-red'
        }`}
      >
        <div>
          <div className="text-[13px] font-bold text-ink2">
            {t('netBalance')} <span className={`text-[11px] font-extrabold ${totals.netBalance >= 0 ? 'text-green' : 'text-red'}`}>({totals.netBalance >= 0 ? t('crL') : t('drL')})</span>
          </div>
          <div className="text-[11.5px] text-ink3">{totals.netBalance > 0 ? t('owedToOwner') : t('settled')}</div>
        </div>
        <div className={`num text-[34px] leading-tight font-extrabold ${totals.netBalance >= 0 ? 'text-green' : 'text-red'}`}>
          {fmtMoney(Math.abs(totals.netBalance))}
        </div>
      </div>

      {/* stays with payment status */}
      {stays.length > 0 && (
        <div className="bg-surface border border-line rounded-lg shadow-card p-4 print:hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="font-bold text-[13.5px]">{t('portalOccupancy')} ({stays.length})</div>
            <div className="flex gap-1.5">
              <Badge tone="green">{t('payStatusPaid')}: {stayTotals.paid}</Badge>
              <Badge tone="orange">{t('payStatusPartial')}: {stayTotals.partial}</Badge>
              <Badge tone="red">{t('payStatusUnpaid')}: {stayTotals.unpaid}</Badge>
            </div>
          </div>
          <TableWrap className="!max-h-72">
            <Table minWidth="760px">
              <thead>
                <tr>
                  <Th>{t('unit')}</Th>
                  <Th>{t('occupant')}</Th>
                  <Th>{t('checkInOut')}</Th>
                  <Th right>{t('totalLbl')}</Th>
                  <Th right>{t('totalPaidLbl')}</Th>
                  <Th right>{t('balanceL')}</Th>
                  <Th>{t('filterPayStatusL')}</Th>
                </tr>
              </thead>
              <tbody>
                {stays.map((s) => (
                  <tr key={s.key}>
                    <Td><span className="mono text-[12.5px] font-bold text-accent">{s.unitCode}</span></Td>
                    <Td>{s.occupant || '—'}</Td>
                    <Td mono>{fmtDate(s.checkIn)} → {fmtDate(s.checkOut)}</Td>
                    <Td right mono>{fmtMoney(s.amount)}</Td>
                    <Td right mono className="!text-green">{fmtMoney(s.paid)}</Td>
                    <Td right mono className={s.balance > 0 ? '!text-red font-bold' : ''}>{fmtMoney(s.balance)}</Td>
                    <Td>
                      {s.paymentStatus === 'paid' ? <Badge tone="green">{t('payStatusPaid')}</Badge>
                        : s.paymentStatus === 'partial' ? <Badge tone="orange">{t('payStatusPartial')}</Badge>
                          : <Badge tone="red">{t('payStatusUnpaid')}</Badge>}
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </TableWrap>
        </div>
      )}

      <div className="bg-surface border border-line rounded-lg shadow-card p-4 print:shadow-none print:border-0 print:p-0">
        <div className="font-bold text-[13.5px] mb-3 print:hidden">{t('movements')} ({rows.length})</div>
        {rows.length === 0 ? (
          <EmptyState text={loading ? t('loading') : t('noMovements')} />
        ) : (
          <TableWrap className="!max-h-none">
            <Table minWidth="1000px">
              <thead>
                <tr>
                  <Th>{t('date')}</Th>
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
                    <Td mono><span className="text-[12px]">{m.receipt || '—'}</span></Td>
                    <Td>
                      <Badge tone={m.cr > 0 ? 'green' : m.type === t('payoutToOwner') ? 'blue' : m.type === t('commissionI') || m.type === t('keyHolderFeeCharged') ? 'amber' : 'red'}>{m.type}</Badge>
                    </Td>
                    <Td><span className="mono text-[12.5px] font-bold text-accent">{m.unit}</span></Td>
                    <Td>{m.method || '—'}</Td>
                    <Td>{m.desc}</Td>
                    <Td right mono className={m.dr > 0 ? '!text-red font-bold' : ''}>{m.dr > 0 ? fmtMoney(m.dr) : '—'}</Td>
                    <Td right mono className={m.cr > 0 ? '!text-green font-bold' : ''}>{m.cr > 0 ? fmtMoney(m.cr) : '—'}</Td>
                    <Td right mono className="font-bold">
                      {fmtMoney(Math.abs(m.balance || 0))}{' '}
                      <span className={`text-[10px] font-extrabold ${m.balanceSide === 'DR' ? 'text-red' : 'text-green'}`}>{m.balanceSide}</span>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </TableWrap>
        )}
      </div>

      {transferOpen && (
        <TransferForm
          owner={ownerName}
          onClose={() => setTransferOpen(false)}
          onSaved={() => load()}
        />
      )}
    </div>
  );
}
