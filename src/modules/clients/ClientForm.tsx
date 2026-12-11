import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Modal } from '../../components/ui/Modal';
import { Button, Field, FormRow, Input, Select, Textarea } from '../../components/ui/primitives';
import { useDataStore } from '../../store/data';
import { useLangStore, t } from '../../lib/i18n';
import { toast } from '../../store/toast';
import { nextClientCode } from '../../lib/codes';
import { fsAdd, fsUpdate } from '../../services/firestore';
import type { Client } from '../../types/models';

/* ============================================================
   CLIENT FORM — directory entry (CL-00001). Contracts link to a
   client by id, phone or exact name; reservations link by id.
   ============================================================ */

export function ClientForm({
  editing,
  onClose,
  onSaved,
}: {
  editing: Client | 'new';
  onClose: () => void;
  onSaved?: (id: string) => void;
}) {
  const { clients, refresh } = useDataStore();
  const c = editing === 'new' ? null : editing;
  const [name, setName] = useState(c?.name || '');
  const [phone, setPhone] = useState(c?.phone || '');
  const [email, setEmail] = useState(c?.email || '');
  const [idNumber, setIdNumber] = useState(c?.idNumber || '');
  const [nationality, setNationality] = useState<'egyptian' | 'foreign' | ''>(c?.nationality || '');
  const [notes, setNotes] = useState(c?.notes || '');
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (!name.trim()) {
      toast(t('clientNameReq'), 'error');
      return;
    }
    if (busy) return;
    setBusy(true);
    try {
      const data = {
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim(),
        idNumber: idNumber.trim(),
        nationality,
        notes: notes.trim(),
      };
      let id = c?.id || '';
      if (c) {
        await fsUpdate('clients', c.id, data);
        toast(t('clientUpdated'), 'success');
      } else {
        id = await fsAdd('clients', { ...data, clientCode: nextClientCode(clients) });
        toast(t('clientAdded'), 'success');
      }
      await refresh('clients');
      onSaved?.(id);
      onClose();
    } catch (e) {
      toast('Save failed: ' + (e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      size="sm"
      title={c ? t('editClient') : t('addClient')}
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button variant="primary" size="sm" onClick={save} disabled={busy}>
            {busy && <Loader2 size={14} className="animate-spin" />}
            {c ? t('saveUpdate') : t('save')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        {c && (
          <Field label={t('clientID')}>
            <Input readOnly value={c.clientCode || '—'} className="mono !font-bold !text-accent bg-surface2" />
          </Field>
        )}
        <Field label={`${t('fullName')} *`}>
          <Input value={name} onChange={(e) => setName(e.target.value)} autoFocus />
        </Field>
        <FormRow>
          <Field label={t('phone')}>
            <Input type="tel" dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+20 …" />
          </Field>
          <Field label={t('email')}>
            <Input type="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
        </FormRow>
        <Field label={t('idPassport')}>
          <Input dir="ltr" value={idNumber} onChange={(e) => setIdNumber(e.target.value)} />
        </Field>
        <Field label={t('tenantNationalityL')}>
          <Select value={nationality} onChange={(e) => setNationality(e.target.value as 'egyptian' | 'foreign' | '')}>
            <option value="">—</option>
            <option value="egyptian">{t('nationalityEgyptian')}</option>
            <option value="foreign">{t('nationalityForeign')}</option>
          </Select>
        </Field>
        <div className="text-[11px] text-ink3">{t('modeAutoNote')}</div>
        <Field label={t('notes')}>
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
        </Field>
      </div>
    </Modal>
  );
}
