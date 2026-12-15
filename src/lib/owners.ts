import type { Owner, OwnerAgreement, Unit } from '../types/models';
import { unitAddress, unitCode } from './codes';

/* ============================================================
   OWNER DIRECTORY — derives owners from agreements + units.
   Owners are matched by NORMALISED name or phone, so spelling
   variants ("أحمد  سامي" / "احمد سامى") and the same person on
   several agreements/units collapse into ONE owner with all units.
   A permanent Owner entity (ownerId) can replace this later.
   ============================================================ */

const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';

export function normalizeName(s?: string | null): string {
  return String(s || '')
    .replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d)))
    .replace(/[ً-ٰٟـ]/g, '') // tashkeel + tatweel
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function normalizePhone(s?: string | null): string {
  let d = String(s || '')
    .replace(/[٠-٩]/g, (c) => String(AR_DIGITS.indexOf(c)))
    .replace(/\D/g, '');
  if (d.startsWith('0020')) d = d.slice(4);
  else if (d.startsWith('20') && d.length >= 12) d = d.slice(2);
  d = d.replace(/^0+/, '');
  return d.length >= 7 ? d : ''; // too short to identify anyone
}

export interface OwnerRecord {
  key: string;
  /** set once the owner exists as a permanent record */
  ownerId?: string;
  name: string;
  /** every spelling seen — used to find legacy payments tagged by name */
  names: string[];
  phones: string[];
  unitIds: string[];
  /** lower-cased text the search box matches against */
  searchText: string;
}

export function buildOwnerDirectory(agreements: OwnerAgreement[], units: Unit[], owners: Owner[] = []): OwnerRecord[] {
  type Raw = { name: string; phone: string; unitId?: string; ownerId?: string; linked?: boolean };
  const raws: Raw[] = [];
  // permanent owners first: legacy (unlinked) records attach to them by name / phone
  owners.forEach((o) => raws.push({ name: o.name || '', phone: o.phone || '', ownerId: o.id }));
  agreements.forEach((a) => {
    if (a.ownerName || a.ownerPhone) raws.push({ name: a.ownerName || '', phone: a.ownerPhone || '', unitId: a.unitId, ownerId: a.ownerId, linked: !!a.ownerId });
  });
  units.forEach((u) => {
    const name = u.ownerName || u.owner || '';
    if (name || u.ownerPhone) raws.push({ name, phone: u.ownerPhone || '', unitId: u.id, ownerId: u.ownerId, linked: !!u.ownerId });
  });

  // union-find over name/phone identities
  const parent = new Map<string, string>();
  const find = (x: string): string => {
    if (!parent.has(x)) parent.set(x, x);
    let r = x;
    while (parent.get(r) !== r) r = parent.get(r)!;
    parent.set(x, r);
    return r;
  };
  const union = (a: string, b: string) => {
    const ra = find(a), rb = find(b);
    if (ra !== rb) parent.set(ra, rb);
  };
  const idsOf = (r: Raw) => {
    const ids: string[] = [];
    if (r.ownerId) ids.push('o:' + r.ownerId);
    if (r.linked) return ids; // linked records are decided by ownerId alone
    const n = normalizeName(r.name);
    const p = normalizePhone(r.phone);
    if (n) ids.push('n:' + n);
    if (p) ids.push('p:' + p);
    return ids;
  };
  raws.forEach((r) => {
    const ids = idsOf(r);
    ids.forEach((i) => find(i));
    for (let i = 1; i < ids.length; i++) union(ids[0], ids[i]);
  });

  const groups = new Map<string, { names: Map<string, number>; phones: Set<string>; unitIds: Set<string>; ownerId?: string }>();
  raws.forEach((r) => {
    const ids = idsOf(r);
    if (!ids.length) return;
    const root = find(ids[0]);
    const g: { names: Map<string, number>; phones: Set<string>; unitIds: Set<string>; ownerId?: string } =
      groups.get(root) || { names: new Map(), phones: new Set(), unitIds: new Set() };
    if (r.ownerId && !g.ownerId) g.ownerId = r.ownerId;
    if (r.name.trim()) g.names.set(r.name.trim(), (g.names.get(r.name.trim()) || 0) + 1);
    if (r.phone.trim()) g.phones.add(r.phone.trim());
    if (r.unitId) g.unitIds.add(r.unitId);
    groups.set(root, g);
  });

  const unitById = new Map(units.map((u) => [u.id, u]));
  return [...groups.entries()]
    .map(([key, g]) => {
      const ownerDoc = g.ownerId ? owners.find((o) => o.id === g.ownerId) : undefined;
      const names = [...g.names.entries()].sort((a, b) => b[1] - a[1]).map((e) => e[0]);
      const unitIds = [...g.unitIds].filter((id) => unitById.has(id));
      const us = unitIds.map((id) => unitById.get(id)!);
      const searchText = [
        ...names,
        ...g.phones,
        ...[...g.phones].map(normalizePhone),
        ...us.map((u) => unitCode(u)),
        ...us.map((u) => unitAddress(u)),
      ]
        .join(' ')
        .toLowerCase() + ' ' + names.map(normalizeName).join(' ');
      // the permanent record's own name always leads
      if (ownerDoc?.name) names.unshift(ownerDoc.name);
      const uniqNames = [...new Set([...names, ...(ownerDoc?.aliases || [])])];
      return { key: g.ownerId ? 'o:' + g.ownerId : key, ownerId: g.ownerId, name: uniqNames[0] || [...g.phones][0] || '—', names: uniqNames, phones: [...g.phones], unitIds, searchText };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** query matches name (normalised), phone digits, unit code or address */
export function ownerMatches(o: OwnerRecord, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const nq = normalizeName(q);
  const pq = normalizePhone(q);
  return o.searchText.includes(q) || (!!nq && o.searchText.includes(nq)) || (!!pq && o.searchText.includes(pq));
}
