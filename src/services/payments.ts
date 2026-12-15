import { runTransaction, doc, setDoc, serverTimestamp, collection } from 'firebase/firestore';
import { db, isLocalMode, NS } from '../firebase/client';
import { addLocalDocument, readLocalValue, writeLocalValue, setLocalDocument } from '../lib/localDatabase';
import type { Payment, PaymentType } from '../types/models';
import { fetchOwnerPayments, peekReceiptMaxima } from './queries';
import { getUnit, allUnits } from '../lib/selectors';
import { getSettings } from '../store/settings';
import type { AuthUser } from '../store/auth';
import { invalidatePaymentsCache } from '../store/paymentsCache';
import { useDataStore } from '../store/data';
import { buildOwnerDirectory } from '../lib/owners';
import { buildOwnerStatement } from '../lib/ownerStatement';

export const INCOME_CATS = ['Rent', 'Commission', 'Deposit', 'Key Holder Fee', 'Cleaning Fee', 'Other'];
export const TRANSFER_CATS = ['Rent', 'Payout to Owner', 'Commission', 'Expense', 'Deposit', 'Refund'];

/* Deposit custody & settlement categories — deposits stay a HELD LIABILITY,
 * never revenue. Used by the Deposit Report (Reports → Deposits):
 *   income      + "Deposit"        → collected & held (CR liability + office cash receipt)
 *   expense     + "Deposit Refund"  → refunded to tenant at move-out (DR + cash out)
 *   owner_share + "Deposit"         → custody transferred from Office to Owner
 *   expense     + "Deposit Applied" → applied to damages / arrears (non-cash, method "Adjustment — No Cash") */
export const DEPOSIT_RECEIPT_CAT = 'Deposit';
export const DEPOSIT_REFUND_CAT = 'Deposit Refund';
export const DEPOSIT_APPLIED_CAT = 'Deposit Applied';
export const DEPOSIT_TRANSFER_CAT = 'Deposit';
export const NON_CASH_METHOD = 'Adjustment — No Cash';

export interface PaymentDraft {
  type: PaymentType;
  date: string;
  amount: number;
  method: string;
  category: string;
  categoryId?: string;
  bank?: string;
  receiptNo?: string;
  notes?: string;
  reservationId?: string | null;
  contractId?: string | null;
  clientId?: string | null;
  unitId?: string | null;
  ownerName?: string;
  /** expense payer — Owner / Tenant / Office (chosen per expense in Record Expense) */
  payer?: 'owner' | 'tenant' | 'office' | '';
  /** withholding tax (tax deducted at source by the payer on rent) */
  withholdingRate?: number;
  withholdingAmount?: number;
}

export class PaymentValidationError extends Error {
  constructor(public i18nKey: string) {
    super(i18nKey);
  }
}

function parseReceipt(receiptNo: string): { prefix: string; n: number } | null {
  const m = String(receiptNo || '').match(/^(INC|EXP|TRF)-(\d+)$/);
  if (!m) return null;
  return { prefix: m[1], n: parseInt(m[2], 10) };
}

/**
 * Create a payment with:
 *  · unique, gap-free receipt numbers (INC/EXP/TRF) via a settings-doc counter
 *  · method + movement/description required
 *  · income requires a contract or reservation (deposit requires a contract)
 *  · no payout before collection (owner payouts ≤ collected rent of that owner)
 */
