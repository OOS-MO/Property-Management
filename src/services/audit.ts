import { useDataStore } from '../store/data';
import { useAuthStore } from '../store/auth';
import { isLocalMode } from '../firebase/client';
import { fsAdd, fsDelete } from './firestore';
import { getLocalDocument } from '../lib/localDatabase';

/* ============================================================
   AUDIT LOG — every create / update / delete across the app
   is mirrored to the `audit_log` collection. The automatic hook
   (registered on import) patches the data store's write path.
   ============================================================ */

export interface AuditEntry {
  id?: string;
  action: 'create' | 'update' | 'delete';
  entity: string;
  entityId: string;
  summary: string;
  reason?: string;
  by?: string;
  byUid?: string | null;
  at?: string;
  /** compact snapshot of the record as it was (delete) */
  snapshot?: string;
  /** JSON of the changed fields before / after (update) or the new record (create) */
  before?: string;
  after?: string;
}

export const AUDIT_EVENT = 'oos-audit-log';

const MODULE_LABELS: Record<string, string> = {
  units: 'Units',
  clients: 'Clients',
  contracts: 'Contracts',
  owner_agreements: 'Owner Agreements',
  owners: 'Owners',
  reservations: 'Reservations',
  payments: 'Payments',
  expense_categories: 'Expense Categories',
  contract_clauses: 'Contract Clauses',
  users: 'Users',
  auth: 'Auth',
};
export const auditModuleLabel = (m: string) => MODULE_LABELS[m] || m;

export async function logAudit(e: Omit<AuditEntry, 'by' | 'at'> & { by?: string }): Promise<void> {
  const u = useAuthStore.getState().currentUser;
  try {
    await fsAdd('audit_log', {
      ...e,
      by: e.by || u?.name || u?.username || 'unknown',
      byUid: u?.id || null,
      at: new Date().toISOString(),
    });
    if (typeof window !== 'undefined') window.dispatchEvent(new Event(AUDIT_EVENT));
  } catch (err) {
    // the audit trail must never block the business action itself
    console.warn('audit log failed', err);
  }
}

/* delete a record AFTER writing its snapshot to the audit log */
export async function deleteAudited(entity: string, record: { id: string }, summary: string): Promise<void> {
  await logAudit({ action: 'delete', entity, entityId: record.id, summary, snapshot: JSON.stringify(record) });
  await withoutWriteHook(() => fsDelete(entity, record.id));
}

/* ---------------- automatic hook ---------------- */

type Rec = Record<string, unknown>;
const SKIP_KEYS = new Set(['updatedAt', 'createdAt', 'updatedBy', 'passwordHash', 'id']);
const STORE_KEY: Record<string, string> = {
  owner_agreements: 'agreements',
  expense_categories: 'expenseCategories',
  contract_clauses: 'clauseTemplates',
};

function findBefore(col: string, id: string): Rec | undefined {
  if (isLocalMode) return getLocalDocument(col, id) as Rec | undefined;
  const state = useDataStore.getState() as unknown as Record<string, unknown>;
  const list = state[STORE_KEY[col] || col];
  return Array.isArray(list) ? (list as Rec[]).find((x) => x.id === id) : undefined;
}

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const clip = (o: unknown, max = 1800) => {
  const s = JSON.stringify(o);
  return s.length > max ? s.slice(0, max) + '…' : s;
};

export function recordLabel(r?: Rec): string {
  if (!r) return '';
  return String(r.contractNo || r.agreementNo || r.receiptNo || r.code || r.name || r.nameEn || r.username || r.tenantName || r.ownerName || r.id || '');
}

export function diffFields(before: Rec | undefined, data: Rec): { before: Rec; after: Rec } {
  const b: Rec = {};
  const a: Rec = {};
  Object.keys(data).forEach((k) => {
    if (SKIP_KEYS.has(k) || data[k] === undefined) return;
    if (before && same(before[k], data[k])) return;
    b[k] = before ? before[k] ?? null : null;
    a[k] = data[k];
  });
  return { before: b, after: a };
}

function strip(d: Rec): Rec {
  const o: Rec = {};
  Object.keys(d).forEach((k) => {
    if (!SKIP_KEYS.has(k) && d[k] !== undefined) o[k] = d[k];
  });
  return o;
}

let writeHook: ((e: { op: 'create' | 'update' | 'delete'; col: string; id: string; data?: unknown }) => void) | null = null;
export function registerWriteHook(fn: typeof writeHook): void {
  writeHook = fn;
}
async function withoutWriteHook<T>(fn: () => Promise<T>): Promise<T> {
  const prev = writeHook;
  writeHook = null;
  try {
    return await fn();
  } finally {
    writeHook = prev;
  }
}

// called from the data store's write path
export function triggerWriteHook(e: { op: 'create' | 'update' | 'delete'; col: string; id: string; data?: unknown }): void {
  if (!writeHook) return;
  writeHook(e);
}

// this file registers the hook on import (side-effect)
registerWriteHook((e) => {
  const mod = auditModuleLabel(e.col);
  if (e.op === 'create') {
    const rec = strip(e.data as Rec || {});
    void logAudit({ action: 'create', entity: e.col, entityId: e.id, summary: `${mod}: ${recordLabel(rec)} created`, after: clip(rec) });
  } else if (e.op === 'update') {
    const before = findBefore(e.col, e.id);
    const after = strip(e.data as Rec || {});
    const diff = diffFields(before, after);
    if (Object.keys(diff.before).length || Object.keys(diff.after).length) {
      void logAudit({ action: 'update', entity: e.col, entityId: e.id, summary: `${mod}: ${recordLabel(after)} updated`, before: clip(diff.before), after: clip(diff.after) });
    }
  } else if (e.op === 'delete') {
    const before = findBefore(e.col, e.id);
    void logAudit({ action: 'delete', entity: e.col, entityId: e.id, summary: `${mod}: ${recordLabel(before)} deleted`, snapshot: clip(before) });
  }
});

/* --- Auth audit helpers --- */
export async function auditAuth(action: 'login' | 'logout', user: { id?: string; name?: string; username?: string } | null | undefined): Promise<void> {
  await logAudit({ action: action === 'login' ? 'create' : 'update', entity: 'auth', entityId: user?.id || 'unknown', summary: `Auth: ${action} — ${user?.name || user?.username || 'unknown'}` });
}
