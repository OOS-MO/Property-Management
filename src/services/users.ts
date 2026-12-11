import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db, isLocalMode, NS } from '../firebase/client';
import { addLocalDocument, hashLocalPassword, readLocalCollection } from '../lib/localDatabase';
import { fsDelete, fsUpdate } from './firestore';
import type { User } from '../types/models';

/* ============================================================
   USERS — max 10, roles oos/user, per-tab permissions.
   Creation flow (same as rental.html, hardened):
   1. create the Auth account (signs the app in as the NEW user)
   2. sign out, sign back in as the ADMIN (re-auth password)
   3. write the profile doc AS ADMIN (firestore.rules requires admin)
   ============================================================ */

export function usernameToEmail(u: string): string {
  return u.includes('@') ? u : `${u}@oosrental.local`;
}

export class UserCreationError extends Error {
  constructor(public i18nKey: string) {
    super(i18nKey);
  }
}

export interface NewUserDraft {
  name: string;
  username: string;
  password: string;
  role: 'oos' | 'user';
  perms: Record<string, boolean>;
}

export async function createUserAsAdmin(draft: NewUserDraft, adminEmail: string, adminPassword: string): Promise<void> {
  const email = usernameToEmail(draft.username);
  if (isLocalMode) {
    const users = readLocalCollection<User & { passwordHash?: string }>('users');
    if (users.some((user) => (user.username || '').toLowerCase() === draft.username.toLowerCase())) {
      throw new UserCreationError('userNameTakenL');
    }
    addLocalDocument('users', {
      name: draft.name,
      username: draft.username,
      email,
      role: draft.role,
      permissions: draft.perms,
      passwordHash: await hashLocalPassword(draft.password),
      createdAt: new Date().toISOString(),
    });
    return;
  }

  let cred;
  try {
    cred = await createUserWithEmailAndPassword(auth, email, draft.password);
  } catch (err) {
    const code = (err as { code?: string }).code || '';
    if (code === 'auth/email-already-in-use') throw new UserCreationError('userNameTakenL');
    throw err;
  }

  const newUid = cred.user.uid;
  await signOut(auth);

  try {
    await signInWithEmailAndPassword(auth, adminEmail, adminPassword);
  } catch {
    throw new UserCreationError('loginError');
  }

  await setDoc(doc(db, NS + '_users', newUid), {
    name: draft.name,
    username: draft.username,
    email,
    role: draft.role,
    permissions: draft.perms,
    createdAt: serverTimestamp(),
  });
}

export async function updateUser(id: string, patch: Partial<User> & { permissions?: Record<string, boolean> }): Promise<void> {
  await fsUpdate('users', id, patch as Record<string, unknown>);
}

export async function deleteUser(id: string): Promise<void> {
  await fsDelete('users', id);
}
