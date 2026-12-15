# OOS — Property Management ERP

Modular React rewrite of the original `rental.html` single-file app.
**Scope of this release:** the full business loop — Units, Owner Agreements, Tenant Contracts (clause snapshots + rent schedule), Payments (Expenses / Income / Cashier Summary), Owner & Tenant Statements, Settings, **plus Phase 2: Dashboard, Clients directory, Aging, the five Reports and the Reservation Timeline Map.**

## Stack

- React 18 + Vite 5 + TypeScript (strict)
- Tailwind CSS 3 — every colour/font through the token block (Light ERP identity, Retool hairline discipline)
- Zustand (auth / settings / data / toast / lang stores)
- Firebase JS SDK v10 **modular** (tree-shaken) — optional Auth (email/password) + Firestore
- lucide-react icons, xlsx (Excel export, dynamic import)
- Browser-only local mode by default; optional Firebase cloud mode

## Compatibility with rental.html

When Firebase is configured, the app uses the same namespace and collections — **existing live data works with no migration**:

- `oosrental_units`, `oosrental_clients`, `oosrental_reservations`, `oosrental_payments`, `oosrental_users`, `oosrental_owner_agreements`, `oosrental_contracts`, `oosrental_expense_categories`, `oosrental_contract_clauses`, `oosrental_settings/global`
- Identical field names and numbering: unit codes `MB1-2-15`, contracts `C-00001`, agreements `OA-0001`, receipts `INC-0001 / EXP-0001 / TRF-0001`, clients `CL-00001`
- Same accounting rules: deposit is NOT income · no tenant contract without an active owner agreement · no overlapping dates · method + movement required on every payment · no payout before collection · expenses above the max get flagged for approval

**Additive change:** receipt counters are cached in `oosrental_settings/global.receiptCounters` (a transaction keeps INC/EXP/TRF numbering gap-free without loading the whole payments collection — Spark read-economy). The counters are `max(counter, highest existing receipt)` based, so legacy data is respected.

## Run locally (no Firebase required)

```bash
npm install
npm run dev        # http://localhost:5173
```

Without Firebase settings, the app runs in browser-only local mode and saves records in this browser's local storage. Sign in with `admin` / `admin123`. Local data is not synchronized or backed up to Firebase; use the in-app backup export to keep a copy.

To use Firebase instead, copy `.env.example` to `.env` and fill in **all six** `VITE_FB_*` values from your Firebase web app configuration, then restart Vite. Do not put Firebase service-account credentials in this file.

## Deploy to Firebase Hosting (free)

```bash
npm install -g firebase-tools
firebase login
# Configure all VITE_FB_* values in .env before building for cloud use.
# first-time bootstrap of rules (allows the very first admin login using VITE_BOOTSTRAP_PASSWORD):
firebase deploy --only firestore:rules,firestore:indexes
npm run build
firebase deploy --only hosting
# after the first admin login, switch to the production rules:
firebase deploy --only firestore:rules   # uses firestore.rules (already the default)
```

`firestore.rules` — production role-based rules (per-tab permissions, admins only for user management).
`firestore.rules.bootstrap` — identical except a brand-new account may self-create the first `oos` admin profile; deploy it only for the first setup session, then deploy the production rules again.

**Security tip:** after creating all users, consider disabling new email/password sign-ups in Firebase Console → Authentication → Sign-in method.

## Read-economy strategy (Spark plan)

- `onSnapshot` only for the settings doc (1 doc) — everything else is `getDocs` loaded on login / after each write
- Payments are **never** loaded as a whole collection: the Payments screen queries by date range with a limit, statements/cashier run targeted queries (`unitId in`, `contractId in`, date ranges)
- Dashboard / Reports / Aging / Clients share one cached query per end date (`store/paymentsCache.ts`, limit 5000): changing tabs or presets re-uses the in-memory result; writing a payment invalidates it. No extra `onSnapshot` is opened.
- Receipt numbering uses a settings-doc counter inside a `runTransaction`
- Import backup / delete-all use `writeBatch`

## Project structure

```
src/
├─ firebase/client.ts        # optional modular Firebase SDK init
├─ types/models.ts           # data model, identical field names
├─ lib/
│  ├─ i18n/                  # EN/AR dictionaries — default AR, RTL
│  ├─ format.ts              # money (EGP), ISO dates, number-to-words
│  ├─ codes.ts               # MB1-2-15, numbering, overlap guards, unit status
│  ├─ schedule.ts            # rent schedule, allocation, clause snapshot/auto-fill
│  ├─ analytics.ts           # single source of truth: aging, P&L, KPIs, client/unit rows
│  ├─ selectors.ts           # synchronous cache accessors
│  └─ print/                 # A4 window.open docs: receipts, contract, statements, reports
├─ store/                    # zustand: auth, settings, data, toast, paymentsCache
├─ services/                 # CRUD, payments (rules + counters), queries, users, reservations
├─ components/               # UI kit (hairline tables, pill buttons, modal, combobox…)
└─ modules/
   ├─ dashboard/             # KPI rows, cash trend, collections, unit performance, aging
   ├─ grid/                  # timeline map (units × days) + reservation form
   ├─ clients/               # client directory + history
   ├─ aging/                 # aging page + shared table
   ├─ reports/               # P&L, Income, Expenses, Clients, Aging
   ├─ units/ agreements/ contracts/ payments/ statements/ settings/ auth/
```