export async function createPayment(draft: PaymentDraft, user: AuthUser | null): Promise<string> {
  const s = getSettings();

  // ---- validation (i18n keys raised to the UI) ----
  if (!draft.date) throw new PaymentValidationError('dateRequired');
  if (!Number(draft.amount) || Number(draft.amount) <= 0) throw new PaymentValidationError('amountRequired');
  if (!draft.method) throw new PaymentValidationError('methodRequired');
  if (!draft.category) throw new PaymentValidationError('descriptionRequired');

  if (draft.type === 'income' && !draft.contractId && !draft.reservationId) {
    throw new PaymentValidationError('contractRequired');
  }
  if (draft.type === 'income' && draft.category === 'Deposit' && !draft.contractId) {
    throw new PaymentValidationError('contractRequired');
  }
  // payer routing: an expense charged to the TENANT account must be linked
  // to a contract so it appears on the right tenant statement
  if (draft.type === 'expense' && draft.payer === 'tenant' && !draft.contractId) {
    throw new PaymentValidationError('tenantPayerContractRequired');
  }

  let ownerName = draft.ownerName || '';
  const unit = draft.unitId ? getUnit(draft.unitId) : undefined;

  if (draft.type === 'owner_share') {
    ownerName = ownerName || (unit ? unit.ownerName || unit.owner || '' : '');
    if (!ownerName) throw new PaymentValidationError('noData');
    // deposit custody transfers (category "Deposit") settle a held
    // liability — the "no payout before collection" rule does not apply
    if (draft.category !== DEPOSIT_TRANSFER_CAT) {
      // RULE: no payout before collection
      const store = useDataStore.getState();
      const dir = buildOwnerDirectory(store.agreements, store.units, store.owners);
      const rec = dir.find((o) => o.names.includes(ownerName) || (unit && o.unitIds.includes(unit.id)));
      const ownerUnitIds = rec
        ? rec.unitIds
        : allUnits().filter((x) => (x.ownerName || x.owner) === ownerName).map((x) => x.id);
      const pm = new Map<string, Payment>();
      for (const n of rec?.names.length ? rec.names : [ownerName]) {
        (await fetchOwnerPayments(n, ownerUnitIds)).forEach((p) => pm.set(p.id, p));
      }
      const ownerPayments = [...pm.values()];
      // payable = collected rent net of commission, owner-borne expenses, key-holder
      // fees and earlier payouts — deposits and office-only income never count
      const { totals } = buildOwnerStatement({
        payments: ownerPayments,
        units: store.units,
        agreements: store.agreements,
        contracts: store.contracts,
        expenseCategories: [],
        unitIds: ownerUnitIds,
        lang: 'en',
        t: (k) => k,
      });
      if (Number(draft.amount) > totals.netBalance + 0.005) {
        throw new PaymentValidationError('payoutBlocked');
      }
    }
  }

  // expense approval flag (Settings: max expense without approval)
  let needsApproval = false;
  if (draft.type === 'expense') {
    const max = Number(s.maxExpenseWithoutApproval ?? 2000);
    if (Number(draft.amount) > max) needsApproval = true;
  }

  const data: Record<string, unknown> = {
    type: draft.type,
    date: draft.date,
    amount: Number(draft.amount),
    method: draft.method,
    category: draft.category,
    categoryId: draft.categoryId || '',
    bank: draft.bank || '',
    receiptNo: draft.receiptNo || '',
    notes: draft.notes || '',
    reservationId: draft.reservationId || null,
    contractId: draft.contractId || null,
    clientId: draft.clientId || null,
    unitId: draft.unitId || null,
    ownerName,
    payer: draft.type === 'expense' ? draft.payer || '' : '',
    currency: s.currency || 'EGP',
    createdBy: user ? user.name || user.username || 'unknown' : 'unknown',
    createdByUid: user ? user.id : null,
    createdAt: serverTimestamp(),
    withholdingRate: draft.withholdingRate || 0,
    withholdingAmount: draft.withholdingAmount || 0,
  };
  if (needsApproval) {
    data.needsApproval = true;
    data.approved = false;
  }

  // ---- receipt number: transaction on settings/global counter ----
  const prefix = draft.type === 'income' ? 'INC' : draft.type === 'expense' ? 'EXP' : 'TRF';
  const peeked = await peekReceiptMaxima();
  if (isLocalMode) {
    const settings = readLocalValue<Record<string, unknown>>('settings', {});
    const counters = (settings.receiptCounters as Record<string, number> | undefined) || {};
    const base = Math.max(Number(counters[prefix] || 0), peeked[prefix as 'INC' | 'EXP' | 'TRF'] || 0);
    const receiptNo = draft.receiptNo?.trim() || `${prefix}-${String(base + 1).padStart(4, '0')}`;
    const parsed = parseReceipt(receiptNo);
    const nextCounter = parsed && parsed.n > base ? parsed.n : base + 1;
    data.receiptNo = receiptNo;
    data.createdAt = new Date().toISOString();
    const id = addLocalDocument('payments', data);
    writeLocalValue('settings', { ...settings, receiptCounters: { ...counters, [prefix]: nextCounter } });
    invalidatePaymentsCache();
    return id;
  }

  const paymentRef = doc(collectionRef());
  const settingsRef = doc(db, NS + '_settings', 'global');
  await runTransaction(db, async (tx) => {
    const sSnap = await tx.get(settingsRef);
    const counters = (sSnap.data()?.receiptCounters as Record<string, number> | undefined) || {};
    const base = Math.max(Number(counters[prefix] || 0), peeked[prefix as 'INC' | 'EXP' | 'TRF'] || 0);

    let receiptNo = draft.receiptNo?.trim() || '';
    if (!receiptNo) {
      receiptNo = `${prefix}-${String(base + 1).padStart(4, '0')}`;
    }
    const parsed = parseReceipt(receiptNo);
    const nextCounter = parsed && parsed.n > base ? parsed.n : base + 1;

    data.receiptNo = receiptNo;
    tx.set(paymentRef, data);
    tx.set(settingsRef, { receiptCounters: { ...counters, [prefix]: nextCounter } }, { merge: true });
  });

  invalidatePaymentsCache();
  return paymentRef.id;
}

