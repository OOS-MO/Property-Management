import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Modal } from '../../components/ui/Modal';
import { Badge } from '../../components/ui/feedback';
import { Button, Divider, Field, FormRow, Input, Select, Textarea } from '../../components/ui/primitives';
import { Combobox } from '../../components/ui/Combobox';
import { useDataStore } from '../../store/data';
import { useSettingsStore } from '../../store/settings';
import { useLangStore, t } from '../../lib/i18n';
import { toast } from '../../store/toast';
import { addMonthsISO, monthsBetween, todayISO } from '../../lib/format';
import { activeAgreementForUnit, contractOverlaps, nextContractNo, unitCode, unitCommissionPct } from '../../lib/codes';
import { buildClauseSnapshot, clauseAutoText, generateSchedule, type ClauseContext, type ClauseLang } from '../../lib/schedule';
import { fsAdd, fsUpdate } from '../../services/firestore';
import type { Clause, Contract } from '../../types/models';

export function ContractForm({
  editing,
  onClose,
  onSaved,
}: {
  editing: Contract | 'new';
  onClose: () => void;
  onSaved: () => void;
}) {
  const { units, agreements, contracts, clauseTemplates, clients } = useDataStore();
  const settings = useSettingsStore((s) => s.settings);
  const lang = useLangStore((s) => s.lang);

  const isNew = editing === 'new';
  const c = isNew ? null : editing;

  const sortedUnits = useMemo(() => units.slice().sort((a, b) => unitCode(a).localeCompare(unitCode(b))), [units]);
  const initUnitId = c ? c.unitId : sortedUnits[0]?.id || '';
  const initAgreement = activeAgreementForUnit(initUnitId, agreements);
  const initU = units.find((x) => x.id === initUnitId);

  const [unitId, setUnitId] = useState(initUnitId);
  const [tenant, setTenant] = useState(c?.tenantName || '');
  const [phone, setPhone] = useState(c?.tenantPhone || '');
  const [email, setEmail] = useState(c?.tenantEmail || '');
  const [emg1, setEmg1] = useState(c?.emergencyPhone || '');
  const [emg2, setEmg2] = useState(c?.emergencyPhone2 || '');
  const [type, setType] = useState<NonNullable<Contract['type']>>(c?.type || 'long');
  const [status, setStatus] = useState<NonNullable<Contract['status']>>(c?.status || 'draft');
  const [dateFrom, setDateFrom] = useState(c?.dateFrom || todayISO());
  const [dateTo, setDateTo] = useState(c?.dateTo || addMonthsISO(todayISO(), 12));
  const [rent, setRent] = useState(c ? String(Number(c.rent || 0)) : '');
  const [total, setTotal] = useState(c ? String(Number(c.total || 0)) : '');
  const [deposit, setDeposit] = useState(String(c?.deposit || 0));
  // blank Payment Day = anchor the schedule to the contract start date
  const [payday, setPayday] = useState(c?.paymentDay ? String(c.paymentDay) : '');
  const [comm, setComm] = useState(
    String(
      c ? c.commissionPct ?? 0
        : initAgreement ? (type === 'short' ? initAgreement.commissionShort : initAgreement.commissionLong)
        : initU ? unitCommissionPct(initU, 'long') : 0,
    ),
  );
  const [notes, setNotes] = useState(c?.notes || '');
  // tenant nationality drives the contract clause mode (Egyptian → bilingual AR+EN,
  // non-Egyptian → English), referencing the laws of the Arab Republic of Egypt
  const [nationality, setNationality] = useState<'egyptian' | 'foreign' | ''>(
    c?.tenantNationality || '',
  );
  const [clauseMode, setClauseMode] = useState<'bilingual' | 'english' | 'arabic'>(
    c?.clauseMode || 'bilingual',
  );
  // explicit link to the client directory (picked from the Tenant Name list)
  const [clientId, setClientId] = useState<string>(c?.clientId || '');

  const pickClient = (id: string) => {
    const cl = clients.find((x) => x.id === id);
    if (!cl) return;
    setClientId(cl.id);
    setTenant(cl.name || '');
    if (cl.phone) setPhone(cl.phone);
    if (cl.email) setEmail(cl.email);
    if (cl.nationality) {
      nationalityTouched.current = true;
      setNationality(cl.nationality);
      // keep an explicit Arabic-only choice; otherwise follow the nationality default
      setClauseMode((m) => (m === 'arabic' ? m : cl.nationality === 'foreign' ? 'english' : 'bilingual'));
    }
  };
  const nationalityTouched = useRef(!!c?.tenantNationality);

  // auto-default the nationality (and thus the clause mode) from the linked
  // client directory record while the user types the tenant name / phone
  useEffect(() => {
    if (!isNew || nationalityTouched.current) return;
    const norm = (v?: string) => String(v || '').replace(/[^0-9]/g, '');
    const byPhone = clients.find((cl) => phone.trim() && cl.phone && norm(cl.phone) === norm(phone));
    const byName = clients.find((cl) => tenant.trim() && cl.name && cl.name.trim().toLowerCase() === tenant.trim().toLowerCase());
    const client = byPhone || byName;
    if (client?.nationality) {
      setNationality(client.nationality);
      setClauseMode(client.nationality === 'foreign' ? 'english' : 'bilingual');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phone, tenant, clients, isNew]);

  const onNationalityChange = (v: 'egyptian' | 'foreign' | '') => {
    nationalityTouched.current = true;
    setNationality(v);
    // automatic default: Egyptian → Bilingual (Arabic + English), Non-Egyptian → English
    if (v === 'foreign') setClauseMode('english');
    else if (v === 'egyptian') setClauseMode('bilingual');
  };

  // clause snapshot: from the contract (existing) or from the template set
  // matching the selected clause mode (Egyptian bilingual / English), falling
  // back to the standard template when the set is empty
  const baseClauses = useMemo(() => {
    if (c && Array.isArray(c.clauses) && c.clauses.length) return c.clauses;
    const wanted = clauseMode === 'english' ? 'eg_en' : clauseMode === 'arabic' ? 'eg_ar' : 'eg_ar_en';
    let setClauses = clauseTemplates.filter((x) => (x.templateSet || 'standard') === wanted);
    // no Arabic-only set loaded yet → reuse the bilingual Egyptian set (rendered in Arabic only)
    if (!setClauses.length && clauseMode === 'arabic') setClauses = clauseTemplates.filter((x) => x.templateSet === 'eg_ar_en');
    const source = setClauses.length ? setClauses : clauseTemplates;
    return buildClauseSnapshot(source);
  }, [c, clauseTemplates, clauseMode]);
  const [clauseTexts, setClauseTexts] = useState<string[]>(baseClauses.map((cl) => cl.autoKey ? '' : cl.text || ''));
  // keep the editable texts aligned when the template set changes (mode switch)
  useEffect(() => {
    setClauseTexts(baseClauses.map((cl) => (cl.autoKey ? '' : cl.text || '')));
  }, [baseClauses]);

  const agreement = activeAgreementForUnit(unitId, agreements, dateFrom);
  const durationLabel = !dateFrom || !dateTo || dateTo <= dateFrom
    ? '—'
    : type === 'long'
      ? `${Math.max(1, Math.round(monthsBetween(dateFrom, dateTo)))} ${t('months')}`
      : `${Math.round((new Date(dateTo + 'T00:00:00').getTime() - new Date(dateFrom + 'T00:00:00').getTime()) / 86400000)} ${t('nightsW')}`;

  const onUnitChange = (id: string) => {
    setUnitId(id);
    const u = units.find((x) => x.id === id);
    const ag = activeAgreementForUnit(id, agreements);
    setComm(String(ag ? (type === 'short' ? ag.commissionShort : ag.commissionLong) : u ? unitCommissionPct(u, type) : 0));
  };

  const onTypeChange = (tp: NonNullable<Contract['type']>) => {
    setType(tp);
    const u = units.find((x) => x.id === unitId);
    const ag = activeAgreementForUnit(unitId, agreements);
    setComm(String(ag ? (tp === 'short' ? ag.commissionShort : ag.commissionLong) : u ? unitCommissionPct(u, tp) : 0));
  };

  const save = async () => {
    if (!tenant.trim()) {
      toast(t('clientNameReq'), 'error');
      return;
    }
    if (!dateFrom || !dateTo || dateTo <= dateFrom) {
      toast(t('checkOutAfter'), 'error');
      return;
    }
    // RULE: no tenant contract without an ACTIVE owner agreement
    if (!activeAgreementForUnit(unitId, agreements, dateFrom)) {
      toast(t('noAgreementForUnit'), 'error');
      return;
    }
    // RULE: no overlapping contracts on the same unit
    if (status === 'active' || status === 'draft') {
      const clash = contractOverlaps(contracts, unitId, dateFrom, dateTo, c?.id);
      if (clash) {
        toast(`${t('overlapContract')}: ${clash.contractNo}`, 'error');
        return;
      }
    }
    const rentN = Number(rent) || 0;
    const totalN = Number(total) || 0;
    if (type === 'long' && rentN <= 0) {
      toast(t('amountRequired'), 'error');
      return;
    }
    if (type === 'short' && totalN <= 0) {
      toast(t('amountRequired'), 'error');
      return;
    }

    // clause snapshot — locked clauses auto-filled from this contract's data
    const u = units.find((x) => x.id === unitId);
    const ctx: ClauseContext = {
      tenant: tenant.trim(),
      phone: phone.trim(),
      unit: u,
      dateFrom,
      dateTo,
      type,
      amount: type === 'long' ? rentN : totalN,
      deposit: Number(deposit) || 0,
      paymentDay: Number(payday) || 0,
      currency: settings.currency || 'EGP',
    };
    const clauses: Clause[] = baseClauses.map((cl, i) => ({
      title: cl.title,
      autoKey: cl.autoKey || '',
      text: cl.locked ? clauseAutoText(cl, ctx, (clauseMode === 'english' ? 'en' : clauseMode === 'arabic' ? 'ar' : 'bilingual') as ClauseLang) : (clauseTexts[i] ?? '').trim(),
      locked: !!cl.locked,
      required: !!cl.required,
    }));

    const prev = c;
    const norm = (v?: string) => String(v || '').replace(/[^0-9]/g, '');
    const matchedClient =
      clients.find((cl) => phone.trim() && cl.phone && norm(cl.phone) === norm(phone)) ||
      clients.find((cl) => tenant.trim() && cl.name && cl.name.trim().toLowerCase() === tenant.trim().toLowerCase());
    const data: Record<string, unknown> = {
      clientId: (clientId && clients.some((x) => x.id === clientId) ? clientId : matchedClient?.id) || null,
      contractNo: prev ? prev.contractNo : nextContractNo(contracts),
      unitId,
      tenantName: tenant.trim(),
      tenantPhone: phone.trim(),
      tenantEmail: email.trim(),
      emergencyPhone: emg1.trim(),
      emergencyPhone2: emg2.trim(),
      type,
      dateFrom,
      dateTo,
      status,
      rent: type === 'long' ? rentN : 0,
      total: type === 'short' ? totalN : 0,
      deposit: Number(deposit) || 0,
      // 0/undefined = no explicit payment day → schedule follows the start date
      paymentDay: payday === '' ? 0 : Number(payday) || 0,
      commissionPct: Number(comm) || 0,
      clauses,
      clauseMode,
      tenantNationality: nationality,
      notes: notes.trim(),
    };

    // Activation → generate the rent schedule (paid amounts are recomputed
    // from linked payments, so re-activation is safe)
    const draftContract = { ...data, type, rent: rentN, total: totalN, dateFrom, dateTo, paymentDay: payday === '' ? 0 : Number(payday) || 0 } as Partial<Contract>;
    if (status === 'active') {
      // activation posts the first period invoice immediately: the first
      // installment carries today's posting date, later ones post on due date
      data.activatedAt = prev?.activatedAt || todayISO();
      data.schedule = generateSchedule(draftContract, data.activatedAt as string);
    } else if (prev?.schedule) {
      data.schedule = prev.schedule;
    }

    try {
      if (prev) {
        await fsUpdate('contracts', prev.id, data);
        toast(t('contractUpdated'), 'success');
      } else {
        await fsAdd('contracts', data);
        toast(t('contractSaved'), 'success');
      }
      onSaved();
      onClose();
    } catch (e) {
      toast('Save failed: ' + (e as Error).message, 'error');
    }
  };

  if (sortedUnits.length === 0) {
    return (
      <Modal open onClose={onClose} title={t('newContract')} size="sm" footer={<Button variant="primary" size="sm" onClick={onClose}>{t('close')}</Button>}>
        <p className="text-[13px] text-ink2 py-4 text-center">{t('unitNeeded')}</p>
      </Modal>
    );
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={isNew ? t('newContract') : t('editContract')}
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button variant="primary" size="sm" onClick={save}>
            {c ? t('saveUpdate') : t('save')}
          </Button>
        </>
      }
    >
      <FormRow>
        <Field label={t('contractNo')}>
          <Input readOnly value={c ? c.contractNo || '—' : nextContractNo(contracts)} className="mono !font-bold !text-accent bg-surface2" />
        </Field>
        <Field label={`${t('selectUnitByCode')} *`}>
          <Select value={unitId} onChange={(e) => onUnitChange(e.target.value)}>
            {sortedUnits.map((u) => {
              const ok = !!activeAgreementForUnit(u.id, agreements);
              return (
                <option key={u.id} value={u.id}>
                  {unitCode(u)}
                  {ok ? '' : ' ⚠'}
                </option>
              );
            })}
          </Select>
        </Field>
      </FormRow>

      <div className="text-[12px] mb-3">
        {agreement ? (
          <span className="inline-flex items-center gap-2">
            <Badge tone="green">{agreement.agreementNo || ''}</Badge>
            <span className="text-ink3">{agreement.ownerName || ''}</span>
          </span>
        ) : (
          <Badge tone="red">{t('noActiveAgreement')}</Badge>
        )}
      </div>

      <FormRow>
        <Field label={`${t('tenantName')} *`}>
          <Combobox
            value={tenant}
            placeholder={t('pickClientL')}
            items={clients
              .slice()
              .sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')))
              .map((cl) => ({ key: cl.id, title: cl.name || '—', subtitle: [cl.clientCode, cl.phone].filter(Boolean).join(' · ') }))}
            filter={(it, q) => `${it.title} ${it.subtitle || ''}`.toLowerCase().includes(q)}
            onPick={pickClient}
            onQuery={(q) => {
              setTenant(q);
              // free typing breaks the explicit link unless it still equals the picked client
              if (clientId && clients.find((x) => x.id === clientId)?.name !== q) setClientId('');
            }}
          />
          {clientId && <div className="text-[10.5px] text-green mt-1">✓ {t('clientLinkedL')}</div>}
        </Field>
        <Field label={t('tenantPhone')}>
          <Input type="tel" dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+20 …" />
        </Field>
      </FormRow>
      <FormRow>
        <Field label={t('tenantEmail')}>
          <Input type="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label={`${t('emergencyPhone')} / ${t('emergencyPhone2')}`}>
          <div className="flex gap-1.5">
            <Input type="tel" dir="ltr" value={emg1} onChange={(e) => setEmg1(e.target.value)} placeholder="1" />
            <Input type="tel" dir="ltr" value={emg2} onChange={(e) => setEmg2(e.target.value)} placeholder="2" />
          </div>
        </Field>
      </FormRow>

      <FormRow>
        <Field label={`${t('type')} *`}>
          <Select value={type} onChange={(e) => onTypeChange(e.target.value as NonNullable<Contract['type']>)}>
            <option value="long">{t('longTerm')}</option>
            <option value="short">{t('shortTerm')}</option>
          </Select>
        </Field>
        <Field label={t('status')}>
          <Select value={status} onChange={(e) => setStatus(e.target.value as NonNullable<Contract['status']>)}>
            <option value="draft">{t('draft')}</option>
            <option value="active">{t('activeC')}</option>
            <option value="ended">{t('ended')}</option>
            <option value="cancelled">{t('cancelled')}</option>
          </Select>
        </Field>
      </FormRow>

      <FormRow cols={3}>
        <Field label={`${t('contractFrom')} *`}>
          <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
        </Field>
        <Field label={`${t('contractTo')} *`}>
          <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
        </Field>
        <Field label={t('duration')}>
          <Input readOnly value={durationLabel} className="bg-surface2" />
        </Field>
      </FormRow>
      <FormRow cols={3}>
        {type === 'long' && (
          <Field label={`${t('monthlyRent')} *`}>
            <Input type="number" step="0.01" min="0" value={rent} onChange={(e) => setRent(e.target.value)} />
          </Field>
        )}
        {type === 'short' && (
          <Field label={`${t('nightlyRate')} *`}>
            <Input type="number" step="0.01" min="0" value={total} onChange={(e) => setTotal(e.target.value)} />
          </Field>
        )}
        <Field label={t('deposit')}>
          <Input type="number" step="0.01" min="0" value={deposit} onChange={(e) => setDeposit(e.target.value)} />
        </Field>
        {type === 'long' && (
          <Field label={t('paymentDay')}>
            <Select value={payday} onChange={(e) => setPayday(e.target.value)}>
              <option value="">{t('paymentDayBlankHint')}</option>
              {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                <option key={d} value={String(d)}>{d}</option>
              ))}
            </Select>
          </Field>
        )}
      </FormRow>
      <FormRow>
        <Field label={t('commission')}>
          <Input type="number" step="0.1" min="0" max="100" value={comm} onChange={(e) => setComm(e.target.value)} />
        </Field>
        <Field label={t('notes')}>
          <Input value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
      </FormRow>

      {/* tenant nationality → contract clause mode (Egyptian lease) */}
      <FormRow cols={3}>
        <Field label={t('tenantNationalityL')}>
          <Select value={nationality} onChange={(e) => onNationalityChange(e.target.value as 'egyptian' | 'foreign' | '')}>
            <option value="">—</option>
            <option value="egyptian">{t('nationalityEgyptian')}</option>
            <option value="foreign">{t('nationalityForeign')}</option>
          </Select>
        </Field>
        <Field label={t('clauseModeL')}>
          <Select value={clauseMode} onChange={(e) => setClauseMode(e.target.value as 'bilingual' | 'english' | 'arabic')}>
            <option value="bilingual">{t('bilingualModeL')}</option>
            <option value="arabic">{t('arabicModeL')}</option>
            <option value="english">{t('englishModeL')}</option>
          </Select>
        </Field>
        <Field label="&nbsp;">
          <div className="h-9 flex items-center text-[11px] text-ink3 leading-snug">{t('modeAutoNote')}</div>
        </Field>
      </FormRow>

      <Divider />

      <div className="font-bold text-[13.5px] mb-1">{t('clauses')}</div>
      <p className="text-[11.5px] text-ink3 mb-2.5">{t('clauseSnapshotNote')}</p>
      <div>
        {baseClauses.map((cl, i) => (
          <div key={i} className={`clause-box ${cl.locked ? 'locked' : ''}`}>
            <div className="clause-head">
              <div className="clause-title">
                {cl.title}{' '}
                {cl.required ? <Badge tone="indigo">{t('requiredC')}</Badge> : <Badge>{t('optionalC')}</Badge>}
              </div>
              <Badge tone={cl.locked ? 'orange' : 'green'}>{cl.locked ? t('locked') : t('editable')}</Badge>
            </div>
            {cl.locked ? (
              <Textarea readOnly value="" placeholder="…" className="!bg-surface2" />
            ) : (
              <Textarea
                value={clauseTexts[i] ?? ''}
                placeholder={`${t('clauseText')}…`}
                onChange={(e) => setClauseTexts((prev) => prev.map((x, ix) => (ix === i ? e.target.value : x)))}
              />
            )}
          </div>
        ))}
      </div>
    </Modal>
  );
}
