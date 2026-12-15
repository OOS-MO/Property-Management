import { useMemo, useState } from 'react';
import { useDataStore } from '../../store/data';
import { t } from '../../lib/i18n';
import { toast } from '../../store/toast';
import { unitCode } from '../../lib/codes';
import { buildOwnerDirectory, ownerMatches, type OwnerRecord } from '../../lib/owners';
import { migrateOwners, updateOwner } from '../../services/owners';
import { Modal } from '../../components/ui/Modal';
import { Button, Field, Input } from '../../components/ui/primitives';
import { Table, TableWrap, Td, Th } from '../../components/ui/DataTable';
import { Badge, EmptyState } from '../../components/ui/feedback';
import { confirmDialog } from '../../components/ui/Confirm';

/* Owners — permanent owner records. Units / agreements link to them by ownerId. */

export function OwnersTab() {
  const { units, agreements, owners } = useDataStore();
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState<OwnerRecord | null>(null);
  const [busy, setBusy] = useState(false);

  const dir = useMemo(() => buildOwnerDirectory(agreements, units, owners), [agreements, units, owners]);
  const rows = dir.filter((o) => ownerMatches(o, q));
  const unlinked = dir.filter((o) => !o.ownerId).length
    + units.filter((u) => !u.ownerId && (u.ownerName || u.owner)).length
    + agreements.filter((a) => !a.ownerId && a.ownerName).length;

  const migrate = async () => {
    if (!(await confirmDialog(t('migrateOwnersQ'), false))) return;
    setBusy(true);
    try {
      const r = await migrateOwners();
      toast(`${t('ownersCreated')}: ${r.created} · ${t('units')}: ${r.unitsLinked} · ${t('nav_owner_agreements')}: ${r.agreementsLinked}`, 'success');
    } catch (e) {
      toast('Failed: ' + (e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-surface border border-line rounded-lg shadow-card p-5 flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="font-bold text-[14px]">{t('ownersT')} ({dir.length})</div>
          <p className="text-[12px] text-ink3">{t('ownersHint')}</p>
        </div>
        <div className="flex gap-2">
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('search') + '…'} className="!w-52" />
          {unlinked > 0 && (
            <Button variant="primary" size="sm" onClick={migrate} disabled={busy}>
              {t('linkOwnersBtn')}
            </Button>
          )}
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState text={t('noData')} />
      ) : (
        <TableWrap className="!max-h-[60vh]">
          <Table minWidth="720px">
            <thead>
              <tr>
                <Th>{t('ownerName')}</Th>
                <Th>{t('ownerPhone')}</Th>
                <Th>{t('units')}</Th>
                <Th center>{t('status')}</Th>
                <Th width="70px" />
              </tr>
            </thead>
            <tbody>
              {rows.map((o) => (
                <tr key={o.key}>
                  <Td className="font-semibold">{o.name}</Td>
                  <Td mono>{o.phones[0] || '—'}</Td>
                  <Td>
                    <span className="mono text-[12px] text-accent font-bold">
                      {o.unitIds.map((id) => units.find((u) => u.id === id)).filter(Boolean).map((u) => unitCode(u!)).join(' · ') || '—'}
                    </span>
                  </Td>
                  <Td center>{o.ownerId ? <Badge tone="green">{t('linkedL')}</Badge> : <Badge tone="amber">{t('notLinkedL')}</Badge>}</Td>
                  <Td>
                    {o.ownerId && (
                      <Button variant="secondary" size="sm" onClick={() => setEditing(o)}>
                        {t('edit')}
                      </Button>
                    )}
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </TableWrap>
      )}
      {editing && <OwnerEdit rec={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function OwnerEdit({ rec, onClose }: { rec: OwnerRecord; onClose: () => void }) {
  const owner = useDataStore((s) => s.owners.find((x) => x.id === rec.ownerId));
  const [name, setName] = useState(rec.name);
  const [phone, setPhone] = useState(owner?.phone || rec.phones[0] || '');
  const [email, setEmail] = useState(owner?.email || '');
  const save = async () => {
    if (!name.trim() || !rec.ownerId) return;
    try {
      await updateOwner(rec.ownerId, { name, phone, email });
      toast(t('saved'), 'success');
      onClose();
    } catch (e) {
      toast('Failed: ' + (e as Error).message, 'error');
    }
  };
  return (
    <Modal
      open
      onClose={onClose}
      size="sm"
      title={t('edit')}
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose}>{t('cancel')}</Button>
          <Button variant="primary" size="sm" onClick={save}>{t('saveUpdate')}</Button>
        </>
      }
    >
      <Field label={t('ownerName')}><Input value={name} onChange={(e) => setName(e.target.value)} /></Field>
      <Field label={t('ownerPhone')}><Input type="tel" dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
      <Field label={t('ownerEmail')}><Input type="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
      <p className="text-[11.5px] text-ink3">{t('ownerEditHint')}</p>
    </Modal>
  );
}
