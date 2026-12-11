# OOS Rental ERP — Audit Report

Date: 11 Dec 2026 · Scope: full source audit against all requested updates
Build: `npm run build` (`tsc --noEmit && vite build`) — **0 errors**

Legend: **Done** = verified in source and in the running app · **Completed now** = implemented during this audit.

## 1. Branding & Local Mode
| Requirement | Status | Evidence / files |
| --- | --- | --- |
| Stacked brand `OOS` / `Property Management` in header, login, boot screen | Done | `src/lib/brand.ts`, `src/components/layout/AppShell.tsx`, `src/modules/auth/LoginScreen.tsx`, `src/App.tsx` (BootScreen) |
| Brand in browser `<title>`, honouring a custom company name in Settings | Completed now | `src/App.tsx` sets `document.title` from `brandLines(settings)`; `index.html` default title |
| Brand in print headers | Done | `src/lib/print/frame.ts` (`docHeader` uses `brandLines`) |
| Browser-only local mode, zero paid services | Done | `src/firebase/client.ts` (`isLocalMode`), `src/lib/localDatabase.ts`; no network calls in local mode |
| Backward-compatible collection keys, IDs and counters (`C-00001`, `OA-0001`, `INC-/EXP-/TRF-`) | Done | `src/lib/codes.ts`, `src/services/payments.ts` (counter logic unchanged); storage prefix `oosrental.local.v1.` untouched |

## 2. Contract View & Print — Clauses
| Requirement | Status | Evidence / files |
| --- | --- | --- |
| Render all clauses from `clauseSnapshot`, fallback to active Settings templates | Done | `src/lib/contractClauses.ts` (`contractClauses`), used by `ContractDetail.tsx` and `src/lib/print/contract.ts` |
| Ordered by clause order, variables auto-filled (parties, unit, dates, rent, deposit, payment day) | Done | `contractClauses` sorts by `order`, locked clauses via `clauseAutoText` (`src/lib/schedule.ts`) |
| Arabic / bilingual direction (`dir` per paragraph) | Done | preview renders each line with `dir="auto"` + `text-start`; print renders one `dir="auto"` block per line |
| Show/hide clauses toggle (default shown when clauses exist) | Done | `ContractDetail.tsx` checkbox (`Clauses: ON/OFF`) passed to `printContract(contract, includeClauses)` |
| No literal `<br>` text in the print footer | Done | `src/lib/print/frame.ts` `docFooter` accepts `string[]` and joins real `<br/>`; contract/receipt/statement callers updated |

## 3. Owner Agreements — Key Holder Fee & Multi-Unit
| Requirement | Status | Evidence / files |
| --- | --- | --- |
| Key Holder Fee input next to Commission Long % (new + edit) | Done | `src/modules/agreements/AgreementForm.tsx` (conditional field), model `OwnerAgreement.keyHolderFee` |
| Multi-unit assignment (e.g. `MB1-1-109, FD1A-1-7`) with per-unit overlap validation | Done | `AgreementForm.tsx` multi-select; one agreement record per unit; `agreementOverlaps` checked per unit |
| Key Holder Fee in Owner Statement as DR management fee | Done | `src/lib/ownerStatement.ts` (`keyHolderFeeCharges` → DR row with agreement/unit reference) |
| Key Holder Fee in Reports as Office income | Done | `src/lib/analytics.ts` (`keyHolderFeesCollected`, `keyHolderFeesAccrued`), P&L + Income tabs in `ReportsPage.tsx` |

## 4. Reservation Grid — Auto Status, Quick Payment, Colours & Badges
| Requirement | Status | Evidence / files |
| --- | --- | --- |
| Auto status from payment state (unpaid → Tentative, partial → Confirmed/Received, paid → Completed) with manual override | Done | `src/modules/grid/ReservationForm.tsx` (`suggested`, `statusTouched`, apply link) |
| Record Payment inside the reservation flow | Done | `ReservationForm.tsx` footer button → saves then opens `PaymentForm` prefilled with the reservation |
| Distinct grid colours incl. Unconfirmed | Done | `src/modules/grid/TimelinePage.tsx` (`COLORS.unconfirmed`, legend entry) |
| Paid / Unpaid / Partial Pay badges on stays | Done | `TimelinePage.tsx` block badges; `src/lib/stays.ts` (`paymentStatusOf`) |

## 5. Reservations Report
| Requirement | Status | Evidence / files |
| --- | --- | --- |
| Reports → Reservations with unit, occupant, check-in/out, nights, type/source, status, amount, paid, balance, payment badges | Done | `src/modules/reports/ReservationsReport.tsx` |
| Filters: date range (overlapping/within), unit, stay status, payment status | Done | same file (`rangeMode`, `unitFilter`, `statusFilter`, `payFilter`) |
| A4 print | Done | `src/lib/print/reports.ts` (`printReservations`) |
| Excel `.xlsx` export | Completed now | `ReservationsReport.tsx` (`exportExcel`, summary + ledger sheets, dynamic `xlsx` import) |