/** update an existing payment (no counter changes) */
export async function updatePayment(id: string, draft: PaymentDraft, user: AuthUser | null): Promise<void> {
  if (!draft.date) throw new PaymentValidationError('dateRequired');
  if (!Number(draft.amount) || Number(draft.amount) <= 0) throw new PaymentValidationError('amountRequired');
  if (!draft.method) throw new PaymentValidationError('methodRequired');
  if (!draft.category) throw new PaymentValidationError('descriptionRequired');

  let ownerName = draft.ownerName || '';
  if (draft.type === 'owner_share' && !ownerName) {
    const unit = draft.unitId ? getUnit(draft.unitId) : undefined;
    ownerName = unit ? unit.ownerName || unit.owner || '' : '';
  }

  const patch = {
    type: draft.type,
    date: draft.date,
    amount: Number(draft.amount),
    method: draft.method,
    category: draft.category,
    categoryId: draft.categoryId || '',
    bank: draft.bank || '',
    receiptNo: draft.receiptNo || '',
    notes: draft.notes || '',
    reservationId: draft.reservationId || null,
    contractId: draft.contractId || null,
    clientId: draft.clientId || null,
    unitId: draft.unitId || null,
    ownerName,
    payer: draft.type === 'expense' ? draft.payer || '' : '',
    updatedBy: user ? user.name || user.username || 'unknown' : 'unknown',
    updatedAt: new Date().toISOString(),
    withholdingRate: draft.withholdingRate || 0,
    withholdingAmount: draft.withholdingAmount || 0,
  };
  if (isLocalMode) setLocalDocument('payments', id, patch);
  else await setDoc(doc(db, NS + '_payments', id), { ...patch, updatedAt: serverTimestamp() }, { merge: true });
  invalidatePaymentsCache();
}

function collectionRef() {
  return collection(db, NS + '_payments');
}

/** helpers for UI labels */
export function incomeCategoryOf(p: Payment): string {
  return p.category || 'Rent';
}

export function expenseCategoryName(p: Payment, categories: { id: string; nameEn: string; nameAr?: string }[], lang: 'ar' | 'en'): string {
  if (p.categoryId) {
    const cat = categories.find((c) => c.id === p.categoryId);
    if (cat) return lang === 'ar' && cat.nameAr ? cat.nameAr : cat.nameEn;
  }
  return p.category || p.notes || '—';
}

export function catLabel(cat: string, t: (k: string) => string): string {
  const map: Record<string, string> = {
    Rent: t('rent'),
    Commission: t('commissionI'),
    Deposit: t('depositI'),
    Other: t('other'),
    'Key Holder Fee': t('keyHolderFee'),
    'Cleaning Fee': t('cleaningFee'),
    'Payout to Owner': t('payoutToOwner'),
    Refund: t('refund'),
    Expense: t('expense'),
    'Deposit Refund': t('depositRefundL'),
    'Deposit Applied': t('depositAppliedL'),
  };
  return map[cat] || cat;
}
