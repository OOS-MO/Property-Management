import type { Timestamp } from 'firebase/firestore';

/* ============================================================
   DATA MODEL — field names identical to the oosrental_* collections
   Unit → Owner Agreement → Tenant Contract (+ Rent Schedule)
       → Payments/Expenses → Owner Statement + Tenant Statement + Cashier
   ============================================================ */

export type ManagementType = 'full' | 'key_holder' | 'marketing';
export type UnitStatus = 'active' | 'owner_stay' | 'maintenance' | 'inactive';

/** permanent owner record — units and agreements point to it via ownerId.
 *  ownerName/ownerPhone on those records stay as a denormalised snapshot. */
export interface Owner {
  id: string;
  name: string;
  phone?: string;
  email?: string;
  notes?: string;
  /** earlier spellings / names — keeps old payments (tagged by name) attached */
  aliases?: string[];
  createdAt?: Timestamp;
}

export interface Unit {
  id: string;
  ownerId?: string;
  code?: string; // MB1-2-15 = Building-Floor-UnitNo (unique, Latin)
  name?: string; // kept in sync with code (legacy views)
  governorate?: string;
  areaName?: string;
  location?: string;
  building?: string;
  floor?: string;
  unitNo?: string;
  ownerName?: string;
  owner?: string; // legacy alias
  ownerPhone?: string;
  ownerEmail?: string;
  emergencyPhone2?: string;
  managementType?: ManagementType;
  /** person / company holding the unit's keys */
  keyHolderName?: string;
  commissionShort?: number;
  commissionPct?: number; // legacy
  commissionLong?: number;
  amenities?: string[];
  type?: string;
  area?: string;
  pricingMode?: 'both' | 'daily' | 'monthly';
  priceDaily?: number;
  priceMonthly?: number;
  status?: UnitStatus;
  notes?: string;
  createdAt?: Timestamp;
}

export interface OwnerAgreement {
  id: string;
  ownerId?: string;
  agreementNo?: string; // OA-0001
  unitId: string;
  ownerName?: string;
  ownerPhone?: string;
  ownerEmail?: string;
  managementType?: ManagementType;
  commissionShort?: number;
  commissionLong?: number;
  /** fixed fee collected by the OFFICE for key-holder agreements (office income) */
  keyHolderFee?: number;
  startDate?: string;
  endDate?: string;
  status?: 'active' | 'ended';
  notes?: string;
  /** payment day for key-holder fee charges (1-31, clamped to month end). 0 = start date day */
  paymentDay?: number;
  /** read-only Owner Portal — non-guessable token; enabled + config live on the agreement */
  portalToken?: string;
  portalEnabled?: boolean;
  portalMaskNames?: boolean;
  /** show the Occupancy Schedule on the portal (undefined = shown, for existing links) */
  portalShowOccupancy?: boolean;
  portalTokenCreatedAt?: string;
  portalRevokedAt?: string;
  createdAt?: Timestamp;
}

export interface Clause {
  id?: string;
  title: string;
  autoKey?: string; // parties | unit | duration | rent | deposit | payment_day | ''
  text?: string;
  locked?: boolean;
  required?: boolean;
  order?: number;
}

export type InstallmentStatus = 'due' | 'paid' | 'partial' | 'overdue';

export interface Installment {
  dueDate: string;
  /** posting date of the invoice — the activation date for the first
   *  period, the due date for the following ones */
  postedAt?: string;
  amount: number;
  paidAmount: number;
  status: InstallmentStatus;
}

export type ContractType = 'long' | 'short';
export type ContractStatus = 'draft' | 'active' | 'ended' | 'cancelled';

export interface Contract {
  id: string;
  contractNo?: string; // C-00001
  unitId: string;
  tenantName?: string;
  tenantPhone?: string;
  clientId?: string; // optional link to the client directory
  tenantEmail?: string;
  emergencyPhone?: string;
  emergencyPhone2?: string;
  type?: ContractType;
  dateFrom?: string;
  dateTo?: string;
  status?: ContractStatus;
  /** early termination (long term): actual end + original period + reason */
  actualEndDate?: string;
  originalDateTo?: string;
  endedEarly?: boolean;
  terminationReason?: string;
  rent?: number; // long term monthly
  total?: number; // short term total
  deposit?: number;
  paymentDay?: number; // 1..31 (clamped to month end), 0 = start-date anchor
  commissionPct?: number;
  /** activation timestamp — the first rent invoice posts on this date */
  activatedAt?: string;
  /** contract language mode — auto-set from tenant nationality (Egyptian → bilingual) */
  clauseMode?: 'bilingual' | 'english' | 'arabic';
  /** tenant nationality snapshot used to auto-pick the clause mode */
  tenantNationality?: 'egyptian' | 'foreign' | '';
  /** who physically holds the security deposit (manual override; ledger derives from payments) */
  depositCustody?: 'office' | 'owner';
  clauses?: Clause[]; // snapshot copied at creation
  schedule?: Installment[];
  notes?: string;
  createdAt?: Timestamp;
}

export type PaymentType = 'income' | 'expense' | 'owner_share';

