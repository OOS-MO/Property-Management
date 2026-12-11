import { useDataStore } from '../store/data';
import type { Client, Contract, OwnerAgreement, Unit } from '../types/models';

/* ============================================================
   SELECTORS — synchronous access to the reference data cache
   ============================================================ */

export function getUnit(id?: string | null): Unit | undefined {
  if (!id) return undefined;
  return useDataStore.getState().units.find((u) => u.id === id);
}

export function getClient(id?: string | null): Client | undefined {
  if (!id) return undefined;
  return useDataStore.getState().clients.find((c) => c.id === id);
}

export function getContract(id?: string | null): Contract | undefined {
  if (!id) return undefined;
  return useDataStore.getState().contracts.find((c) => c.id === id);
}

export function getAgreement(id?: string | null): OwnerAgreement | undefined {
  if (!id) return undefined;
  return useDataStore.getState().agreements.find((a) => a.id === id);
}

export function allUnits(): Unit[] {
  return useDataStore.getState().units;
}
