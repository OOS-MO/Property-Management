import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, Trash2, UserPlus, Wallet } from 'lucide-react';
import { Modal } from '../../components/ui/Modal';
import { Badge } from '../../components/ui/feedback';
import { PaymentForm } from '../payments/PaymentForm';
import { usePaymentsCache } from '../../store/paymentsCache';
import { paymentStatusOf, reservationPaidAmount } from '../../lib/stays';
import { Button, Field, FormRow, Input, Select, Textarea } from '../../components/ui/primitives';
import { Combobox, type ComboItem } from '../../components/ui/Combobox';
import { useDataStore } from '../../store/data';
import { useLangStore, t } from '../../lib/i18n';
import { toast } from '../../store/toast';
import { addDaysISO, fmtDate, fmtMoney, todayISO } from '../../lib/format';
import { nextClientCode, unitCode } from '../../lib/codes';
import { fsAdd, fsUpdate } from '../../services/firestore';
import { ReservationValidationError, reservationTotal, validateReservation } from '../../services/reservations';
import { notifyReservationWebhook } from '../../services/webhook';
import { confirmDialog } from '../../components/ui/Confirm';
import { collection, deleteDoc, doc, getDocs, query, updateDoc, where } from 'firebase/firestore';
import { db, isLocalMode, NS } from '../../firebase/client';
import { deleteLocalDocument, readLocalCollection, setLocalDocument } from '../../lib/localDatabase';
import type { Payment, Reservation } from '../../types/models';

/* ============================================================
   RESERVATION FORM — short-term booking. Prefilled by clicking
   an empty cell on the Timeline map. Quick client creation keeps
   the flow in one modal.
   ============================================================ */

