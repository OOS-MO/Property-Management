import React, { useMemo, useState } from 'react';
import { Modal } from '../../components/ui/Modal';
import { Button, Checkbox, Divider, Field, FormRow, Input, Select, Textarea } from '../../components/ui/primitives';
import { useDataStore } from '../../store/data';
import { useSettingsStore } from '../../store/settings';
import { useLangStore, t } from '../../lib/i18n';
import { toast } from '../../store/toast';
import { fsAdd, fsUpdate } from '../../services/firestore';
import { AMENITIES, amenityLabel, makeUnitCode, unitCode } from '../../lib/codes';
import { confirmDialog } from '../../components/ui/Confirm';
import { fsDelete } from '../../services/firestore';
import type { Unit } from '../../types/models';

export function UnitForm({ editing, onClose, onSaved }: { editing: Unit | 'new' | null; onClose: () => void; onSaved: () => void }) {
  const units = useDataStore((s) => s.units);
  const settings = useSettingsStore((s) => s.settings);
  const lang = useLangStore((s) => s.lang);

  const isNew = editing === 'new';
  const u = isNew || !editing ? null : editing;
  const am = useMemo(() => (u ? (Array.isArray(u.amenities) ? u.amenities : []) : []), [u]);

  const [gov, setGov] = useState(u?.governorate || '');
  const [areaName, setAreaName] = useState(u?.areaName || '');
  const [location, setLocation] = useState(u?.location || '');
  const [building, setBuilding] = useState(u?.building || '');
  const [floor, setFloor] = useState(u?.floor || '');
  const [unitNo, setUnitNo] = useState(u?.unitNo || '');
  const [owner, setOwner] = useState(u ? u.ownerName || u.owner || '' : '');
  const [ownerPhone, setOwnerPhone] = useState(u?.ownerPhone || '');
  const [ownerEmail, setOwnerEmail] = useState(u?.ownerEmail || '');
  const [emergency2, setEmergency2] = useState(u?.emergencyPhone2 || '');
  const [mgmt, setMgmt] = useState<NonNullable<Unit['managementType']>>(u?.managementType || 'full');
  const [status, setStatus] = useState<NonNullable<Unit['status']>>(u?.status || 'active');
  const [commShort, setCommShort] = useState(String(u ? (u.commissionShort ?? u.commissionPct ?? settings.defaultCommissionShort) : settings.defaultCommissionShort ?? 20));
  const [commLong, setCommLong] = useState(String(u ? (u.commissionLong ?? u.commissionPct ?? settings.defaultCommissionLong) : settings.defaultCommissionLong ?? 10));
  const [amenities, setAmenities] = useState<string[]>(am);
  const [type, setType] = useState(u?.type || '');
  const [areaM2, setAreaM2] = useState(u?.area || '');
  const [priceDaily, setPriceDaily] = useState(String(u?.priceDaily ?? 0));
  const [priceMonthly, setPriceMonthly] = useState(String(u?.priceMonthly ?? 0));
  const [pricingMode, setPricingMode] = useState<NonNullable<Unit['pricingMode']>>(u?.pricingMode || 'both');
  const [notes, setNotes] = useState(u?.notes || '');

  const open = true;
  const codePreview = makeUnitCode(building, floor, unitNo) || (u ? unitCode(u) : '—');

  const save = async () => {
    if (!building.trim() || !floor.trim() || !unitNo.trim()) {
      toast(t('buildingFloorUnitReq'), 'error');
      return;
    }
    const code = makeUnitCode(building.trim(), floor.trim(), unitNo.trim());
    const editingLegacy = !!u && !u.code;
    const finalCode = editingLegacy && !code ? unitCode(u) : code;

    if (finalCode && finalCode !== '—' && units.some((x) => x.id !== u?.id && unitCode(x).toLowerCase() === finalCode.toLowerCase())) {
      toast(`${t('codeExists')} (${finalCode})`, 'error');
      return;
    }

    const data: Record<string, unknown> = {
      code: finalCode,
      name: finalCode, // keep legacy views in sync with the code
      governorate: gov.trim(),
      areaName: areaName.trim(),
      location: location.trim(),
      building: building.trim(),
      floor: floor.trim(),
      unitNo: unitNo.trim(),
      ownerName: owner.trim(),
      ownerPhone: ownerPhone.trim(),
      ownerEmail: ownerEmail.trim(),
      emergencyPhone2: emergency2.trim(),
      managementType: mgmt,
      commissionShort: Number(commShort) || 0,
      commissionLong: Number(commLong) || 0,
      amenities,
      type: type.trim(),
      area: areaM2.trim(),
      pricingMode,
      priceDaily: Number(priceDaily) || 0,
      priceMonthly: Number(priceMonthly) || 0,
      status,
      notes: notes.trim(),
    };

    try {
      if (u) {
        await fsUpdate('units', u.id, data);
        toast(t('unitUpdated'), 'success');
      } else {
        await fsAdd('units', data);
        toast(t('unitSaved'), 'success');
      }
      onSaved();
      onClose();
    } catch (e) {
      toast('Save failed: ' + (e as Error).message, 'error');
    }
  };

  const remove = async () => {
    if (!u) return;
    const ok = await confirmDialog(t('deleteUnitQ'), true);
    if (!ok) return;
    try {
      await fsDelete('units', u.id);
      toast(t('unitDeleted'), 'success');
      onClose();
      onSaved();
    } catch (e) {
      toast('Delete failed: ' + (e as Error).message, 'error');
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={`${isNew ? t('addUnit') : t('editUnit')}`}
      footer={
        <>
          {u && (
            <Button variant="danger" size="sm" onClick={remove}>
              {t('del')}
            </Button>
          )}
          <Button variant="secondary" size="sm" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button variant="primary" size="sm" onClick={save}>
            {u ? t('saveUpdate') : t('save')}
          </Button>
        </>
      }
    >
      <div className="text-[12px] font-bold text-ink2 mb-2">{t('fullAddress')}</div>
      <FormRow>
        <Field label={t('governorate')}>
          <Input list="gov-list" value={gov} onChange={(e) => setGov(e.target.value)} placeholder="Red Sea / البحر الأحمر" />
          <datalist id="gov-list">
            <option value="Red Sea" />
            <option value="Cairo" />
            <option value="Giza" />
            <option value="Alexandria" />
          </datalist>
        </Field>
        <Field label={t('area')}>
          <Input list="area-list" value={areaName} onChange={(e) => setAreaName(e.target.value)} placeholder="El Gouna / الغونة" />
          <datalist id="area-list">
            <option value="El Gouna" />
            <option value="Hurghada" />
            <option value="Sahl Hasheesh" />
            <option value="Makadi" />
          </datalist>
        </Field>
      </FormRow>
      <FormRow>
        <Field label={t('location')}>
          <Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Marina / مارينا" />
        </Field>
        <Field label={`${t('building')} *`}>
          <Input value={building} onChange={(e) => setBuilding(e.target.value)} placeholder="MB1" />
        </Field>
      </FormRow>
      <FormRow>
        <Field label={`${t('floor')} *`}>
          <Input value={floor} onChange={(e) => setFloor(e.target.value)} placeholder="2" />
        </Field>
        <Field label={`${t('unitNo')} *`}>
          <Input value={unitNo} onChange={(e) => setUnitNo(e.target.value)} placeholder="15" />
        </Field>
      </FormRow>
      <Field label={t('unitCode')}>
        <Input readOnly value={codePreview} className="mono !font-bold !text-accent bg-surface2" />
      </Field>

      <Divider />

      <div className="text-[12px] font-bold text-ink2 mb-2">{t('owner')}</div>
      <FormRow>
        <Field label={t('ownerName')}>
          <Input value={owner} onChange={(e) => setOwner(e.target.value)} />
        </Field>
        <Field label={t('ownerPhone')}>
          <Input type="tel" dir="ltr" value={ownerPhone} onChange={(e) => setOwnerPhone(e.target.value)} placeholder="+20 …" />
        </Field>
      </FormRow>
      <FormRow>
        <Field label={t('ownerEmail')}>
          <Input type="email" dir="ltr" value={ownerEmail} onChange={(e) => setOwnerEmail(e.target.value)} />
        </Field>
        <Field label={t('emergencyPhone2')}>
          <Input type="tel" dir="ltr" value={emergency2} onChange={(e) => setEmergency2(e.target.value)} placeholder="+20 …" />
        </Field>
      </FormRow>
      <FormRow>
        <Field label={t('managementType')}>
          <Select value={mgmt} onChange={(e) => setMgmt(e.target.value as NonNullable<Unit['managementType']>)}>
            <option value="full">{t('fullManagement')}</option>
            <option value="key_holder">{t('keyHolder')}</option>
            <option value="marketing">{t('marketingOnly')}</option>
          </Select>
        </Field>
        <Field label={t('status')}>
          <Select value={status} onChange={(e) => setStatus(e.target.value as NonNullable<Unit['status']>)}>
            <option value="active">{t('activeAvail')}</option>
            <option value="owner_stay">{t('ownerStay')}</option>
            <option value="maintenance">{t('underMaint')}</option>
            <option value="inactive">{t('inactive')}</option>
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
      </FormRow>

      <Divider />

      <div className="text-[12px] font-bold text-ink2 mb-2">{t('amenities')}</div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 bg-surface2 border border-line rounded-lg p-3">
        {AMENITIES.map((a) => (
          <Checkbox
            key={a}
            label={amenityLabel(a, lang)}
            checked={amenities.includes(a)}
            onChange={(v) => setAmenities((prev) => (v ? [...prev, a] : prev.filter((x) => x !== a)))}
          />
        ))}
      </div>

      <Divider />

      <div className="text-[12px] font-bold text-ink2 mb-2">{t('rentalDetails')}</div>
      <FormRow>
        <Field label={t('unitType')}>
          <Input list="u-type-list" value={type} onChange={(e) => setType(e.target.value)} />
          <datalist id="u-type-list">
            <option value="Studio" />
            <option value="1-BR Apartment" />
            <option value="2-BR Apartment" />
            <option value="3-BR Apartment" />
            <option value="Villa" />
            <option value="Penthouse" />
          </datalist>
        </Field>
        <Field label={t('areaM2')}>
          <Input type="number" step="0.1" min="0" value={areaM2} onChange={(e) => setAreaM2(e.target.value)} />
        </Field>
      </FormRow>
      <FormRow cols={3}>
        <Field label={t('dailyPrice')}>
          <Input type="number" step="0.01" min="0" value={priceDaily} onChange={(e) => setPriceDaily(e.target.value)} />
        </Field>
        <Field label={t('monthlyPrice')}>
          <Input type="number" step="0.01" min="0" value={priceMonthly} onChange={(e) => setPriceMonthly(e.target.value)} />
        </Field>
        <Field label={t('pricingMode')}>
          <Select value={pricingMode} onChange={(e) => setPricingMode(e.target.value as NonNullable<Unit['pricingMode']>)}>
            <option value="both">{t('both')}</option>
            <option value="daily">{t('dailyOnly')}</option>
            <option value="monthly">{t('monthlyOnly')}</option>
          </Select>
        </Field>
      </FormRow>
      <Field label={t('notes')}>
        <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="…" />
      </Field>
    </Modal>
  );
}