## 6. Owner Statement — Search & Multi-Unit Split
| Requirement | Status | Evidence / files |
| --- | --- | --- |
| Search by unit code (incl. custom/numeric codes such as `0001`) and unit ID | Completed now (ID match added) | `src/modules/statements/OwnerStatementPage.tsx` (`unitQuery` matches code, unit no and unit id) |
| Dedicated address filter | Done | same file (`addressQuery` → `unitAddress`) |
| Dedicated owner-name filter distinguishing same-name owners | Done | same file (owners keyed by name + phone, phone shown as subtitle) |
| Unit multi-select to show 1, 2 or all units | Done | same file (`selectedUnits` chips + All) |
| Payment status + Key Holder Fee on Owner Statement | Done | `OwnerStatementPage.tsx` (stays table with badges, fee stat card); `src/lib/ownerStatement.ts` |
| Printed statement shows totals incl. Key Holder Fee | Completed now | `src/lib/print/statements.ts` (`printOwnerStatement` totals block) |

## 7. Read-Only Owner Portal
| Requirement | Status | Evidence / files |
| --- | --- | --- |
| Token management: generate, enable/disable, Copy Link, Regenerate/Revoke, name masking | Done | `src/modules/agreements/AgreementPortalModal.tsx`, `src/lib/portal.ts` |
| Token strength | Done (stronger than requested) | 32 cryptographically random bytes = 256-bit (requirement asked for 128-bit) |
| `/owner-portal/:token` and `#/owner-portal/<token>` in local mode | Done | `src/App.tsx` (route + hash listener), `src/modules/portal/OwnerPortalPage.tsx` |
| Mobile + desktop layouts | Done | `OwnerPortalPage.tsx` (card list under `md`, table above) |
| Only that owner's occupancy + DR/CR statement with payment statuses | Done | `src/lib/portal.ts` (`loadOwnerPortalBundle`, unit-scoped `occupancyRows` + `buildOwnerStatement`) |
| Print support | Completed now | `src/lib/print/statements.ts` (`printOwnerPortal`), print button in `OwnerPortalPage.tsx` |

## 8. Schedule, DR/CR, Deposits, Payer Routing, Aging & Office Scope
| Requirement | Status | Evidence / files |
| --- | --- | --- |
| Schedule anchored to contract start when Payment Day is blank | Completed now | `ContractForm.tsx` allows blank; `generateSchedule` uses the start day; `ContractDetail` shows "start day of each month" |
| Auto-post installment charges on activation (DR on Tenant Statement) | Done | `ContractForm.tsx` (`activatedAt` + `postedAt`), `TenantStatementPage.tsx` posts on `postedAt` |
| Advance rent labels with separate posting/due dates | Done | `TenantStatementPage.tsx` (`Advance Rent - Jan/2027 · Receipt # …`, two date columns) |
| DR/CR columns + running balances + legends on Tenant / Owner / Cashier | Done | `TenantStatementPage.tsx`, `OwnerStatementPage.tsx`, `src/modules/payments/CashierTab.tsx` |
| Deposits report: DR/CR/Balance, custody, action buttons, Excel export | Done | `src/modules/reports/DepositReport.tsx` |
| Expenses red with minus sign, strict payer routing | Done | `src/lib/format.ts` (`fmtMoneyNegative`), `PaymentForm.tsx`, statement payer filters |
| Aging separates future unbilled from current/overdue | Done | `src/lib/analytics.ts` (`isFuture`, `bucketKey`), `AgingTable.tsx` |
| Office Account scope across all report tabs | Done | `src/lib/analytics.ts` (`officeFigures`), `ReportsPage.tsx` |

## Edge cases & fixes found during the audit
1. **Clause auto-fill infinite recursion** — `clauseAutoText` called itself for each language, crashing contract detail/print. Fixed to call `clauseAutoTextParts`.
2. **Deposit counted as rent paid** — `paidForContract` included deposit receipts, understating the rent balance on the contract screen. Deposits are now excluded.
3. **Owner statement cross-unit leakage** — payments tagged to a unit outside the selected subset were included. The builder now scopes payments by unit.
4. **First invoice posting date** — activation posted the invoice on the due date; it now posts on the activation date (`postedAt`/`activatedAt`).
5. **Literal `<br>` in printed footers** — `docFooter` escaped the tag; it now accepts multiple lines and emits real breaks.
6. **Payment Day was never blank** — the form forced `1`, so schedules could not anchor to the start date. Blank is now honoured end-to-end.
7. **Print footer note duplication** — receipt/statement footers reused a single escaped string; both now pass line arrays.

## Notes
- "Party Pay" in the request is treated as the partial-payment badge, labelled **Partial Pay** in the UI.
- Legacy contracts without `clauseSnapshot` fall back to the active Settings templates; legacy schedules without `postedAt` keep their due date as the posting date (no data migration required).
- Existing local-storage documents are read unchanged; new fields are optional and additive.