export interface Payment {
  id: string;
  type: PaymentType;
  date: string;
  amount: number;
  method?: string;
  category?: string;
  categoryId?: string;
  bank?: string;
  receiptNo?: string; // INC-0001 / EXP-0001 / TRF-0001
  notes?: string;
  reservationId?: string | null;
  contractId?: string | null;
  clientId?: string | null;
  unitId?: string | null;
  ownerName?: string;
  /** expense payer (moved from Settings → Expense Categories into the expense form) */
  payer?: 'owner' | 'tenant' | 'office';
  /** deposit settlement categories (see services/payments.ts DEPOSIT_*):
   *  expense + "Deposit Refund"  → cash refunded to tenant (DR deposit liability)
   *  expense + "Deposit Applied" → non-cash offset vs damages/arrears (method: Adjustment — No Cash)
   *  owner_share + "Deposit"     → custody transfer from Office to Owner */
  currency?: string;
  needsApproval?: boolean;
  approved?: boolean;
  createdBy?: string;
  createdByUid?: string | null;
  /** voided payments stay on file (numbering, audit) but count nowhere */
  voided?: boolean;
  voidedAt?: string;
  voidedBy?: string;
  voidReason?: string;
  /** withholding tax deducted by the payer: `amount` stays GROSS (settles the invoice),
   *  cash actually received = amount − withholdingAmount */
  withholdingRate?: number;
  withholdingAmount?: number;
  createdAt?: Timestamp;
}

export interface Client {
  id: string;
  name?: string;
  clientCode?: string; // CL-00001
  phone?: string;
  email?: string;
  idNumber?: string;
  /** Egyptian / Foreign — drives the contract clause mode auto-default */
  nationality?: 'egyptian' | 'foreign' | '';
  notes?: string;
  createdAt?: Timestamp;
}

export interface Reservation {
  id: string;
  unitId: string;
  clientId: string;
  checkIn: string;
  checkOut: string;
  rateMode?: 'daily' | 'monthly';
  rate?: number;
  total?: number;
  status?: 'confirmed' | 'tentative' | 'cancelled' | 'completed';
  notes?: string;
  source?: string;
  externalId?: string;
  createdAt?: Timestamp;
}

export type UserRole = 'oos' | 'user';

/** contract clause TEMPLATE from Settings (contracts keep their own snapshot) */
export interface ClauseTemplate {
  id: string;
  title: string;
  autoKey?: string;
  text?: string;
  locked?: boolean;
  required?: boolean;
  order?: number;
  /** template set: standard | Egyptian lease bilingual (AR+EN) | Egyptian lease English */
  templateSet?: 'standard' | 'eg_ar_en' | 'eg_en' | 'eg_ar';
}

export interface User {
  id: string;
  name?: string;
  username?: string;
  email?: string;
  role?: UserRole;
  permissions?: Record<string, boolean>;
  createdAt?: Timestamp;
}

export interface ExpenseCategory {
  id: string;
  nameEn: string;
  nameAr?: string;
  kind?: 'per_stay' | 'monthly' | 'incident';
  defaultPayer?: 'owner' | 'tenant' | 'office';
  defaultAmount?: number;
  approvalAbove?: number;
  needsReceipt?: boolean;
  status?: 'active' | 'inactive';
  createdAt?: Timestamp;
}

export interface Settings {
  company?: string;
  tagline?: string;
  logo?: string;
  currency?: string;
  currencies?: string[];
  exchangeRate?: number;
  bankNames?: string[];
  paymentMethods?: string[];
  address?: string;
  phone?: string;
  email?: string;
  defaultCommissionShort?: number;
  defaultCommissionLong?: number;
  maxExpenseWithoutApproval?: number;
  /** withholding tax (tax deducted at source by the payer on rent) */
  withholdingEnabled?: boolean;
  withholdingRate?: number;
  /** additive: receipt counter cache to keep INC/EXP/TRF numbering gap-free with read-economy */
  receiptCounters?: Record<string, number>;
  [key: string]: unknown;
}

/** permission page keys — same 12 keys as rental.html (future tabs stay forward-compatible) */
export const PERM_KEYS = [
  'dashboard',
  'units',
  'owner_agreements',
  'contracts',
  'clients',
  'payments',
  'owner_statement',
  'tenant_statement',
  'grid',
  'aging',
  'reports',
  'settings',
] as const;

export type PermKey = (typeof PERM_KEYS)[number];

/** report-level permissions (Settings → System Users → Report Permissions).
 *  A user needs the `reports` page permission AND the report's own key.
 *  Legacy users with no rpt_* key at all keep access to every report. */
export const REPORT_KEYS = [
  { key: 'rpt_pl', en: 'P&L Summary', ar: 'ملخص الأرباح والخسائر' },
  { key: 'rpt_income', en: 'Income Statement', ar: 'قائمة الدخل' },
  { key: 'rpt_expenses', en: 'Expenses Breakdown', ar: 'تفصيل المصروفات' },
  { key: 'rpt_balance', en: 'Balance Sheet', ar: 'الميزانية العمومية' },
  { key: 'rpt_ar', en: 'Accounts Receivable', ar: 'الذمم المدينة' },
  { key: 'rpt_aging', en: 'Aging Analysis', ar: 'تحليل الأعمر' },
  { key: 'rpt_withholding', en: 'Withholding Tax Report', ar: 'تقرير ضريبة الخصم والإضافة' },
  { key: 'rpt_owners', en: 'Owners Report', ar: 'تقرير الملاك' },
  { key: 'rpt_clients', en: 'Clients Report', ar: 'تقرير العملاء' },
  { key: 'rpt_reservations', en: 'Reservations', ar: 'الحجوزات' },
  { key: 'rpt_deposits', en: 'Deposits', ar: 'التأمينات' },
  { key: 'rpt_audit', en: 'Audit Log', ar: 'سجل التدقيق' },
] as const;

export type ReportKey = (typeof REPORT_KEYS)[number]['key'];
