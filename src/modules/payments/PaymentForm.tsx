import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, Printer } from 'lucide-react';
import { Modal } from '../../components/ui/Modal';
import { Button, Field, FormRow, Input, Select, Textarea } from '../../components/ui/primitives';
import { Combobox, type ComboItem } from '../../components/ui/Combobox';
import { useDataStore } from '../../store/data';
import { useSettingsStore } from '../../store/settings';
import { useAuthStore } from '../../store/auth';
import { useLangStore, t } from '../../lib/i18n';
import { toast } from '../../store/toast';
import { fmtDate, fmtMoney, fmtMoneyNegative, todayISO } from '../../lib/format';
import { unitCode } from '../../lib/codes';
import { scheduleTotal, paidForContract } from '../../lib/schedule';
import { INCOME_CATS, TRANSFER_CATS, createPayment, updatePayment, PaymentValidationError, catLabel, type PaymentDraft } from '../../services/payments';
import { peekReceiptMaxima } from '../../services/queries';
import { printPaymentReceipt } from '../../lib/print/receipts';
import { confirmDialog } from '../../components/ui/Confirm';
import { getClient, getContract } from '../../lib/selectors';
import type { Payment } from '../../types/models';

export function PaymentForm({
  editing,
  prefill,
  onClose,
  onSaved,
}: {
  editing?: Payment;
  prefill?: { contractId?: string; reservationId?: string; clientId?: string; unitId?: string; type?: 'income' | 'expense' | 'owner_share' };
  onClose: () => void;
  onSaved: (id?: string) => void;
}) {
  const { units, clients, contracts, reservations, expenseCategories } = useDataStore();
  const settings = useSettingsStore((s) => s.settings);
  const currentUser = useAuthStore((s) => s.currentUser);
  const lang = useLangStore((s) => s.lang);

  const methods = settings.paymentMethods?.length
    ? settings.paymentMethods
    : ['Cash', 'Bank Transfer', 'InstaPay', 'Vodafone Cash', 'Card'];
  const banks = settings.bankNames || [];

  const p = editing;
  const initContract = p?.contractId || prefill?.contractId || '';
  const initRes = p?.reservationId || prefill?.reservationId || '';
  const initClient = p?.clientId || prefill?.clientId || '';

  const [type, setType] = useState<NonNullable<Payment['type']>>(p?.type || prefill?.type || 'income');
  const [date, setDate] = useState(p?.date || todayISO());
  const [receipt, setReceipt] = useState(p?.receiptNo || '');
  const [category, setCategory] = useState(p?.category || 'Rent');
  const [categoryId, setCategoryId] = useState(p?.categoryId || '');
  const [contractId, setContractId] = useState(initContract);
  const [contractQuery, setContractQuery] = useState('');
  const [reservationId, setReservationId] = useState(initRes);
  const [resQuery, setResQuery] = useState('');
  const [clientId, setClientId] = useState(initClient);
  const [clientQuery, setClientQuery] = useState('');
  const [unitId, setUnitId] = useState(p?.unitId || prefill?.unitId || '');
  const [amount, setAmount] = useState(p ? String(Number(p.amount)) : '');
  const [method, setMethod] = useState(p?.method || methods[0] || 'Cash');
  const [bank, setBank] = useState(p?.bank || '');
  const [payer, setPayer] = useState<'owner' | 'tenant' | 'office'>(p?.payer || 'owner');
  const [notes, setNotes] = useState(p?.notes || '');
  const [busy, setBusy] = useState(false);

  // suggest receipt number for the current type
  useEffect(() => {
    if (p) return; // keep existing receipt on edit
    let alive = true;
    peekReceiptMaxima().then((max) => {
      if (!alive) return;
      const prefix = type === 'income' ? 'INC' : type === 'expense' ? 'EXP' : 'TRF';
      setReceipt(`${prefix}-${String((max[prefix as 'INC' | 'EXP' | 'TRF'] || 0) + 1).padStart(4, '0')}`);
    });
    return () => {
      alive = false;
    };
  }, [type, p]);

  // category options per type
  const categoryOptions = useMemo(() => {
    if (type === 'income') return INCOME_CATS.map((c) => ({ value: c, label: catLabel(c, t) }));
    if (type === 'owner_share') return TRANSFER_CATS.map((c) => ({ value: c, label: catLabel(c, t) }));
    return expenseCategories
      .filter((c) => c.status !== 'inactive')
      .map((c) => ({ value: c.nameEn, label: lang === 'ar' && c.nameAr ? c.nameAr : c.nameEn, catId: c.id }));
  }, [type, expenseCategories, lang]);

  useEffect(() => {
    if (categoryOptions.some((o) => o.value === category)) return;
    // safe when the list is empty (no expense categories yet)
    const first = categoryOptions[0] as { value?: string; catId?: string } | undefined;
    setCategory(first?.value ?? '');
    setCategoryId(first?.catId ?? '');
  }, [categoryOptions, category]);

  // expense payer default follows the selected category's legacy defaultPayer
  // (moved here from Settings → Expense Categories); still changeable per expense
  const payerInited = useRef(false);
  useEffect(() => {
    if (!payerInited.current) {
      payerInited.current = true;
      return;
    }
    if (type !== 'expense') return;
    const cat = expenseCategories.find((c) => c.nameEn === category);
    if (cat?.defaultPayer) setPayer(cat.defaultPayer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categoryId]);

  // linked entity display + effect of choosing contract
  const contract = contractId ? contracts.find((c) => c.id === contractId) : undefined;
  useEffect(() => {
    if (contract) {
      setUnitId(contract.unitId);
      if (!amount && contract.type === 'long') setAmount(String(Number(contract.rent || 0)));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contractId]);

  const contractItems: ComboItem[] = useMemo(
    () =>
      contracts
        .filter((c) => c.status !== 'cancelled')
        .map((c) => {
          const u = units.find((x) => x.id === c.unitId);
          return {
            key: c.id,
            title: `${c.contractNo} · ${c.tenantName || '?'}`,
            subtitle: `${u ? unitCode(u) : '?'} · ${fmtDate(c.dateFrom)} → ${fmtDate(c.dateTo)}`,
            trailing: fmtMoney(c.type === 'long' ? c.rent : c.total),
          };
        }),
    [contracts, units],
  );

  const resItems: ComboItem[] = useMemo(
    () =>
      reservations
        .filter((r) => r.status !== 'cancelled')
        .map((r) => {
          const c = clients.find((x) => x.id === r.clientId);
          const u = units.find((x) => x.id === r.unitId);
          return {
            key: r.id,
            title: c?.name || '?',
            subtitle: `${u ? unitCode(u) : '?'} · ${fmtDate(r.checkIn)} → ${fmtDate(r.checkOut)}`,
            trailing: fmtMoney(r.total || 0),
          };
        }),
    [reservations, clients, units],
  );

  const clientItems: ComboItem[] = useMemo(
    () =>
      clients.map((c) => ({
        key: c.id,
        title: c.name || '?',
        subtitle: `${c.phone || ''} ${c.idNumber ? ' · ' + c.idNumber : ''}`,
        trailing: c.clientCode || '',
      })),
    [clients],
  );

  // context hints (contract balance / payout owner / max expense)
  const hint = useMemo(() => {
    if (contract) {
      const paid = paidForContract(contract.id, []); // payments store not global — show totals only
      void paid;
      const due = contract.type === 'long' ? scheduleTotal(contract) : Number(contract.total || 0);
      return `${contract.contractNo} · ${t('totalLbl')}: ${fmtMoney(due, true, settings.currency || 'EGP')}`;
    }
    if (type === 'income') return t('contractRequired');
    if (type === 'owner_share') {
      const u = unitId ? units.find((x) => x.id === unitId) : undefined;
      if (u) return `${lang === 'ar' ? 'المالك' : 'Owner'}: ${u.ownerName || u.owner || '—'}`;
    }
    if (type === 'expense') {
      const mx = Number(settings.maxExpenseWithoutApproval || 2000);
      return `${t('maxExpenseSetting')}: ${fmtMoney(mx, true, settings.currency || 'EGP')}`;
    }
    return '';
  }, [contract, type, unitId, units, settings, lang, t]);

  const save = async (shouldPrint: boolean) => {
    if (busy) return;
    setBusy(true);
    try {
      const draft = {
        type,
        date,
        amount: Number(amount) || 0,
        method,
        category,
        categoryId,
        bank,
        receiptNo: receipt.trim(),
        notes,
        contractId: contractId || null,
        reservationId: reservationId || null,
        clientId: clientId || null,
        unitId: unitId || null,
        payer: (type === 'expense' ? payer : '') as PaymentDraft['payer'],
      };

      let needsApprovalConfirm = false;
      if (!p && type === 'expense' && draft.amount > Number(settings.maxExpenseWithoutApproval || 2000)) {
        needsApprovalConfirm = true;
      }
      if (needsApprovalConfirm) {
        const ok = await confirmDialog(`${t('expenseApprovalNote')} (${fmtMoney(draft.amount, true)} > ${fmtMoney(Number(settings.maxExpenseWithoutApproval || 2000), true)})`);
        if (!ok) return;
      }

      let savedId: string | undefined;
      if (p) {
        await updatePayment(p.id, draft, currentUser);
        savedId = p.id;
        toast(t('paymentUpdated'), 'success');
      } else {
        savedId = await createPayment(draft, currentUser);
        toast(t('paymentSaved'), 'success');
      }
      if (shouldPrint && savedId) {
        setTimeout(() => printPaymentReceipt({ ...draft, id: savedId } as Payment), 500);
      }
      onSaved(savedId);
    } catch (err) {
      if (err instanceof PaymentValidationError) {
        toast(t(err.i18nKey), 'error');
      } else {
        toast('Save failed: ' + (err as Error).message, 'error');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={p ? t('editPayment') : t('recordPayment')}
      footer={
        <>
          {p && (
            <Button variant="secondary" size="sm" icon={<Printer size={14} />} onClick={() => printPaymentReceipt(p)}>
              {t('print')}
            </Button>
          )}
          <Button variant="secondary" size="sm" onClick={onClose}>
            {t('cancel')}
          </Button>
          {!p && (
            <Button variant="success" size="sm" disabled={busy} onClick={() => save(false)}>
              {t('save')}
            </Button>
          )}
          <Button variant="primary" size="sm" disabled={busy} onClick={() => save(true)}>
            {busy ? <Loader2 size={14} className="animate-spin" /> : null}
            {p ? t('saveUpdate') : t('saveAndPrint')}
          </Button>
        </>
      }
    >
      <FormRow>
        <Field label={`${t('transferType')} *`}>
          <Select
            value={type}
            onChange={(e) => setType(e.target.value as NonNullable<Payment['type']>)}
          >
            <option value="income">{t('incomeT')}</option>
            <option value="expense">{t('expensesT')}</option>
            <option value="owner_share">{t('payoutToOwner')}</option>
          </Select>
        </Field>
        <Field label={`${t('date')} *`}>
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
      </FormRow>
      <FormRow cols={type === 'expense' ? 3 : 2}>
        <Field label={t('receiptNo')}>
          <Input dir="ltr" value={receipt} onChange={(e) => setReceipt(e.target.value)} className="mono" placeholder="INC-0001 / EXP-0001" />
        </Field>
        <Field label={`${t('transferCat')} *`}>
          <Select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              const opt = categoryOptions.find((o) => o.value === e.target.value) as { catId?: string } | undefined;
              setCategoryId(opt?.catId || '');
            }}
          >
            {categoryOptions.length === 0 && <option value="">{t('noExpenseCats')}</option>}
            {categoryOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        </Field>
        {type === 'expense' && (
          <Field label={t('payerL')}>
            <Select value={payer} onChange={(e) => setPayer(e.target.value as 'owner' | 'tenant' | 'office')}>
              <option value="owner">{t('payerOwner')}</option>
              <option value="tenant">{t('payerTenant')}</option>
              <option value="office">{t('payerOffice')}</option>
            </Select>
          </Field>
        )}
      </FormRow>
      {type === 'expense' && (
        <div className={`text-[11.5px] leading-relaxed rounded-lg border px-3 py-2 ${
          payer === 'owner'
            ? 'border-amber bg-[#FDF4E0] text-ink2'
            : payer === 'tenant'
              ? 'border-blue bg-[#EAF1FE] text-ink2'
              : 'border-line bg-surface2 text-ink2'
        }`}>
          <b>{t('payerL')}: </b>
          {payer === 'owner' ? t('payerRoutingOwner') : payer === 'tenant' ? t('payerRoutingTenant') : t('payerRoutingOffice')}
        </div>
      )}
      <FormRow>
        <Field label={t('linkContract')}>
          <Combobox
            value={contract ? `${contract.contractNo} · ${contract.tenantName}` : ''}
            placeholder={`${t('searchContract')}…`}
            items={contractItems}
            filter={(it, q) => it.title.toLowerCase().includes(q) || (it.subtitle || '').toLowerCase().includes(q)}
            onPick={(key) => {
              setContractId(key);
              const c = getContract(key);
              setContractQuery(c ? `${c.contractNo} · ${c.tenantName}` : '');
              void contractQuery;
            }}
          />
        </Field>
        <Field label={`${t('linkReservation')} (legacy)`}>
          <Combobox
            value={resQuery || (reservationId ? resItems.find((x) => x.key === reservationId)?.title || '' : '')}
            placeholder={t('searchReservationPh')}
            items={resItems}
            filter={(it, q) => it.title.toLowerCase().includes(q) || (it.subtitle || '').toLowerCase().includes(q)}
            onPick={(key) => {
              setReservationId(key);
              const r = reservations.find((x) => x.id === key);
              const c = clients.find((x) => x.id === r?.clientId);
              setResQuery(c?.name || '');
            }}
          />
        </Field>
      </FormRow>
      <FormRow>
        <Field label={t('client')}>
          <Combobox
            value={clientQuery || (clientId ? clientItems.find((x) => x.key === clientId)?.title || '' : '')}
            placeholder={t('searchClientPh')}
            items={clientItems}
            filter={(it, q) => it.title.toLowerCase().includes(q) || (it.subtitle || '').toLowerCase().includes(q) || (it.trailing || '').toLowerCase().includes(q)}
            onPick={(key) => {
              setClientId(key);
              const c = getClient(key);
              setClientQuery(c ? c.name || '' : '');
            }}
          />
        </Field>
        <Field label={t('unit')}>
          <Select value={unitId} onChange={(e) => setUnitId(e.target.value)}>
            <option value="">{t('none')}</option>
            {units
              .slice()
              .sort((a, b) => unitCode(a).localeCompare(unitCode(b)))
              .map((u) => (
                <option key={u.id} value={u.id}>
                  {unitCode(u)}
                </option>
              ))}
          </Select>
        </Field>
      </FormRow>
      <FormRow cols={3}>
        <Field label={`${t('amount')} *`}>
          <Input type="number" step="0.01" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>
        <Field label={`${t('transferMethod')} *`}>
          <Select value={method} onChange={(e) => setMethod(e.target.value)}>
            {methods.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('bankCol')}>
          <Select value={bank} onChange={(e) => setBank(e.target.value)}>
            <option value="">—</option>
            {banks.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </Select>
        </Field>
      </FormRow>
      <Field label={t('notes')}>
        <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} className="!min-h-[42px]" />
      </Field>
      {/* expense amounts preview in red with a leading minus sign */}
      {type === 'expense' && Number(amount) > 0 && (
        <div className="flex items-center gap-2 text-[13px]">
          <span className="text-ink2 font-semibold">{t('amountPreview')}:</span>
          <span className="num font-extrabold text-red -mt-0.5">{fmtMoneyNegative(Number(amount))}</span>
          <span className="text-[11px] text-ink3">{settings.currency || 'EGP'} · {t('payerL')}: {payer === 'owner' ? t('payerOwner') : payer === 'tenant' ? t('payerTenant') : t('payerOffice')}</span>
        </div>
      )}
      {hint && <div className="text-[12px] text-ink2 mt-1">{hint}</div>}
    </Modal>
  );
}