## Phase 1 test checklist (MB1-2-15)

1. Add unit `MB1-2-15` (Building `MB1`, Floor `2`, Unit `15`) with owner email + emergency phone + amenities — code preview auto-generates, duplicates blocked
2. Add an Owner Agreement on that unit (commissions prefill from the unit)
3. Add a Long-Term Tenant Contract with an edited clause (requires the active agreement; activation generates the monthly schedule)
4. Record 1 Rent Payment (method + movement required) — receipt `INC-0001`
5. Record 1 Cleaning expense (category from Settings → Expense Categories) — receipt `EXP-0001`
6. Owner Statement → Net Balance card (income − expenses − commission − transferred)
7. Tenant Statement → Net Balance card (charges − payments)
8. Payments → Cashier Summary: totals by method / unit, print + Excel

## Phase 2 test checklist

1. Dashboard: Collected Rent / Net Profit / Cash Balance / Outstanding + second row (Revenue accrued, Expenses, Net Profit, Collected cash, Outstanding, Active contracts). Presets This month / 3 months / Year / All time; charts: cash trend, collections by unit, unit performance, top expense categories, receivables aging.
2. Reports → P&L: Gross revenue (cash, deposits excluded) − expenses − owner payouts = net profit; memo shows accrued revenue, commission, deposits held, cash balance, outstanding.
3. Reports → Income / Expenses: date-filtered detail + category totals; Print/PDF (A4).
4. Reports → Clients: contracts, reservations, booked, paid, outstanding per client.
5. Reports → Aging and the Aging page: buckets Current / 1–30 / 31–60 / 61–90 / 90+, total must equal the dashboard Outstanding.
6. Timeline map: rows = units, columns = days; long blue, short green, owner-stay orange, maintenance red, vacant grey. Click a block → contract; click an empty day → reservation form prefilled.
7. Clients: add/edit/delete, search by code/name/phone/email, history (contracts, reservations, payments).
8. Numbers cross-check: Owner Statement net balance and Tenant Statement charges use the same INC/EXP/TRF receipts as Dashboard, Reports and Aging.

## Accounting definitions (Phase 2)

- **Deposit** (`income` category `Deposit`) is a held liability: excluded from revenue, profit and owner income; shown separately as Deposits Held.
- **Net profit (cash)** = income excluding deposits − expenses − owner payouts (`TRF`). This is the office-retained cash and ties to the P&L and cashier movements.
- **Revenue (accrued)** = rent-schedule installments due in the period + non-cancelled reservations checked in. Used for the accrued KPI, never mixed into the cash P&L.
- **Outstanding** = unpaid schedule installments + unpaid reservations as of the end date; the Aging buckets split the same amount by days overdue.

## Improvement pack (7 fixes)

1. **PaymentForm crash fixed** — empty expense-category list no longer throws (`?.catId ?? ''`); `public/favicon.svg` added (no more 404).
2. **Timeline map view modes** — dropdown: Yearly (12 month columns) / Monthly / Weekly / Daily, plus quick Year + Month pickers next to Prev / Today / Next. Navigation steps 1 day / 7 days / 1 month / 1 year depending on the mode.
3. **Sidebar** — distinct colour per section icon; the duplicate *Aging Report* link removed (Aging lives inside Reports; `/aging` deep link still works).
4. **Balance Sheet report** (Reports → Balance Sheet): Assets = Cash on hand + tenant receivables; Liabilities & Equity = Deposits held + Owner payables (per-owner breakdown) + Office retained earnings (balancing figure). Totals must match; A4 print supported.
5. **Make.com channel manager** — outbound webhook auto-fires on reservation created/updated/deleted when a URL is saved (toggleable, default ON); `oosrental_reservations` field reference (unitId, clientId, checkIn, checkOut, source, externalId, status), Test Webhook and a manual refresh button (single `getDocs`, no extra `onSnapshot` — Spark-safe).
6. **Payments** — one unified Record button replaced by **Record Expense** and **Record Income**; each opens the form preset to that type.
7. **Statements** — Net Balance is a big card, green when positive/settled and red when owed/negative (owner: green = owed to owner; tenant: red = outstanding); print (A4 window) now contains only the letterhead, owner/tenant name + period, the movements table and the net balance box; in-page printing (Ctrl+P) hides the sidebar, topbar, filters and control buttons via `print:hidden` + print CSS.

Spark-plan compliance is unchanged: no new `onSnapshot`, the manual Make.com refresh is a single on-demand `getDocs`, the webhook is a client-side `fetch`.

## Update pack — branding, DR/CR statements, deposits, office reports, Egyptian lease

**Backward compatible:** no collection keys, IDs or numbering formats changed (`C-00001`, `OA-0001`, `INC-/EXP-/TRF-`, `CL-00001`). Existing local-storage data and receipt counters keep working; all new fields are additive. `tsc --noEmit` (strict) passes.

