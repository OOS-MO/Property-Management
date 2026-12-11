import { collection, doc, serverTimestamp, setDoc, updateDoc, deleteDoc, writeBatch } from 'firebase/firestore';
import { db, isLocalMode, NS } from '../firebase/client';
import { addLocalDocument, deleteLocalDocument, setLocalDocument } from '../lib/localDatabase';

/* ============================================================
   FIRESTORE HELPERS — CRUD with the same naming as rental.html
   ============================================================ */

export function col(colName: string) {
  return collection(db, NS + '_' + colName);
}

export function docRef(colName: string, id: string) {
  return doc(db, NS + '_' + colName, id);
}

export async function fsAdd<T extends Record<string, unknown>>(colName: string, data: T): Promise<string> {
  if (isLocalMode) return addLocalDocument(colName, { ...data, createdAt: new Date().toISOString() });
  const ref = doc(col(colName));
  await setDoc(ref, { ...data, createdAt: serverTimestamp() });
  return ref.id;
}

export async function fsUpdate(colName: string, id: string, data: Record<string, unknown>): Promise<void> {
  if (isLocalMode) {
    setLocalDocument(colName, id, { ...data, updatedAt: new Date().toISOString() });
    return;
  }
  await updateDoc(docRef(colName, id), { ...data, updatedAt: serverTimestamp() });
}

export async function fsDelete(colName: string, id: string): Promise<void> {
  if (isLocalMode) {
    deleteLocalDocument(colName, id);
    return;
  }
  await deleteDoc(docRef(colName, id));
}

export { writeBatch, serverTimestamp };
