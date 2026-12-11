import React, { useMemo, useState } from 'react';
import { Modal } from '../../components/ui/Modal';
import { Button, Field, FormRow, Input, Select } from '../../components/ui/primitives';
import { useDataStore } from '../../store/data';
import { useSettingsStore } from '../../store/settings';
import { t } from '../../lib/i18n';
import { toast } from '../../store/toast';
import { todayISO } from '../../lib/format';
import { agreementOverlaps, nextAgreementNo, unitCode } from '../../lib/codes';
import { fsAdd, fsUpdate } from '../../services/firestore';
import type { OwnerAgreement, Unit } from '../../types/models';

export function AgreementForm({
  editing,
  prefillUnitId,
  onClose,
  onSaved,
}: {
  editing: OwnerAgreement | 'new';
  prefillUnitId?: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { units, agreements } = useDataStore();
  const settings = useSettingsStore((s) => s.settings);

  const sorted = useMemo(() => units.slice().sort((a, b) => unitCode(a).localeCompare(unitCode(b))), [units]);
  const isNew = editing === 'new';
  const a = isNew ? null : editing;

  const initUnitId = a ? a.unitId : prefillUnitId || sorted[0]?.id || '';
  const initU: Unit | undefined = units.find((x) => x.id === initUnitId);

  const [unitId, setUnitId] = useState(initUnitId);
  /** multi-unit assignment (new agreements only) — one agreement per selected unit */
  const [selectedUnits, setSelectedUnits] = useState<string[]>(a ? [initUnitId] : [initUnitId]);
  const [owner, setOwner] = useState(a ? a.ownerName || '' : initU ? initU.ownerName || initU.owner || '' : '');
  const [phone, setPhone] = useState(a ? a.ownerPhone || '' : initU ? initU.ownerPhone || '' : '');
  const [email, setEmail] = useState(a ? a.ownerEmail || '' : initU ? initU.ownerEmail || '' : '');
  const [mgmt, setMgmt] = useState<NonNullable<OwnerAgreement['managementType']>>(
    a ? a.managementType || 'full' : initU ? initU.managementType || 'full' : 'full',
  );
  const [commShort, setCommShort] = useState(
    String(a ? a.commissionShort ?? 0 : initU ? initU.commissionShort ?? initU.commissionPct ?? settings.defaultCommissionShort ?? 0 : settings.defaultCommissionShort ?? 0),
  );
  const [commLong, setCommLong] = useState(
    String(a ? a.commissionLong ?? 0 : initU ? initU.commissionLong ?? initU.commissionPct ?? settings.defaultCommissionLong ?? 0 : settings.defaultCommissionLong ?? 0),
  );
  const [keyHolderFee, setKeyHolderFee] = useState(String(a ? a.keyHolderFee ?? 0 : 0));
  const [start, setStart] = useState(a?.startDate || todayISO());
  const [end, setEnd] = useState(a?.endDate || '');
  const [status, setStatus] = useState<NonNullable<OwnerAgreement['status']>>(a?.status || 'active');
  const [notes, setNotes] = useState(a?.notes || '');

  const toggleUnit = (id: string) => {
    setSelectedUnits((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const onUnitChange = (id: string) => {
    setUnitId(id);
    const u = units.find((x) => x.id === id);
    if (u) {
      setOwner(u.ownerName || u.owner || '');
      setPhone(u.ownerPhone || '');
      setEmail(u.ownerEmail || '');
      setMgmt(u.managementType || 'full');
      setCommShort(String(u.commissionShort ?? u.commissionPct ?? settings.defaultCommissionShort ?? 0));
      setCommLong(String(u.commissionLong ?? u.commissionPct ?? settings.defaultCommissionLong ?? 0));
    }
  };

  const save = async () => {
    if (!unitId || !start) {
      toast(t('dateRequired'), 'error');
      return;
    }
    // units in scope: every selected unit on a new agreement, the single
    // agreement unit on edit (one agreement record per unit)
    const targets = isNew ? selectedUnits.filter((id) => !!id) : [unitId];
    if (targets.length === 0) {
      toast(t('unitNeeded'), 'error');
      return;
    }
    if (status === 'active') {
      for (const id of targets) {
        const clash = agreementOverlaps(agreements, id, start, end, a?.id);
        if (clash) {
          const cu = units.find((x) => x.id === id);
          toast(`${t('agreementOverlap')} (${cu ? unitCode(cu) : id})`, 'error');
          return;
        }
      }
    }
    const base: Record<string, unknown> = {
      ownerName: owner.trim(),
      ownerPhone: phone.trim(),
      ownerEmail: email.trim(),
      managementType: mgmt,
      commissionShort: Number(commShort) || 0,
      commissionLong: Number(commLong) || 0,
      keyHolderFee: mgmt === 'key_holder' ? Number(keyHolderFee) || 0 : 0,
      startDate: start,
      endDate: end,
      status,
      notes: notes.trim(),
    };
    try {
      if (a) {
        await fsUpdate('owner_agreements', a.id, { ...base, unitId });
        toast(t('agreementUpdated'), 'success');
      } else {
        // one agreement per unit — numbering stays gap-free per record
        let no = nextAgreementNo(agreements);
        for (const id of targets) {
          await fsAdd('owner_agreements', { ...base, agreementNo: no, unitId: id });
          no = 'OA-' + String((parseInt(no.replace('OA-', ''), 10) || 0) + 1).padStart(4, '0');
        }
        toast(targets.length > 1 ? `${t('agreementSaved')} (${targets.length})` : t('agreementSaved'), 'success');
      }
      onSaved();
      onClose();
    } catch (e) {
      toast('Save failed: ' + (e as Error).message, 'error');
    }
  };

  if (sorted.length === 0) {
    return (
      <Modal open onClose={onClose} title={t('newAgreement')} size="sm" footer={<Button variant="primary" size="sm" onClick={onClose}>{t('close')}</Button>}>
        <p className="text-[13px] text-ink2 py-4 text-center">{t('unitNeeded')}</p>
      </Modal>
    );
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={isNew ? t('newAgreement') : t('editAgreement')}
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button variant="primary" size="sm" onClick={save}>
            {a ? t('saveUpdate') : t('save')}
          </Button>
        </>
      }
    >
      <FormRow>
        <Field label={t('agreementNo')}>
          <Input readOnly value={a ? a.agreementNo || '—' : nextAgreementNo(agreements)} className="mono !font-bold !text-accent bg-surface2" />
        </Field>
        <Field label={`${t('agreementUnit')} *`}>
          {isNew ? (
            <div className="max-h-36 overflow-auto border border-line rounded-lg p-2 grid grid-cols-2 gap-1">
              {sorted.map((u) => {
                const clash = status === 'active' ? agreementOverlaps(agreements, u.id, start, end) : undefined;
                const checked = selectedUnits.includes(u.id);
                return (
                  <label
                    key={u.id}
                    className={`flex items-center gap-1.5 text-[12px] px-2 py-1 rounded cursor-pointer ${clash ? 'opacity-50' : 'hover:bg-surface2'}`}
                    title={clash ? t('unitAlreadyAgreed') + ' ' + (clash.agreementNo || '') : ''}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={!!clash}
                      onChange={() => toggleUnit(u.id)}
                      className="w-3.5 h-3.5 accent-[var(--accent)]"
                    />
                    <span className="mono font-bold text-accent">{unitCode(u)}</span>
                  </label>
                );
              })}
            </div>
          ) : (
            <Select value={unitId} onChange={(e) => onUnitChange(e.target.value)}>
              {sorted.map((u) => (
                <option key={u.id} value={u.id}>
                  {unitCode(u)}
                </option>
              ))}
            </Select>
          )}
          {isNew && (
            <div className="text-[11px] text-ink3 mt-1">
              {t('unitsSelectedL')}: {selectedUnits.filter(Boolean).length} · {t('assignMultiUnitsHint')}
            </div>
          )}
        </Field>
      </FormRow>
      <FormRow>
        <Field label={t('ownerName')}>
          <Input value={owner} onChange={(e) => setOwner(e.target.value)} />
        </Field>
        <Field label={t('ownerPhone')}>
          <Input type="tel" dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+20 …" />
        </Field>
      </FormRow>
      <FormRow>
        <Field label={t('ownerEmail')}>
          <Input type="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label={t('managementType')}>
          <Select value={mgmt} onChange={(e) => setMgmt(e.target.value as NonNullable<OwnerAgreement['managementType']>)}>
            <option value="full">{t('fullManagement')}</option>
            <option value="key_holder">{t('keyHolder')}</option>
            <option value="marketing">{t('marketingOnly')}</option>
          </Select>
        </Field>
      </FormRow>
      <FormRow>
        <Field label={t('commissionShort')}>
          <Input type="number" step="0.1" min="0" max="100" value={commShort} onChange={(e) => setCommShort(e.target.value)} />
        </Field>
        <Field label={t('commissionLong')}>
          <Input type="number" step="0.1" min="0" max="100" value={commLong} onChange={(e) => setCommLong(e.target.value)} />
        </Field>
        {mgmt === 'key_holder' && (
          <Field label={t('keyHolderFeeLbl')}>
            <Input
              type="number"
              step="0.01"
              min="0"
              dir="ltr"
              value={keyHolderFee}
              onChange={(e) => setKeyHolderFee(e.target.value)}
              placeholder="0.00"
            />
          </Field>
        )}
      </FormRow>
      {mgmt === 'key_holder' && <p className="text-[11.5px] text-ink3 mb-3 -mt-1">{t('keyHolderFeeHint')}</p>}
      <p className="text-[11.5px] text-ink3 mb-3">{t('commissionNote')}</p>
      <FormRow>
        <Field label={`${t('agreementStart')} *`}>
          <Input type="date" value={start} onChange={(e) => setStart(e.target.value)} />
        </Field>
        <Field label={t('agreementEnd')}>
          <Input type="date" value={end} onChange={(e) => setEnd(e.target.value)} />
        </Field>
      </FormRow>
      <FormRow>
        <Field label={t('status')}>
          <Select value={status} onChange={(e) => setStatus(e.target.value as NonNullable<OwnerAgreement['status']>)}>
            <option value="active">{t('activeAgreement')}</option>
            <option value="ended">{t('ended')}</option>
          </Select>
        </Field>
        <Field label={t('notes')}>
          <Input value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
      </FormRow>
    </Modal>
  );
}