export function ReservationForm({
  editing,
  prefill,
  onClose,
  onSaved,
}: {
  editing: Reservation | 'new';
  prefill?: { unitId?: string; checkIn?: string; checkOut?: string; clientId?: string };
  onClose: () => void;
  onSaved?: () => void;
}) {
  const { units, clients, contracts, reservations, refresh } = useDataStore();
  const lang = useLangStore((s) => s.lang);

  const r = editing === 'new' ? null : editing;
  const [unitId, setUnitId] = useState(r?.unitId || prefill?.unitId || units[0]?.id || '');
  const [clientId, setClientId] = useState(r?.clientId || prefill?.clientId || '');
  const [checkIn, setCheckIn] = useState(r?.checkIn || prefill?.checkIn || todayISO());
  const [checkOut, setCheckOut] = useState(r?.checkOut || prefill?.checkOut || addDaysISO(prefill?.checkIn || todayISO(), 1));
  const [rateMode, setRateMode] = useState<NonNullable<Reservation['rateMode']>>(r?.rateMode || 'daily');
  const [rate, setRate] = useState(String(Number(r?.rate || 0)));
  const [total, setTotal] = useState(String(Number(r?.total || 0)));
  const [totalTouched, setTotalTouched] = useState(!!r);
  const [status, setStatus] = useState<NonNullable<Reservation['status']>>(r?.status || 'confirmed');
  /** manual status override — auto-suggestion stops once the user picks a status */
  const statusTouched = useRef(!!r);
  const [payOpen, setPayOpen] = useState(false);
  const [payFor, setPayFor] = useState<{ reservationId: string; unitId?: string; clientId?: string } | null>(null);
  const [source, setSource] = useState(r?.source || 'Manual');
  const [externalId, setExternalId] = useState(r?.externalId || '');
  const [notes, setNotes] = useState(r?.notes || '');
  const [busy, setBusy] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [quickName, setQuickName] = useState('');
  const [quickPhone, setQuickPhone] = useState('');

  const unit = units.find((u) => u.id === unitId);

  // payment state of the reservation being edited (for the status suggestion)
  const ensurePayments = usePaymentsCache((s) => s.ensure);
  const [knownPayments, setKnownPayments] = useState<Payment[]>([]);
  useEffect(() => {
    let alive = true;
    ensurePayments(todayISO())
      .then((e) => {
        if (alive) setKnownPayments(e.payments);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [ensurePayments]);

  const totalN = Number(total) || 0;
  const paidSoFar = r ? reservationPaidAmount(r.id, knownPayments) : 0;
  const payStatus = paymentStatusOf(totalN, paidSoFar);
  /** automatic status suggestion from the payment state (manual override allowed) */
  const suggested: NonNullable<Reservation['status']> =
    totalN > 0 && payStatus === 'paid' ? 'completed' : payStatus === 'partial' ? 'confirmed' : 'tentative';
  useEffect(() => {
    if (statusTouched.current || r) return;
    setStatus(suggested);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [suggested]);

  // default rate from the unit price list
  useEffect(() => {
    if (r || !unit) return;
    setRate(String(Number(rateMode === 'monthly' ? unit.priceMonthly || 0 : unit.priceDaily || 0) || 0));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unitId]);

  const recalc = (mode: typeof rateMode, rRate: string, ci: string, co: string) => {
    const n = reservationTotal(mode, Number(rRate) || 0, ci, co);
    setTotal(n.toFixed(2));
  };

  const onModeChange = (m: typeof rateMode) => {
    setRateMode(m);
    if (unit) {
      const rr = String(Number(m === 'monthly' ? unit.priceMonthly || 0 : unit.priceDaily || 0) || 0);
      setRate(rr);
      recalc(m, rr, checkIn, checkOut);
    } else {
      recalc(m, rate, checkIn, checkOut);
    }
  };

  const nights = useMemo(() => {
    const d1 = new Date(checkIn + 'T00:00:00').getTime();
    const d2 = new Date(checkOut + 'T00:00:00').getTime();
    return Math.max(0, Math.round((d2 - d1) / 86400000));
  }, [checkIn, checkOut]);

  const durationLabel =
    rateMode === 'daily'
      ? nights === 1
        ? t('nightW')
        : `${nights} ${t('nightsL')}`
      : `${(nights / 30).toFixed(2)} ${t('months')}`;

  const clientItems: ComboItem[] = useMemo(
    () =>
      clients.map((c) => ({
        key: c.id,
        title: c.name || '?',
        subtitle: [c.phone, c.clientCode].filter(Boolean).join(' · '),
      })),
    [clients],
  );

  const saveQuickClient = async () => {
    if (!quickName.trim()) {
      toast(t('clientNameReq'), 'error');
      return;
    }
    try {
      const id = await fsAdd('clients', {
        name: quickName.trim(),
        phone: quickPhone.trim(),
        email: '',
        idNumber: '',
        notes: '',
        clientCode: nextClientCode(clients),
      });
      await refresh('clients');
      setClientId(id);
      setQuickOpen(false);
      setQuickName('');
      setQuickPhone('');
      toast(t('clientAdded'), 'success');
    } catch (e) {
      toast('Save failed: ' + (e as Error).message, 'error');
    }
  };

  const save = async (thenPay = false) => {
    if (busy) return;
    setBusy(true);
    try {
      const draft = {
        unitId,
        clientId,
        checkIn,
        checkOut,
        rateMode,
        rate: Number(rate) || 0,
        total: Number(total) || 0,
        status,
        source,
        externalId: externalId.trim(),
        notes: notes.trim(),
      };
      validateReservation(draft, reservations, contracts);
      let savedId = r?.id || '';
      if (r) {
        await fsUpdate('reservations', r.id, draft);
        notifyReservationWebhook('updated', { ...draft, id: r.id } as Reservation);
        toast(t('resUpdatedL'), 'success');
      } else {
        savedId = await fsAdd('reservations', draft);
        notifyReservationWebhook('created', { ...draft, id: savedId } as Reservation);
        toast(t('resCreated'), 'success');
      }
      await refresh('reservations');
      if (thenPay && savedId) {
        // stay in the reservation flow and open Record Payment right away
        setPayFor({ reservationId: savedId, unitId, clientId });
        setPayOpen(true);
        return;
      }
      onSaved?.();
      onClose();
    } catch (e) {
      if (e instanceof ReservationValidationError) toast(t(e.i18nKey), 'error');
      else toast('Save failed: ' + (e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!r) return;
    const ok = await confirmDialog(t('deleteResQ'), true);
    if (!ok) return;
    try {
      if (isLocalMode) {
        readLocalCollection('payments')
          .filter((payment) => payment.reservationId === r.id)
          .forEach((payment) => setLocalDocument('payments', payment.id, { reservationId: null }));
        deleteLocalDocument('reservations', r.id);
      } else {
        const snap = await getDocs(query(collection(db, NS + '_payments'), where('reservationId', '==', r.id)));
        for (const d of snap.docs) {
          await updateDoc(d.ref, { reservationId: null });
        }
        await deleteDoc(doc(db, NS + '_reservations', r.id));
      }
      notifyReservationWebhook('deleted', r);
      await refresh('reservations');
      toast(t('resDeletedL'), 'success');
      onSaved?.();
      onClose();
    } catch (e) {
      toast('Delete failed: ' + (e as Error).message, 'error');
    }
  };

  if (units.length === 0) {
    return (
      <Modal open onClose={onClose} title={t('newReservation')} size="sm" footer={<Button variant="primary" size="sm" onClick={onClose}>{t('close')}</Button>}>
        <p className="text-[13px] text-ink2 py-4 text-center">{t('unitNeeded')}</p>
      </Modal>
    );
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={r ? t('editReservation') : t('newReservation')}
      footer={
        <>
          {r && (
            <Button variant="danger" size="sm" icon={<Trash2 size={14} />} onClick={remove}>
              {t('del')}
            </Button>
          )}
          <Button variant="secondary" size="sm" icon={<Wallet size={14} />} onClick={() => save(true)} disabled={busy}>
            {t('recordPayment')}
          </Button>
          <Button variant="secondary" size="sm" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button variant="primary" size="sm" onClick={() => save(false)} disabled={busy}>
            {busy && <Loader2 size={14} className="animate-spin" />}
            {r ? t('saveUpdate') : t('save')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <FormRow>
          <Field label={`${t('unit')} *`}>
            <Select
              value={unitId}
              onChange={(e) => {
                setUnitId(e.target.value);
                const next = units.find((x) => x.id === e.target.value);
                if (next) {
                  const rr = String(Number(rateMode === 'monthly' ? next.priceMonthly || 0 : next.priceDaily || 0) || 0);
                  setRate(rr);
                  if (!totalTouched) recalc(rateMode, rr, checkIn, checkOut);
                }
              }}
            >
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
          <Field label={`${t('client')} *`}>
            <div className="flex gap-1.5">
              <div className="flex-1">
                <Combobox
                  value={clientId ? clientItems.find((x) => x.key === clientId)?.title || '' : ''}
                  items={clientItems}
                  filter={(it, q) => (it.title + ' ' + (it.subtitle || '')).toLowerCase().includes(q)}
                  onPick={(key) => setClientId(key)}
                  placeholder={t('searchClientPh')}
                />
              </div>
              <Button variant="secondary" size="sm" className="h-10 shrink-0" icon={<UserPlus size={14} />} onClick={() => setQuickOpen((v) => !v)}>
                {t('newClientBtn')}
              </Button>
            </div>
          </Field>
        </FormRow>

        {quickOpen && (
          <div className="bg-surface2 border border-line rounded-lg p-3 grid grid-cols-1 sm:grid-cols-3 gap-2">
            <Input value={quickName} onChange={(e) => setQuickName(e.target.value)} placeholder={t('fullName')} />
            <Input value={quickPhone} onChange={(e) => setQuickPhone(e.target.value)} placeholder={t('phone')} dir="ltr" />
            <Button variant="primary" size="sm" onClick={saveQuickClient}>
              {t('saveSelect')}
            </Button>
          </div>
        )}

        <FormRow cols3>
          <Field label={`${t('checkIn')} *`}>
            <Input
              type="date"
              value={checkIn}
              onChange={(e) => {
                setCheckIn(e.target.value);
                if (!totalTouched) recalc(rateMode, rate, e.target.value, checkOut);
              }}
            />
          </Field>
          <Field label={`${t('checkOut')} *`}>
            <Input
              type="date"
              value={checkOut}
              onChange={(e) => {
                setCheckOut(e.target.value);
                if (!totalTouched) recalc(rateMode, rate, checkIn, e.target.value);
              }}
            />
          </Field>
          <Field label={t('rateMode')}>
            <Select value={rateMode} onChange={(e) => onModeChange(e.target.value as typeof rateMode)}>
              <option value="daily">{t('daily')}</option>
              <option value="monthly">{t('monthly')}</option>
            </Select>
          </Field>
        </FormRow>

        <FormRow cols3>
          <Field label={t('rateLbl')}>
            <Input
              type="number"
              dir="ltr"
              value={rate}
              onChange={(e) => {
                setRate(e.target.value);
                if (!totalTouched) recalc(rateMode, e.target.value, checkIn, checkOut);
              }}
            />
          </Field>
          <Field label={t('durationT')}>
            <Input readOnly value={durationLabel} className="bg-surface2" />
          </Field>
          <Field label={t('totalLbl')}>
            <Input
              type="number"
              dir="ltr"
              value={total}
              onChange={(e) => {
                setTotal(e.target.value);
                setTotalTouched(true);
              }}
            />
          </Field>
        </FormRow>

        <FormRow>
          <Field label={t('status')}>
            <Select
              value={status}
              onChange={(e) => {
                statusTouched.current = true;
                setStatus(e.target.value as typeof status);
              }}
            >
              <option value="confirmed">{t('confirmed')}</option>
              <option value="tentative">{t('tentative')}</option>
              <option value="completed">{t('completed')}</option>
              <option value="cancelled">{t('cancelledLbl')}</option>
            </Select>
            <div className="flex items-center gap-1.5 mt-1 text-[11px] text-ink3">
              <span>
                {t('totalPaidLbl')}: {fmtMoney(paidSoFar)} / {fmtMoney(totalN)}
              </span>
              {status !== suggested && (
                <button
                  type="button"
                  className="text-accent font-bold underline"
                  onClick={() => {
                    statusTouched.current = true;
                    setStatus(suggested);
                  }}
                >
                  {suggested === 'tentative'
                    ? t('tentative')
                    : suggested === 'completed'
                      ? t('completed')
                      : t('confirmed')}
                </button>
              )}
            </div>
          </Field>
          <Field label={t('bookingSource')}>
            <Select value={source} onChange={(e) => setSource(e.target.value)}>
              <option value="Manual">{t('manualSrc')}</option>
              <option value="Airbnb">Airbnb</option>
              <option value="Booking.com">Booking.com</option>
            </Select>
          </Field>
        </FormRow>

        <Field label={t('externalBookingId')}>
          <Input dir="ltr" value={externalId} onChange={(e) => setExternalId(e.target.value)} placeholder="HM123456789" />
        </Field>
        <Field label={t('notes')}>
          <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>

        <div className="text-[11.5px] text-ink3 border-t border-line pt-2">
          {unit ? (
            <>
              {unitCode(unit)} · {fmtDate(checkIn)} → {fmtDate(checkOut)} · {fmtMoney(Number(total) || 0, true)}
            </>
          ) : null}
          {r?.status === 'cancelled' && <Badge tone="red" className="ms-2">{t('cancelledLbl')}</Badge>}
        </div>
      </div>
      {payOpen && payFor && (
        <PaymentForm
          key={'res-pay-' + payFor.reservationId}
          prefill={{
            reservationId: payFor.reservationId,
            unitId: payFor.unitId,
            clientId: payFor.clientId,
            type: 'income',
          }}
          onClose={() => setPayOpen(false)}
          onSaved={() => {
            setPayOpen(false);
            setPayFor(null);
            refresh('reservations');
            onSaved?.();
          }}
        />
      )}
    </Modal>
  );
}