1. **Branding** — stacked two-line brand **OOS / Property Management** in the app header, login screen, boot screen, browser `<title>` and all print templates (`src/lib/brand.ts`). A customized Company Name in Settings still wins; the legacy `OOS Rental` default auto-upgrades.
2. **Rent schedule anchoring** — installments anchor to the contract start date (start `10/12/2026`, monthly → `10/12/2026`, `10/01/2027`, …). Root cause fixed: all date helpers are now local-time safe (no UTC day-shift in UTC+ timezones like Africa/Cairo). When no payment day is set, the start date's day-of-month is used.
3. **Statements DR/CR** — Tenant Statement (receivable, normal DR), Owner Statement (payable, normal CR) and the Cashier summary (cash DR/CR + running balance) all use explicit **DR / CR** columns, running balances with DR/CR indicators and a top-of-statement legend (screen + print).
4. **Advance rent** — Posting Date and Due Date are separate columns; a payment posted before the covered period's due date is labelled `Advance Rent - Jan/2027 · Receipt # INC-0003`.
5. **Payer routing** — Owner-payer expenses post to the Owner statement only; Tenant-payer expenses post as DR charges on the Tenant statement (contract link required, validated); Office-payer expenses post to the Office account. Expense amounts render red with a leading minus (`-1,000.00`) incl. a live preview in Record Expense.
6. **Deposit Report** (Reports → Deposits) — DR/CR/Balance per contract with custody (Office/Owner) and status (Held / Partially Settled / Refunded / Transferred / Applied), actions (Record Deposit, Record Refund, Transfer to Owner, Apply to Damages/Arrears) and **Excel (.xlsx) export** (summary + ledger sheets). Deposits remain a held liability: receipts (CR) never count as revenue; refunds/transfers/applications settle the liability (DR). `Deposit Applied` is a non-cash adjustment (`Adjustment — No Cash`) excluded from cash totals.
7. **Aging** — future unbilled installments are separated into a **Future (Unbilled)** bucket; `Current`/`1–30`/`31–60`/`61–90`/`90+` only contain amounts due as of the As-of date; Days Overdue shows `—`/0 for future due dates; security deposits never age and applied credits net the outstanding amount.
8. **Reports tab = Office Account** — P&L / Income / Expenses show office commissions (computed on collected rent + explicit Commission receipts), office fees and Office-payer expenses only; rent collected for owners is a pass-through memo line; owner/tenant balances stay on their dedicated statements. Clients report gains a Commission Earned column. Balance Sheet labelled as the Office Account view.
9. **Egyptian lease clauses** — Settings → Contract Clauses ships three template sets (Standard / **Egyptian — Bilingual (Arabic + English)** / **Egyptian — English** for non-Egyptian tenants, referencing the Egyptian Civil Code No. 131 of 1948, Law No. 4 of 1996 and the Arbitration Law No. 27 of 1994) with a template-set selector. The contract form auto-picks the mode from tenant nationality (Egyptian → Bilingual, Non-Egyptian → English; also inferred from the linked client record). Bilingual clause snapshots render Arabic RTL-correct in the printed contract.

## Update pack (local mode)

- **Reports → Reservations**: occupancy report (unit, occupant, check-in/out, nights, type/source, status, amount/paid/balance) with date-range (overlapping/within), unit, status and payment-status filters, print and CSV export.
- **Owner Portal**: per-agreement non-guessable `portalToken` (enable/disable, Copy Link, Regenerate/Revoke, optional guest-name masking). Read-only responsive view at `#/owner-portal/<token>` (also `/owner-portal/:token`) showing the owner's units, occupancy schedule and Owner Statement (DR/CR). Data access is isolated in `src/lib/portal.ts` (`PortalDataSource`) so it can be backed by Firestore later without UI changes.
- **Owner Agreements**: Key Holder Fee field (office income, posted as a DR management fee on the Owner Statement) and multi-unit selection with per-unit overlap validation.
- **Reservation Grid**: automatic status suggestion from the payment state (manual override kept), a Record Payment action inside the reservation flow, a distinct Unconfirmed colour, and Paid / Partial Pay / Unpaid badges.
- **Owner Statement**: search by owner name, unit code (incl. custom numeric codes) and address; filter the statement to all units or a subset; stays listed with their payment status.
- **Contract activation**: the first rent invoice posts on the activation date (`postedAt` / `activatedAt`), later installments post on their due date, and the schedule stays anchored to the contract start day (no month-end drift).
- **Contract print/preview**: clause snapshot rendering (fallback to active templates), ordered, auto-filled, per-paragraph `dir="auto"` for Arabic/English, and a show/hide clauses toggle.
- **Reservations Report**: Excel `.xlsx` export (summary + ledger) in addition to A4 print.
- **Owner Portal print**: A4 print of the occupancy schedule (with payment statuses) and the DR/CR Owner Statement.
- **Payment Day**: leave it blank to anchor the rent schedule to the contract start day (shown as "start day of each month").
- Full requirement-by-requirement status: see [AUDIT-REPORT.md](AUDIT-REPORT.md).
