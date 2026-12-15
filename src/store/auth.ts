import { create } from 'zustand';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  type User as FirebaseUser,
} from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db, isLocalMode, NS } from '../firebase/client';
import { addLocalDocument, hashLocalPassword, readLocalCollection, readLocalValue, writeLocalValue } from '../lib/localDatabase';
import type { PermKey, User, ReportKey } from '../types/models';
import { auditAuth } from '../services/audit';

/** Local mode: demo admin password. Cloud mode: one-time bootstrap password taken from
 *  VITE_BOOTSTRAP_PASSWORD (set it in .env, change the admin password right after first login). */
export const APP_FALLBACK_PASSWORD: string = isLocalMode ? 'admin123' : String(import.meta.env.VITE_BOOTSTRAP_PASSWORD || '');

function usernameToEmail(u: string): string {
  return u.includes('@') ? u : `${u}@oosrental.local`;
}

export interface AuthUser extends User {
  id: string;
}

interface AuthState {
  currentUser: AuthUser | null;
  authChecked: boolean; // onAuthStateChanged fired at least once
  statusText: string;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  bootstrap: () => () => void; // call once on app mount
  hasPerm: (page: PermKey | string) => boolean;
  hasReportPerm: (key: ReportKey | string) => boolean;
}

async function loadProfile(uid: string): Promise<AuthUser | null> {
  const snap = await getDoc(doc(db, NS + '_users', uid));
  if (!snap.exists()) return null;
  return { ...(snap.data() as User), id: uid } as AuthUser;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  currentUser: null,
  authChecked: false,
  statusText: 'connecting',

  login: async (usernameRaw, password) => {
    const username = usernameRaw.trim();
    if (isLocalMode) {
      const users = readLocalCollection<User & { passwordHash?: string }>('users');
      const account = users.find((user) => (user.username || '').toLowerCase() === username.toLowerCase());
      const validPassword = account?.username === 'admin'
        ? password === APP_FALLBACK_PASSWORD
        : !!account?.passwordHash && account.passwordHash === await hashLocalPassword(password);
      if (!account || !validPassword) throw new Error('wrongCredentials');
      const profile = { ...account, id: account.id } as AuthUser;
      writeLocalValue('session', account.id);
      set({ currentUser: profile, statusText: 'localReady' });
      void auditAuth('login', profile);
      return;
    }

    const email = usernameToEmail(username);
    set({ statusText: 'signing' });
    let cred;
    try {
      cred = await signInWithEmailAndPassword(auth, email, password);
    } catch (authErr) {
      const code = (authErr as { code?: string }).code || '';
      const notFound =
        code.includes('user-not-found') || code.includes('invalid-credential') || code.includes('invalid-login-credentials');
      // Bootstrap: first-time admin login (admin / admin123)
      if (APP_FALLBACK_PASSWORD && username === 'admin' && password === APP_FALLBACK_PASSWORD && notFound) {
        try {
          cred = await createUserWithEmailAndPassword(auth, email, password);
        } catch (e2) {
          if ((e2 as { code?: string }).code === 'auth/email-already-in-use') {
            throw new Error('adminExistsMismatch');
          }
          throw e2;
        }
        const ref = doc(db, NS + '_users', cred.user.uid);
        const existing = await getDoc(ref);
        if (!existing.exists()) {
          await setDoc(ref, {
            username: 'admin',
            name: 'OOS Admin',
            email,
            role: 'oos',
            permissions: {
              dashboard: true, units: true, owner_agreements: true, contracts: true, clients: true,
              payments: true, owner_statement: true, tenant_statement: true, grid: true, aging: true,
              reports: true, settings: true,
            },
            createdAt: serverTimestamp(),
          });
        }
      } else if (notFound) {
        throw new Error('wrongCredentials');
      } else {
        throw authErr;
      }
    }

    const profile = await loadProfile(cred.user.uid);
    if (!profile) {
      await signOut(auth);
      throw new Error('profileNotFound');
    }
    set({ currentUser: profile, statusText: 'signedIn' });
    void auditAuth('login', profile);
  },

  logout: async () => {
    await auditAuth('logout', get().currentUser);
    if (isLocalMode) {
      writeLocalValue('session', '');
      set({ currentUser: null, statusText: 'localReady' });
      return;
    }
    await signOut(auth);
    set({ currentUser: null, statusText: 'cloudReady' });
  },

  refreshProfile: async () => {
    const cur = get().currentUser;
    if (!cur) return;
    if (isLocalMode) {
      const profile = readLocalCollection<User>('users').find((user) => user.id === cur.id);
      if (profile) set({ currentUser: { ...profile, id: profile.id } as AuthUser });
      return;
    }
    const profile = await loadProfile(cur.id);
    if (profile) set({ currentUser: profile });
  },

  bootstrap: () => {
    if (isLocalMode) {
      let active = true;
      void (async () => {
        let users = readLocalCollection<User & { passwordHash?: string }>('users');
        let admin = users.find((user) => user.username === 'admin');
        if (!admin) {
          const id = addLocalDocument('users', {
            username: 'admin',
            name: 'Local Admin',
            email: 'admin@oosrental.local',
            role: 'oos',
            permissions: {},
            createdAt: new Date().toISOString(),
          });
          users = readLocalCollection<User & { passwordHash?: string }>('users');
          admin = users.find((user) => user.id === id);
        }

        const sessionId = readLocalValue('session', '');
        const profile = users.find((user) => user.id === sessionId);
        if (active) {
          set({
            currentUser: profile ? ({ ...profile, id: profile.id } as AuthUser) : null,
            authChecked: true,
            statusText: 'localReady',
          });
        }
      })();
      return () => {
        active = false;
      };
    }
    return onAuthStateChanged(auth, async (user: FirebaseUser | null) => {
      if (user) {
        const profile = await loadProfile(user.uid);
        if (profile) {
          set({ currentUser: profile, authChecked: true, statusText: 'signedIn' });
        } else {
          set({ authChecked: true, statusText: 'readySignIn' });
        }
      } else {
        set({ currentUser: null, authChecked: true, statusText: 'cloudReady' });
      }
    });
  },

  hasPerm: (page) => {
    const cur = get().currentUser;
    if (!cur) return false;
    if (cur.role === 'oos') return true;
    return !!(cur.permissions && cur.permissions[page]);
  },

  hasReportPerm: (key) => {
    const cur = get().currentUser;
    if (!cur) return false;
    if (cur.role === 'oos') return true;
    const perms = cur.permissions || {};
    if (!perms.reports) return false;
    // legacy users (no report-level keys saved yet) keep every report
    const hasAny = Object.keys(perms).some((k) => k.startsWith('rpt_'));
    return hasAny ? !!perms[key] : true;
  },
}));

export function firstAllowedPage(): string {
  const order = ['dashboard', 'grid', 'units', 'owner_agreements', 'contracts', 'clients', 'payments', 'owner_statement', 'tenant_statement', 'aging', 'reports', 'settings'];
  const hasPerm = useAuthStore.getState().hasPerm;
  for (const p of order) if (hasPerm(p)) return p;
  return 'units';
}
