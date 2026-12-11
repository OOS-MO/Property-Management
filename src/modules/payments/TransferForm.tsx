import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Modal } from '../../components/ui/Modal';
import { Button, Field, FormRow, Input, Select } from '../../components/ui/primitives';
import { useDataStore } from '../../store/data';
import { useSettingsStore } from '../../store/settings';
import { useAuthStore } from '../../store/auth';
import { useLangStore, t } from '../../lib/i18n';
import { toast } from '../../store/toast';
import { todayISO } from '../../lib/format';
import { unitCode } from '../../lib/codes';
import { TRANSFER_CATS, catLabel, createPayment, PaymentValidationError } from '../../services/payments';
import { peekReceiptMaxima } from '../../services/queries';

/* ============================================================
   RECORD TRANSFER TO OWNER — Method + Movement/Description REQUIRED.
   RULE: no payout before collection (enforced in createPayment).
   ============================================================ */

export function TransferForm({ owner, onClose, onSaved }: { owner: string; onClose: () => void; onSaved: () => void }) {
  const { units } = useDataStore();
  const settings = useSettingsStore((s) => s.settings);
  const currentUser = useAuthStore((s) => s.currentUser);

  const ownerUnits = units.filter((x) => (x.ownerName || x.owner) === owner);
  const methods = settings.paymentMethods?.length
    ? settings.paymentMethods
    : ['Cash', 'Bank Transfer', 'InstaPay', 'Vodafone Cash', 'Card'];

  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayISO());
  const [method, setMethod] = useState(methods[0] || 'Cash');
  const [category, setCategory] = useState('Payout to Owner');
  const [unitId, setUnitId] = useState('');
  const [receipt, setReceipt] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    peekReceiptMaxima().then((max) => {
      setReceipt(`TRF-${String((max.TRF || 0) + 1).padStart(4, '0')}`);
    });
  }, []);

  const save = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await createPayment(
        {
          type: 'owner_share',
          date,
          amount: Number(amount) || 0,
          method,
          category,
          receiptNo: receipt.trim(),
          notes,
          unitId: unitId || null,
          ownerName: owner,
        },
        currentUser,
      );
      toast(t('transferSaved'), 'success');
      onSaved();
      onClose();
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
      title={t('recordTransferOwner')}
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button variant="primary" size="sm" disabled={busy} onClick={save} icon={busy ? <Loader2 size={14} className="animate-spin" /> : undefined}>
            {t('save')}
          </Button>
        </>
      }
    >
      <p className="text-[12.5px] text-ink2 mb-4">
        <b>{owner}</b> · {ownerUnits.length} {t('units')}
      </p>
      <FormRow>
        <Field label={`${t('amount')} *`}>
          <Input type="number" step="0.01" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus />
        </Field>
        <Field label={`${t('date')} *`}>
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
      </FormRow>
      <FormRow>
        <Field label={`${t('transferMethod')} *`}>
          <Select value={method} onChange={(e) => setMethod(e.target.value)}>
            {methods.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={`${t('transferCat')} *`}>
          <Select value={category} onChange={(e) => setCategory(e.target.value)}>
            {TRANSFER_CATS.map((c) => (
              <option key={c} value={c}>
                {catLabel(c, t)}
              </option>
            ))}
          </Select>
        </Field>
      </FormRow>
      <FormRow>
        <Field label={t('unit')}>
          <Select value={unitId} onChange={(e) => setUnitId(e.target.value)}>
            <option value="">{t('none')}</option>
            {ownerUnits.map((u) => (
              <option key={u.id} value={u.id}>
                {unitCode(u)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('receiptNo')}>
          <Input readOnly dir="ltr" value={receipt} className="mono !font-bold !text-accent bg-surface2" />
        </Field>
      </FormRow>
      <Field label={t('notes')}>
        <Input value={notes} onChange={(e) => setNotes(e.target.value)} />
      </Field>
    </Modal>
  );
}
