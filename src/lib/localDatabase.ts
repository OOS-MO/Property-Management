const STORAGE_PREFIX = 'oosrental.local.v1.';

export type LocalDocument = Record<string, unknown> & { id: string };

function collectionKey(collection: string): string {
  return `${STORAGE_PREFIX}collection.${collection}`;
}

export function readLocalCollection<T = Record<string, unknown>>(
  collection: string,
): (T & { id: string })[] {
  const raw = localStorage.getItem(collectionKey(collection));
  return raw ? (JSON.parse(raw) as (T & { id: string })[]) : [];
}

function writeLocalCollection(collection: string, documents: LocalDocument[]): void {
  localStorage.setItem(collectionKey(collection), JSON.stringify(documents));
}

function createId(): string {
  return globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function addLocalDocument<T extends Record<string, unknown>>(collection: string, data: T): string {
  const id = createId();
  const documents = readLocalCollection(collection);
  documents.push({ ...data, id });
  writeLocalCollection(collection, documents);
  return id;
}

export function setLocalDocument(
  collection: string,
  id: string,
  data: Record<string, unknown>,
  merge = true,
): void {
  const documents = readLocalCollection(collection);
  const index = documents.findIndex((document) => document.id === id);
  const next = { ...(merge && index >= 0 ? documents[index] : {}), ...data, id };
  if (index >= 0) documents[index] = next;
  else documents.push(next);
  writeLocalCollection(collection, documents);
}

/** bulk upsert by id (used by restore) — one read + one write per collection */
export function upsertLocalDocuments(collection: string, incoming: Record<string, unknown>[]): number {
  const documents = readLocalCollection(collection);
  const index = new Map(documents.map((d, i) => [d.id, i]));
  let n = 0;
  for (const raw of incoming) {
    const id = String(raw.id || '') || createId();
    const doc = { ...raw, id };
    const at = index.get(id);
    if (at !== undefined) documents[at] = doc;
    else {
      index.set(id, documents.length);
      documents.push(doc);
    }
    n++;
  }
  writeLocalCollection(collection, documents);
  return n;
}

export function getLocalDocument(collection: string, id: string): LocalDocument | undefined {
  return readLocalCollection(collection).find((document) => document.id === id);
}

export function deleteLocalDocument(collection: string, id: string): void {
  writeLocalCollection(collection, readLocalCollection(collection).filter((document) => document.id !== id));
}

export function readLocalValue<T>(key: string, fallback: T): T {
  const raw = localStorage.getItem(`${STORAGE_PREFIX}value.${key}`);
  return raw ? (JSON.parse(raw) as T) : fallback;
}

export function writeLocalValue<T>(key: string, value: T): void {
  localStorage.setItem(`${STORAGE_PREFIX}value.${key}`, JSON.stringify(value));
}

export async function hashLocalPassword(password: string): Promise<string> {
  const bytes = new TextEncoder().encode(password);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
