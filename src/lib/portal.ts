import { buildOwnerDirectory } from './owners';
import type { Client, Contract, ExpenseCategory, Owner, OwnerAgreement, Payment, Reservation, Unit } from '../types/models';
import { useDataStore } from '../store/data';
import { fetchOwnerPayments } from '../services/queries';
import { unitAddress, unitCode } from './codes';
import { occupancyRows, type OccupancyRow } from './stays';
import { buildOwnerStatement, type OwnerStatementTotals, type StatementMovementRow } from './ownerStatement';
import { useLangStore, t as translate } from './i18n';

/* ============================================================
   OWNER PORTAL — read-only shareable link (local mode first).

   The UI never reads storage directly: everything goes through
   PortalDataSource, so the same screen can later be backed by a
   Firestore collection + security rules (or a Cloud Function)
   without touching the portal UI.
   ============================================================ */

export interface PortalUnit {
  id: string;
  code: string;
  address: string;
  managementType?: string;
}

export interface OwnerPortalBundle {
  ownerName: string;
  ownerPhone: string;
  agreementNo: string;
  units: PortalUnit[];
  stays: OccupancyRow[];
  statement: { rows: StatementMovementRow[]; totals: OwnerStatementTotals };
  maskNames: boolean;
  /** owner chose to show / hide the Occupancy Schedule on the portal */
  showOccupancy: boolean;
  asOf: string;
}

export interface PortalReference {
  units: Unit[];
  reservations: Reservation[];
  contracts: Contract[];
  clients: Client[];
  agreements: OwnerAgreement[];
  owners?: Owner[];
  expenseCategories: ExpenseCategory[];
}

/** data access contract — swap the implementation for Firestore later */
export interface PortalDataSource {
  findAgreementByToken(token: string): Promise<OwnerAgreement | null>;
  fetchPayments(ownerName: string, unitIds: string[]): Promise<Payment[]>;
  reference(): Promise<PortalReference>;
}

const localPortalSource: PortalDataSource = {
  async findAgreementByToken(token: string) {
    const { agreements } = useDataStore.getState();
    return agreements.find((a) => a.portalToken === token && a.portalEnabled !== false && !!a.portalToken) || null;
  },
  async fetchPayments(ownerName: string, unitIds: string[]) {
    return fetchOwnerPayments(ownerName, unitIds);
  },
  async reference() {
    let s = useDataStore.getState();
    // the portal link can be opened directly (no login) — make sure the
    // reference collections are loaded once before building the bundle
    if (s.units.length === 0) {
      await s.loadAll();
      s = useDataStore.getState();
    }
    return {
      units: s.units,
      reservations: s.reservations,
      contracts: s.contracts,
      clients: s.clients,
      agreements: s.agreements,
      owners: s.owners,
      expenseCategories: s.expenseCategories,
    };
  },
};

export function getPortalDataSource(): PortalDataSource {
  return localPortalSource;
}

/** non-guessable token — 32 cryptographically random bytes, URL-safe */
export function generatePortalToken(): string {
  const bytes = new Uint8Array(32);
  globalThis.crypto.getRandomValues(bytes);
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return globalThis.btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** shareable link — hash route works on any static/local host */
export function portalUrl(token: string): string {
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}#/owner-portal/${encodeURIComponent(token)}`;
}

export function portalTokenFromHash(hash: string): string | null {
  const m = hash.match(/#\/owner-portal\/([^?&]+)/);
  return m ? decodeURIComponent(m[1]) : null;
}

/** full read-only bundle for one owner portal token (null = invalid/revoked) */
export async function loadOwnerPortalBundle(token: string): Promise<OwnerPortalBundle | null> {
  const source = getPortalDataSource();
  // load the reference data first: the portal link can be opened directly
  // (fresh browser, no login) so the agreements are not in memory yet
  const ref = await source.reference();
  const agreement = await source.findAgreementByToken(token);
  if (!agreement) return null;
  const ownerName = agreement.ownerName || '';
  // the same person may be spelled differently or sit on several agreements:
  // resolve the owner through the directory so ALL of their units are covered
  const dir = buildOwnerDirectory(ref.agreements, ref.units, ref.owners || []);
  const rec = dir.find((o) => o.unitIds.includes(agreement.unitId) || o.names.includes(ownerName));
  const ownerUnitIds = new Set(rec ? rec.unitIds : []);
  const ownerUnits = ref.units.filter((u) => ownerUnitIds.has(u.id) || (u.ownerName || u.owner) === ownerName);
  const unitIds = ownerUnits.map((u) => u.id);
  const payMap = new Map<string, Payment>();
  for (const n of rec?.names.length ? rec.names : [ownerName]) {
    (await source.fetchPayments(n, unitIds)).forEach((p) => payMap.set(p.id, p));
  }
  const payments = [...payMap.values()];

  const lang = useLangStore.getState().lang;
  // masked portals must not leak guest names through the statement description either
  const maskNamesEarly = !!agreement.portalMaskNames;
  const statement = buildOwnerStatement({
    payments,
    units: ref.units,
    agreements: ref.agreements,
    contracts: maskNamesEarly ? ref.contracts.map((c) => ({ ...c, tenantName: '' })) : ref.contracts,
    reservations: ref.reservations,
    clients: maskNamesEarly ? [] : ref.clients,
    expenseCategories: ref.expenseCategories,
    unitIds,
    lang,
    t: translate,
  });

  const maskNames = !!agreement.portalMaskNames;
  const showOccupancy = agreement.portalShowOccupancy !== false;
  const allStays = occupancyRows(ref.units, ref.reservations, ref.contracts, ref.clients, payments, unitIds).map((row) => ({
    ...row,
    occupant: maskNames ? translate('portalGuestMasked') : row.occupant,
    contact: maskNames ? '' : row.contact,
  }));
  // when the schedule is switched off nothing about the stays leaves the server-side bundle
  const stays = showOccupancy ? allStays : [];

  return {
    ownerName,
    ownerPhone: agreement.ownerPhone || ownerUnits[0]?.ownerPhone || '',
    agreementNo: agreement.agreementNo || '—',
    units: ownerUnits.map((u) => ({
      id: u.id,
      code: unitCode(u),
      address: unitAddress(u),
      managementType: u.managementType,
    })),
    stays,
    statement,
    maskNames,
    showOccupancy,
    asOf: new Date().toISOString().slice(0, 10),
  };
}
