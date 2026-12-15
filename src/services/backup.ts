import { collection, doc, getDocs, serverTimestamp, Timestamp, writeBatch } from 'firebase/firestore';
import { db, isLocalMode, NS } from '../firebase/client';
import { readLocalCollection, upsertLocalDocuments, deleteLocalDocument } from '../lib/localDatabase';
import { logAudit } from './audit';

/* ============================================================
   BACKUP / RESTORE
   · every business collection incl. payments, owners, audit log
   · document ids are PRESERVED, so unit / contract / owner links
     survive a restore (restore = upsert by id, nothing is lost)
   · Firestore writes are chunked (limit 500 ops per batch)
   ============================================================ */

export const BACKUP_COLLECTIONS = [
  'units',
  'owners',
  'clients',
  'owner_agreements',
  'contracts',
  'reservations',
  'payments',
  'expense_categories',
  'contract_clauses',
  'audit_log',
] as const;
export type BackupCollection = (typeof BACKUP_COLLECTIONS)[number];

export const BACKUP_VERSION = 4;
const CHUNK = 400;

export interface BackupFile {
  version: number;
  app: string;
  exportedAt: string;
  settings?: Record<string, unknown>;
  collections: Partial<Record<BackupCollection, Record<string, unknown>[]>>;
}

/** Firestore Timestamps → ISO strings so the JSON is portable */
function plain(v: unknown): unknown {
  if (v instanceof Timestamp) return v.toDate().toISOString();
  if (Array.isArray(v)) return v.map(plain);
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    if (typeof o.seconds === 'number' && typeof o.nanoseconds === 'number' && Object.keys(o).length === 2) {
      return new Date(o.seconds * 1000).toISOString();
    }
    return Object.fromEntries(Object.entries(o).map(([k, x]) => [k, plain(x)]));
  }
  return v;
}

export async function readWholeCollection(name: string): Promise<Record<string, unknown>[]> {
  if (isLocalMode) return readLocalCollection(name) as Record<string, unknown>[];
  const snap = await getDocs(collection(db, NS + '_' + name));
  const out: Record<string, unknown>[] = [];
  snap.forEach((d) => out.push(plain({ ...d.data(), id: d.id }) as Record<string, unknown>));
  return out;
}

export async function buildBackup(settings: Record<string, unknown>): Promise<BackupFile> {
  const collections: BackupFile['collections'] = {};
  for (const name of BACKUP_COLLECTIONS) collections[name] = await readWholeCollection(name);
  return { version: BACKUP_VERSION, app: 'OOS Property Management ERP', exportedAt: new Date().toISOString(), settings, collections };
}

export function downloadBackup(file: BackupFile, today: string): void {
  const blob = new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `oos-rental-backup-${today}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

/** accepts v4 (collections{}) and the old v3 layout (top-level arrays) */
export function normalizeBackup(data: Record<string, unknown>): BackupFile | null {
  if (data.collections && typeof data.collections === 'object') return data as unknown as BackupFile;
  if (Array.isArray(data.units) && Array.isArray(data.clients)) {
    const collections: BackupFile['collections'] = {};
    for (const name of BACKUP_COLLECTIONS) if (Array.isArray(data[name])) collections[name] = data[name] as Record<string, unknown>[];
    return { version: Number(data.version) || 3, app: String(data.app || ''), exportedAt: String(data.exportedAt || ''), settings: data.settings as Record<string, unknown>, collections };
  }
  return null;
}

/** ISO date strings written by export are fine for the app; Firestore gets real timestamps back */
function toStored(item: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = { ...item };
  delete out.id;
  for (const k of ['createdAt', 'updatedAt']) {
    const v = out[k];
    if (typeof v === 'string' && !Number.isNaN(Date.parse(v))) out[k] = Timestamp.fromDate(new Date(v));
  }
  if (!out.createdAt) out.createdAt = serverTimestamp();
  return out;
}

/** upsert every document by its original id; returns the number written */
export async function restoreBackup(file: BackupFile): Promise<number> {
  let total = 0;
  for (const name of BACKUP_COLLECTIONS) {
    const items = (file.collections[name] || []).filter((x) => x && typeof x === 'object');
    if (!items.length) continue;
    if (isLocalMode) {
      total += upsertLocalDocuments(name, items);
      continue;
    }
    for (let i = 0; i < items.length; i += CHUNK) {
      const batch = writeBatch(db);
      items.slice(i, i + CHUNK).forEach((item) => {
        const id = String(item.id || '') || doc(collection(db, NS + '_' + name)).id;
        batch.set(doc(db, NS + '_' + name, id), toStored(item));
      });
      await batch.commit();
      total += Math.min(CHUNK, items.length - i);
    }
  }
  return total;
}

/** wipe transactions (payments + reservations + contracts); units, owners, clients, agreements stay */
export async function deleteAllTransactions(): Promise<number> {
  let n = 0;
  for (const name of ['payments', 'reservations', 'contracts'] as const) {
    const items = await readWholeCollection(name);
    if (isLocalMode) {
      items.forEach((x) => deleteLocalDocument(name, String(x.id)));
      n += items.length;
      continue;
    }
    for (let i = 0; i < items.length; i += CHUNK) {
      const batch = writeBatch(db);
      items.slice(i, i + CHUNK).forEach((x) => batch.delete(doc(db, NS + '_' + name, String(x.id))));
      await batch.commit();
    }
    n += items.length;
  }
  await logAudit({ action: 'delete', entity: 'transactions', entityId: '*', summary: `Delete all transactions (${n} records)` });
  return n;
}
