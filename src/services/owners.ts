import { useDataStore } from '../store/data';
import { buildOwnerDirectory, normalizeName, normalizePhone } from '../lib/owners';
import { fsAdd, fsUpdate } from './firestore';

/* ============================================================
   OWNER ENTITY — permanent owner records (oosrental_owners).
   Units and agreements keep ownerName/ownerPhone as a snapshot
   and point to the record through ownerId.
   ============================================================ */

export interface OwnerInput {
  ownerId?: string;
  name: string;
  phone?: string;
  email?: string;
}

/** returns the ownerId for the given details: the picked owner, an existing
 *  owner with the same normalised name / phone, or a newly created one */
export async function ensureOwner(input: OwnerInput): Promise<string | undefined> {
  const name = input.name.trim();
  const phone = (input.phone || '').trim();
  const email = (input.email || '').trim();
  if (!name && !phone) return undefined;
  const { owners, refresh } = useDataStore.getState();

  let id = input.ownerId && owners.some((o) => o.id === input.ownerId) ? input.ownerId : undefined;
  if (!id) {
    const nn = normalizeName(name);
    const np = normalizePhone(phone);
    id = owners.find((o) => (nn && normalizeName(o.name) === nn) || (np && normalizePhone(o.phone) === np))?.id;
  }
  if (id) {
    // fill details the record is still missing (never overwrite silently)
    const o = owners.find((x) => x.id === id)!;
    const patch: Record<string, unknown> = {};
    if (!o.phone && phone) patch.phone = phone;
    if (!o.email && email) patch.email = email;
    if (Object.keys(patch).length) {
      await fsUpdate('owners', id, patch);
      await refresh('owners');
    }
    return id;
  }
  const newId = await fsAdd('owners', { name: name || phone, phone, email });
  await refresh('owners');
  return newId;
}

/** edit an owner: updates the record and the name/phone snapshot on all its
 *  units and agreements; the previous name is kept as an alias */
export async function updateOwner(ownerId: string, data: { name: string; phone?: string; email?: string }): Promise<void> {
  const st = useDataStore.getState();
  const o = st.owners.find((x) => x.id === ownerId);
  if (!o) return;
  const name = data.name.trim();
  const aliases = new Set(o.aliases || []);
  if (o.name && o.name !== name) aliases.add(o.name);
  const snap = { ownerName: name, ownerPhone: (data.phone || '').trim(), ownerEmail: (data.email || '').trim() };
  await fsUpdate('owners', ownerId, { name, phone: snap.ownerPhone, email: snap.ownerEmail, aliases: [...aliases] });
  for (const u of st.units.filter((x) => x.ownerId === ownerId)) await fsUpdate('units', u.id, snap);
  for (const a of st.agreements.filter((x) => x.ownerId === ownerId)) await fsUpdate('owner_agreements', a.id, snap);
  await Promise.all([st.refresh('owners'), st.refresh('units'), st.refresh('owner_agreements')]);
}

/** one-off conversion of the existing name-based data: creates an owner record
 *  for every derived owner and stamps ownerId on their units and agreements */
export async function migrateOwners(): Promise<{ created: number; unitsLinked: number; agreementsLinked: number }> {
  const st = useDataStore.getState();
  const dir = buildOwnerDirectory(st.agreements, st.units, st.owners);
  let created = 0, unitsLinked = 0, agreementsLinked = 0;
  for (const rec of dir) {
    let id = rec.ownerId;
    if (!id) {
      id = await fsAdd('owners', { name: rec.name, phone: rec.phones[0] || '', email: '', aliases: rec.names.filter((n) => n !== rec.name) });
      created++;
    }
    const ids = new Set(rec.unitIds);
    for (const u of st.units) {
      if (ids.has(u.id) && u.ownerId !== id) {
        await fsUpdate('units', u.id, { ownerId: id });
        unitsLinked++;
      }
    }
    for (const a of st.agreements) {
      // an agreement belongs to the owner it names (a unit may have changed hands)
      const an = normalizeName(a.ownerName), ap = normalizePhone(a.ownerPhone);
      const mine = an || ap
        ? rec.names.some((n) => normalizeName(n) === an) || (!!ap && rec.phones.some((p) => normalizePhone(p) === ap))
        : ids.has(a.unitId);
      if (mine && a.ownerId !== id) {
        await fsUpdate('owner_agreements', a.id, { ownerId: id });
        agreementsLinked++;
      }
    }
  }
  await Promise.all([st.refresh('owners'), st.refresh('units'), st.refresh('owner_agreements')]);
  return { created, unitsLinked, agreementsLinked };
}
