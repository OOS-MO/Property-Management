import { create } from 'zustand';
import { registerCommissionDataSource } from '../lib/schedule';
import { collection, getDocs } from 'firebase/firestore';
import { db, isLocalMode, NS } from '../firebase/client';
import { readLocalCollection } from '../lib/localDatabase';
import type { Client, ClauseTemplate, Contract, ExpenseCategory, Owner, OwnerAgreement, Reservation, Unit, User } from '../types/models';

/* ============================================================
   DATA STORE — read-economy strategy (Spark plan):
   · onSnapshot ONLY for settings doc (see store/settings.ts)
   · reference collections loaded once per login via getDocs
   · payments NEVER fully loaded — targeted queries per screen
     (see services/queries.ts) + explicit refresh after writes
   ============================================================ */

export type SyncStatus = 'connecting' | 'syncing' | 'live' | 'offline';

const REFERENCE_COLS = [
  'units',
  'clients',
  'contracts',
  'owner_agreements',
  'owners',
  'reservations',
  'expense_categories',
  'contract_clauses',
] as const;

type ReferenceCol = (typeof REFERENCE_COLS)[number];

interface DataState {
  sync: SyncStatus;
  units: Unit[];
  clients: Client[];
  contracts: Contract[];
  agreements: OwnerAgreement[];
  owners: Owner[];
  reservations: Reservation[];
  expenseCategories: ExpenseCategory[];
  clauseTemplates: ClauseTemplate[];
  users: User[];
  loadAll: () => Promise<void>;
  loadUsers: () => Promise<void>;
  refresh: (col: ReferenceCol | 'users') => Promise<void>;
  setSync: (s: SyncStatus) => void;
}

async function fetchCol<T>(col: string): Promise<(T & { id: string })[]> {
  if (isLocalMode) return readLocalCollection<T>(col);
  const snap = await getDocs(collection(db, NS + '_' + col));
  const arr: (T & { id: string })[] = [];
  snap.forEach((d) => arr.push({ id: d.id, ...(d.data() as T) }));
  return arr;
}

export const useDataStore = create<DataState>((set, get) => ({
  sync: 'connecting',
  units: [],
  clients: [],
  contracts: [],
  agreements: [],
  owners: [],
  reservations: [],
  expenseCategories: [],
  clauseTemplates: [],
  users: [],

  loadAll: async () => {
    set({ sync: 'syncing' });
    try {
      const [units, clients, contracts, agreements, owners, reservations, expenseCategories, clauseTemplates] = await Promise.all([
        fetchCol<Unit>('units'),
        fetchCol<Client>('clients'),
        fetchCol<Contract>('contracts'),
        fetchCol<OwnerAgreement>('owner_agreements'),
        fetchCol<Owner>('owners'),
        fetchCol<Reservation>('reservations'),
        fetchCol<ExpenseCategory>('expense_categories'),
        fetchCol<ClauseTemplate>('contract_clauses'),
      ]);
      set({
        units,
        clients,
        contracts,
        agreements,
        owners,
        reservations,
        expenseCategories,
        clauseTemplates,
        sync: 'live',
      });
    } catch (e) {
      console.error('loadAll failed', e);
      set({ sync: 'offline' });
    }
  },

  loadUsers: async () => {
    const users = await fetchCol<User>('users');
    set({ users });
  },

  refresh: async (col) => {
    try {
      switch (col) {
        case 'units':
          set({ units: await fetchCol<Unit>('units') });
          break;
        case 'clients':
          set({ clients: await fetchCol<Client>('clients') });
          break;
        case 'contracts':
          set({ contracts: await fetchCol<Contract>('contracts') });
          break;
        case 'owner_agreements':
          set({ agreements: await fetchCol<OwnerAgreement>('owner_agreements') });
          break;
        case 'owners':
          set({ owners: await fetchCol<Owner>('owners') });
          break;
        case 'reservations':
          set({ reservations: await fetchCol<Reservation>('reservations') });
          break;
        case 'expense_categories':
          set({ expenseCategories: await fetchCol<ExpenseCategory>('expense_categories') });
          break;
        case 'contract_clauses':
          set({ clauseTemplates: await fetchCol<ClauseTemplate>('contract_clauses') });
          break;
        case 'users':
          set({ users: await fetchCol<User>('users') });
          break;
      }
    } catch (e) {
      console.error('refresh failed', col, e);
    }
  },

  setSync: (s) => {
    if (get().sync !== s) set({ sync: s });
  },
}));

registerCommissionDataSource(() => useDataStore.getState());
