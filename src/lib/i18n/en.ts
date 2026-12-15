/** EN dictionary — ported verbatim from rental.html I18N */
export const EN: Record<string, string> = {
  tagline: 'Property Management Office', username: 'Username', password: 'Password', signIn: 'Sign In', logout: 'Logout',
  defaultAdmin: 'Default admin', connecting: 'Connecting to cloud...', cloudReady: 'Cloud connected — please sign in', signedIn: 'Signed in — loading...', readySignIn: 'Ready to sign in', cloudConnected: 'Cloud connected', localMode: 'Local mode — data is saved in this browser',
  wrongCredentials: 'Wrong username or password', enterUserPass: 'Enter username and password', loginError: 'Login error: ', profileNotFound: 'User profile not found. Contact admin.', adminExistsMismatch: 'Admin exists but password mismatch. Use correct password.', accessDenied: 'Access denied',

  nav_dashboard: 'Dashboard', nav_grid: 'Reservation Grid', nav_units: 'Units', nav_owner_agreements: 'Owner Agreements', nav_contracts: 'Tenant Contracts', nav_clients: 'Clients', nav_payments: 'Payments', nav_owner_statement: 'Owner Statement', nav_tenant_statement: 'Tenant Statement', nav_aging: 'Aging Report', nav_reports: 'Reports', nav_settings: 'Settings',

  // common
  save: 'Save', saveUpdate: 'Update', cancel: 'Cancel', del: 'Delete', edit: 'Edit', print: 'Print', close: 'Close', add: 'Add', search: 'Search', actions: 'Actions', date: 'Date', from: 'From', to: 'To', reset: 'Reset', today: 'Today', total: 'Total', amount: 'Amount', notes: 'Notes', status: 'Status', type: 'Type', method: 'Method', unit: 'Unit', client: 'Client', owner: 'Owner', tenant: 'Tenant', all: 'All', allTypes: 'All Types', currency: 'Currency', user: 'User', yes: 'Yes', no: 'No', none: '—', noData: 'No data', searchDots: 'Search...', prev: '← Prev', next: 'Next →', serial: 'No.', balance: 'Balance', description: 'Description', movement: 'Movement', category: 'Category', active: 'Active', code: 'Code', name: 'Name', phone: 'Phone', email: 'Email', address: 'Address', startDate: 'Start Date', endDate: 'End Date', printAll: 'Print All', generated: 'Generated', signature: 'Signature', createdBy: 'Created By', seeDetails: 'View', duration: 'Duration',

  // units
  units: 'Units', addUnit: 'Add Unit', editUnit: 'Edit Unit', governorate: 'Governorate', area: 'Area', location: 'Location / Compound', building: 'Building', floor: 'Floor', unitNo: 'Unit No.', unitCode: 'Unit Code (auto)', ownerName: 'Owner Name', ownerPhone: 'Owner Phone', ownerEmail: 'Owner Email', emergencyPhone2: 'Emergency Phone 2', managementType: 'Management Type', fullManagement: 'Full Management', keyHolder: 'Key Holder', marketingOnly: 'Marketing Only', commissionShort: 'Commission Short %', commissionLong: 'Commission Long %', amenities: 'Features / Amenities', statusAuto: 'Status (auto)', available: 'Available', longTermRented: 'Long Term Rented', shortTermRented: 'Short Term Rented', maintenance: 'Maintenance', ownerStay: 'Owner Stay', codeExists: 'Code already exists', unitSaved: 'Unit saved', unitUpdated: 'Unit updated', unitDeleted: 'Unit deleted', rentalDetails: 'Rental details (optional — used by reservations)', unitType: 'Unit Type', areaM2: 'Area (m²)', dailyPrice: 'Daily Price', monthlyPrice: 'Monthly Price', pricingMode: 'Pricing', dailyOnly: 'Daily Only', monthlyOnly: 'Monthly Only', both: 'Both', fullAddress: 'Full Address', searchUnits: 'Search by code, owner, address...', allStatuses: 'All Statuses', toggleMaint: 'Maintenance on/off', deleteUnitQ: 'Delete this unit?', deleteUnitWarn: 'This unit has reservations / contracts. Delete anyway? Linked records will reference a missing unit.', buildingFloorUnitReq: 'Building, Floor and Unit No. are required', unitsCount: 'UNITS', inactive: 'Inactive', activeAvail: 'Active (available)', underMaint: 'Under Maintenance',

  // owner agreements
  ownerAgreements: 'Owner Agreements', agreements: 'AGREEMENTS', agreementNo: 'Agreement No.', newAgreement: 'New Agreement', editAgreement: 'Edit Agreement', agreementStart: 'Agreement Start', agreementEnd: 'Agreement End (optional)', noEnd: 'Open-ended', agreementSaved: 'Owner agreement saved', agreementUpdated: 'Owner agreement updated', agreementDeleted: 'Owner agreement deleted', noActiveAgreement: 'No active owner agreement for this unit', activeAgreement: 'Active', ended: 'Ended', agreementOverlap: 'Another active agreement already exists for this unit in these dates', agreementUnit: 'Unit', agreementOwner: 'Owner', commissionNote: 'Commission is taken from the rent collected for this unit', searchAgreements: 'Search by agreement no, owner, unit code...', activeOnly: 'Active only',

  // contracts
  tenantContracts: 'Tenant Contracts', contracts: 'CONTRACTS', newContract: 'New Contract', editContract: 'Edit Contract', contractNo: 'Contract No.', tenantName: 'Tenant Name', tenantPhone: 'Tenant Phone', tenantEmail: 'Tenant Email', emergencyPhone: 'Emergency Phone', longTerm: 'Long Term (monthly lease)', shortTerm: 'Short Term (booking / stay)', contractFrom: 'From', contractTo: 'To', monthlyRent: 'Monthly Rent', nightlyRate: 'Rate / Total', nights: 'Nights', deposit: 'Deposit', depositHeld: 'Deposit (held liability — not income)', paymentDay: 'Payment Day', commission: 'Commission %', clauses: 'Contract Clauses', locked: 'Locked', editable: 'Editable', requiredC: 'Required', optionalC: 'Optional', draft: 'Draft', activeC: 'Active', cancelled: 'Cancelled', activateQ: 'Activate this contract and generate the monthly rent schedule?', schedule: 'Rent Schedule', installment: 'Installment', dueDate: 'Due Date', paid: 'Paid', unpaid: 'Unpaid', overdue: 'Overdue', partial: 'Partial', noScheduleYet: 'No schedule yet — it is generated when the contract is activated', contractSaved: 'Contract saved', contractUpdated: 'Contract updated', contractDeleted: 'Contract deleted', noAgreementForUnit: 'This unit has no ACTIVE owner agreement. Create the owner agreement first.', overlapContract: 'Overlap: this unit already has a contract in the selected dates', selectUnitByCode: 'Select unit (by code)', contractDetails: 'Contract Details', printContract: 'Print Contract', parties: 'Parties', durationC: 'Duration', rentAmount: 'Rent', paymentDayC: 'Payment Day', maintenanceC: 'Maintenance', utilities: 'Utilities', renewal: 'Renewal', earlyTermination: 'Early Termination', furniture: 'Furniture', houseRules: 'House Rules', petsC: 'Pets', clauseSnapshotNote: 'Clauses are copied into this contract as a snapshot. Editing the template later does not change this contract.', activeContracts: 'Active Contracts', months: 'months', nightsW: 'nights', depositPaid: 'Deposit received', depositNone: 'No deposit recorded', tenantContractsOf: 'Contracts of this tenant',

  // payments
  payments: 'Payments', expensesT: 'Expenses', incomeT: 'Income / Revenues', cashierSummary: 'Cashier Summary', recordPayment: 'Record Payment', editPayment: 'Edit Payment', receiptNo: 'Receipt No.', groupPrint: 'Group Print', receipt: 'Receipt', rent: 'Rent', commissionI: 'Commission', depositI: 'Deposit', keyHolderFee: 'Key Holder Fee', cleaningFee: 'Cleaning Fee', other: 'Other', payoutToOwner: 'Payout to Owner', refund: 'Refund', expense: 'Expense', methodRequired: 'Payment Method is required', descriptionRequired: 'Movement / Description is required', amountRequired: 'Amount must be greater than zero', dateRequired: 'Date required', paymentSaved: 'Payment recorded', paymentUpdated: 'Payment updated', paymentDeleted: 'Payment deleted', noPayments: 'No payments recorded yet', paymentReceipt: 'PAYMENT RECEIPT', expenseVoucher: 'EXPENSE VOUCHER', ownerPayoutVoucher: 'OWNER PAYOUT VOUCHER', transferVoucher: 'TRANSFER VOUCHER', receivedFrom: 'Received From', paidTo: 'Paid To', paymentMethodLbl: 'Payment Method', receivedBy: 'Received By / Cashier', payerSignature: 'Payer Signature', authorized: 'Authorized', computerGenerated: 'This is a computer-generated document. Thank you for your business.', printedLbl: 'Printed', linkContract: 'Contract', linkReservation: 'Linked Reservation', contractRequired: 'Income must be linked to a Contract or a Reservation', needsApproval: 'Needs approval', expenseApprovalNote: 'This expense exceeds the max amount without approval. It will be flagged for approval.', paidToOwnerT: 'Paid to Owners', netProfitT: 'Net Profit', pendingRentT: 'Pending Rent', totalIncomeT: 'Total Income', totalExpensesT: 'Total Expenses', searchPayments: 'Search by client, unit, method, receipt #...', searchPaymentsT: 'Search payments by client, unit, method, receipt #...', payoutBlocked: 'Payout blocked: total payouts would exceed collected rent for this owner (no payout before collection)', statementBalance: 'Outstanding',
  transferType: 'Type', transferCat: 'Movement / Description', recordTransfer: 'Record Transfer', recordTransferOwner: 'Record Transfer to Owner', amount2: 'Amount', transferSaved: 'Transfer recorded', transferMethod: 'Payment Method',

  // cashier
  transactions: 'Transactions', grossReceived: 'Gross Received', grossPaidOut: 'Gross Paid Out', netCash: 'Net Cash', byCurrency: 'Totals by Currency', byUser: 'Totals by User', byMethod: 'Totals by Method', byUnit: 'Totals by Unit', transactionDetail: 'Transaction Detail', exportExcel: 'Export Excel', incomeOnly: 'income only', expensesShares: 'expenses + owner payouts', inMinusOut: 'in − out', noDataPeriod: 'No data in selected period.', cashierTitle: 'Cashier Summary',

  // statements
  ownerStatementT: 'Owner Statement', tenantStatementT: 'Tenant Statement', searchOwnerPlaceholder: 'Type owner name, phone or unit code...', searchTenantPlaceholder: 'Type tenant name, phone or contract no...', netBalance: 'Net Balance', totalIncomeLbl: 'Total Income', totalExpensesLbl: 'Total Expenses', commissionLbl: 'Commission', alreadyTransferred: 'Already Transferred', movements: 'Movements', receiptN: 'Receipt #', balanceRunning: 'Balance', printStatement: 'Print / PDF', noMovements: 'No movements in this period', statementOf: 'Statement of', period: 'Period', beginning: 'Beginning', owedToOwner: 'owed to owner', settled: 'settled / overpaid', payoutHistory: 'Payout History', noPayouts: 'No payouts to this owner in the selected period.', grossIncome: 'Gross Income', netOwnerShare: 'Net Owner Share', depositsHeld: 'Deposits Held', totalCharges: 'Total Charges (Rent)', totalPaidLbl: 'Total Paid', depositHeldLbl: 'Deposit Held', recordTenantPayment: 'Collect Payment', chargesS: 'Rent Charges', paymentsMade: 'Payments Made', contractLbl: 'Contract',

  // dashboard
  collectedRent: 'Collected Rent', netProfitKpi: 'Office Net Profit', cashBalance: 'Cash Balance', outstandingDue: 'Outstanding Due', revenueAccrued: 'Revenue (Accrued)', expensesKpi: 'Expenses', collectedCash: 'Collected (Cash)', consolidatedCashTrend: 'Consolidated Cash Trend', collectionsByUnit: 'Collections by Unit', unitPerformance: 'Unit Performance', topExpenseCategories: 'Top Expense Categories', receivablesAging: 'Receivables Aging', margin: 'Margin', contractsC: 'Contracts', currentB: 'Current', d1to30: '1–30 Days', d31to60: '31–60 Days', d61to90: '61–90 Days', d90plus: '90+ Days', invoiced: 'Revenue (accrued)', collected: 'Collected', expensesChart: 'Expenses', noUnitsYet: 'No units yet — add your first unit to see KPIs', totalUnits: 'Total Units', revenue: 'Revenue', collected2: 'Collected', profit: 'Profit', outstanding: 'Outstanding',

  // aging
  agingReport: 'Aging Report', pendingRentL: 'PENDING RENT', currentLbl: 'Current', overdueN: 'overdue', severelyOverdue: 'severely overdue', notDueYet: 'not yet due', totalPending: 'Total Pending', noPending: 'No pending balances', everythingSettled: '— everything is settled!', searchAging: 'Search by unit, tenant, phone...', allBuckets: 'All Buckets', currentNotDue: 'Current (not due)', dueMonth: 'Due Month', dueDateL: 'Due Date', daysOverdue: 'Days Overdue', lastPaymentL: 'Last Payment', amountPending: 'Amount Pending', bucket: 'Bucket', noPendingBucket: 'No pending rent in this bucket',

  // reports
  reportsT: 'Reports', businessAnalytics: 'BUSINESS ANALYTICS', pl: 'P&L', incomeReport: 'Income', expensesReport: 'Expenses', clientsReport: 'Clients', lineItem: 'Line Item', grossRevenue: 'Gross Revenue', operatingExpenses: '− Operating Expenses', ownerPayoutsLbl: '− Owner Share Payouts', netProfitLine: 'Net Profit', incomeReportTotal: 'Income Report', expensesByCategory: 'Expenses by Category', expensesDetail: 'Expenses Detail', pctTotal: '% of Total', clientReportLbl: 'Client Report', totalBookedLbl: 'Total Booked', downloadExcel: 'Download Excel', noIncome: 'No income in selected period.', noExpensesR: 'No expenses in selected period.', noClientsR: 'No clients.', totalBookedC: 'Total Booked',

  // clients
  clientDirectory: 'Clients', clientsCount: 'CLIENTS', addClient: 'Add Client', clientID: 'Client ID', fullName: 'Full Name', idPassport: 'ID / Passport', resCountLbl: 'Reservations', paidAmountLbl: 'Paid Amount', receiptNos: 'Receipt No.', noClients: 'No clients yet. Add your first one.', clientHistory: 'Client History', totalSpentC: 'Total Paid', totalBookedC2: 'Total Booked', quickNewClient: 'Quick New Client', saveSelect: 'Save & Select', clientAdded: 'Client added', clientUpdated: 'Client updated', clientDeleted: 'Client deleted', searchClients: 'Search by client ID, name, phone, email...', clientNameReq: 'Name is required', searchClient: 'Search Client', searchClientPh: 'Type name, client ID (CL-00001), phone or passport...', noClientsMatch: 'No clients found. Use "+ New Client" to add one.', newClientBtn: '+ New Client', clearLink: 'Clear Link (standalone payment)', searchReservation: 'Search Reservation', searchReservationPh: 'Type tenant / client name or unit code...', noResFound: 'No reservations found.', noResMatch: 'No reservations match',

  // reservations
  reservationGrid: 'Reservation Grid', timelineMap: 'TIMELINE MAP', newReservation: 'New Reservation', editReservation: 'Edit Reservation', checkIn: 'Check-in', checkOut: 'Check-out', rateMode: 'Rate Mode', daily: 'Daily', monthly: 'Monthly', rateLbl: 'Rate', durationT: 'Duration', totalLbl: 'Total', confirmed: 'Confirmed', tentative: 'Tentative', cancelledLbl: 'Cancelled', completed: 'Completed', bookingSource: 'Booking Source', externalBookingId: 'External Booking ID', resCreated: 'Reservation created', resUpdatedL: 'Reservation updated', resDeletedL: 'Reservation deleted', resDetails: 'Reservation Details', paymentHistory: 'Payment History', conflict: 'Conflict', conflictBooked: 'already booked', reservationTotal: 'Reservation Total', balanceL: 'Balance', noArrivals: 'No arrivals scheduled for today', noDepartures: 'No departures scheduled for today', upcomingNext7: 'Upcoming (Next 7 Days)', noUpcoming: 'No upcoming reservations', unitNeeded: 'Add a unit first', clientNeeded: 'Add a client first', checkOutAfter: 'Check-out must be after check-in', datesRequired: 'Dates are required', resTotalQ: 'Total', nightW: 'night', nightsL: 'nights', monthW: 'month', deleteResQ: 'Delete this reservation? Associated payments will be unlinked but not deleted.', addFirstUnit: "You don't have any units yet.", addYourFirstUnit: '+ Add your first unit',

  // settings
  settings: 'Settings', configuration: 'CONFIGURATION', companyInfo: 'Company Info', currencyRates: 'Currency & Rates', usersPermissions: 'Users & Permissions', banksT: 'Banks', paymentMethodsT: 'Payment Methods', integrationsT: 'Integrations', backupRestore: 'Backup & Restore', expenseCatsT: 'Expense Categories', contractClausesT: 'Contract Clauses',
  companyName: 'Company Name', taglineS: 'Tagline', phoneS: 'Phone', emailS: 'Email', addressS: 'Address', logoT: 'Company Logo', saveCompanyInfo: 'Save Company Info', companySaved: 'Company info saved', logoUploaded: 'Logo uploaded', logoRemoved: 'Logo removed', logoTooBig: 'File too large (max 500KB)', noLogo: 'No logo', logoHint: 'Upload a logo (PNG, JPG, SVG) — max 500KB. It appears on statements and receipts.',
  defaultCommissionS: 'Default Commission Short / Long %', defaultCommissionHint: 'Used when creating owner agreements and contracts', maxExpenseSetting: 'Max Expense Without Approval', maxExpenseHint: 'Expenses above this amount are flagged for approval', commissionShortL: 'Commission Short %', commissionLongL: 'Commission Long %',
  currencyPrimary: 'Primary Currency', exchangeRate: 'Exchange Rate (to USD)', availableCurrencies: 'Available Currencies', addCurrency: '+ Add Currency', currencySaved: 'Currency settings saved', bankNames: 'Bank Names', bankHint: 'Banks shown when recording payments via bank transfer.', addBank: '+ Add Bank', banksSaved: 'Banks saved', pmHint: 'Payment methods available when recording transactions.', addMethod: '+ Add Method', methodsSaved: 'Payment methods saved',
  usersLimit: 'System Users', newUser: 'New User', editUserL: 'Edit User', usernameL: 'Username', passwordL: 'Password', passwordKeep: '(leave blank to keep existing)', passwordReq: 'At least 6 chars', roleL: 'Role', roleUser: 'User', roleOos: 'OOS Admin (Full Access)', permissionsL: 'Permissions', grantAll: 'Grant All', userSavedL: 'User updated', userCreatedL: 'created successfully', userNameTakenL: 'Username already taken', maxUsers: 'Max 10 users reached', reauthTitle: 'Confirm Admin Password', reauthHint: 'Creating a new user signs you out briefly — re-enter YOUR admin password to continue.', yourAdminPw: 'Your Admin Password', confirmCreate: 'Confirm & Create', onlyOosManage: 'Only OOS Admin can manage users.', permDashboard: 'Dashboard', permGrid: 'Reservation Grid', permUnits: 'Units', permAgreements: 'Owner Agreements', permContracts: 'Tenant Contracts', permClients: 'Clients', permPayments: 'Payments', permReports: 'Reports', permOwnerStatement: 'Owner Statement', permTenantStatement: 'Tenant Statement', permAging: 'Aging Report', permSettings: 'Settings', selectTabsHint: 'Select which tabs this user will see in the sidebar. OOS Admin has full access by default.', cannotDeleteSelf: 'Cannot delete yourself', deleteUserQ: 'Delete this user? They will no longer be able to log in.', userDeletedL: 'User profile deleted. They can no longer log in.',
  nameEn: 'Name (EN)', nameAr: 'Name (AR)', kind: 'Kind', perStay: 'Per Stay', perMonth: 'Monthly', perIncident: 'Per Incident', defaultPayer: 'Default Payer', payerOwner: 'Owner', payerTenant: 'Tenant', payerOffice: 'Office', defaultAmountL: 'Default Amount', needsReceipt: 'Needs Receipt', needsApprovalAbove: 'Needs Approval Above', loadDefaults: 'Load Defaults', catSavedL: 'Expense category saved', catUpdatedL: 'Expense category updated', catDeletedL: 'Expense category deactivated', catDeleteQ: 'Deactivate this expense category? It will no longer appear in new expenses.', noExpenseCats: 'No expense categories yet. Click "Load Defaults" to insert the standard list.',
  clauseTitle: 'Clause Title', clauseText: 'Clause Text', lockEditable: 'Locked / Editable', reqOptional: 'Required / Optional', addClause: '+ Add Clause', clauseSavedL: 'Clause saved', clauseUpdatedL: 'Clause updated', clauseDeleteQ: 'Delete this clause? Existing contracts keep their own snapshot.', clauseDeletedL: 'Clause deleted', clauseLockedHint: 'Locked clauses are auto-filled from the contract data (Parties, Unit, Duration, Rent, Deposit, Payment Day).', clauseRequiredHint: 'Required clauses are always included in new contracts.', clauseOrder: 'Order', noClauses: 'No clauses yet. Click "Load Defaults" to insert the standard template.',
  webhookTitle: 'Make.com Channel Manager Integration', webhookCfg: 'Webhook Configured', webhookNotCfg: 'Not Configured', webhookUrlL: 'Make.com Webhook URL', saveWebhook: 'Save Webhook URL', testConn: 'Test Connection', removeWebhook: 'Remove', webhookSaved: 'Webhook URL saved', webhookCleared: 'Webhook URL removed', webhookRemoveQ: 'Remove the webhook URL? Outbound sync will stop.', webhookTestOk: 'Make.com webhook responded successfully!', sendingTest: 'Sending test payload to Make.com...', integrationLocalDisabled: 'Webhook sync is unavailable in local mode.',
  exportBackupT: 'Export Backup (JSON)', importBackupT: 'Import Backup', loadSampleT: 'Load Sample Data', dangerZone: 'Danger Zone', dangerHint: 'Permanently delete all transactions (reservations + payments). Units and clients are kept.', deleteAllTx: 'Delete All Transactions', deleteAllTxQ: 'DELETE ALL reservations and payments? This cannot be undone.', sureQ: 'Are you SURE? Click OK again to confirm.', backupExported: 'Backup exported', invalidBackup: 'Invalid backup file', importedN: 'Imported records', seedConfirm: 'This will ADD sample data to your existing records in the cloud. Continue?', sampleLoaded: 'Sample data loaded',

  // misc
  occupiedToday: 'Occupied Today', availableNow: 'Available Now', ofInventory: '% of inventory', readyToBook: 'ready to book', outstandingBalance: 'outstanding balance', paidToDate: 'paid to date', checkinsToday: 'Check-ins Today', checkoutsToday: 'Check-outs Today', arrivals: 'scheduled arrivals', departures: 'scheduled departures', occupancyMonth: 'Occupancy (Month)', activeClients: 'Active Clients', inDirectory: 'in directory', unitDays: 'unit-days', keyIndicators: 'Key Indicators', totalUnitsL: 'Total Units', totalReservations: 'Total Reservations', unitsInMaintenance: 'Units in Maintenance', arriving: 'ARRIVING', clear: 'CLEAR', arrivingN: 'ARRIVING', noClientsYet: 'No clients found.', methodCol: 'Method', bankCol: 'Bank', countCol: 'Count',
  deletePaymentQ: 'Delete this payment? This cannot be undone.', deleteTxQ: 'Delete?', transferMovement: 'Movement / Description', ownerCol: 'Owner', tenantCol: 'Tenant', paidIn: 'paid in', manualSrc: 'Manual', depositsNote: 'Deposit is NOT income — it is held liability and excluded from owner income.',

  // additions for the modular app
  thisMonth: 'This month', last3Months: 'Last 3 months', thisYear: 'This year', allTime: 'All time', loading: 'Loading…', range: 'Period', saveAndPrint: 'Save & Print',
  // phase 2 — dashboard / reports / clients / timeline
  totalPaid: 'Total Paid', editClient: 'Edit Client', deleteClientWarn: 'This client has linked reservations, contracts or payments. Deleting it leaves those records without a client. Continue?', deleteClientQ: 'Delete this client?',
  cashBalanceNote: 'Custody cash incl. owner money and deposits (memo only — not office profit)', netProfitCalc: 'Commissions + office fees − office expenses', cashBasis: 'Cash basis — INC/EXP/TRF receipts', depositNote: 'Deposits excluded — held liability, not income', memo: 'Memo', incomeByCategory: 'Income by category', asOf: 'As of',
  timelineHint: 'Click a block to open it · click an empty day to reserve',

  // improvement pack — timeline views / balance sheet / payments / make.com
  viewMode: 'View', yearlyView: 'Yearly (12 months)', monthlyView: 'Monthly', weeklyView: 'Weekly', dailyView: 'Daily', yearLbl: 'Year', monthLbl: 'Month',
  recordExpense: 'Record Expense', recordIncome: 'Record Income',
  balanceSheet: 'Balance Sheet', assets: 'Assets', liabilitiesEquity: 'Liabilities & Equity', cashOnHandB: 'Cash on Hand (Vault & Banks)', receivablesB: 'Receivables from Tenants', ownerPayables: 'Owner Payables (Not Transferred)', officeEquity: 'Office Retained Earnings', totalAssets: 'Total Assets', totalLiabEq: 'Total Liabilities & Equity', bsBalanced: 'Balanced', byOwner: 'by Owner',
  autoSendOn: 'Auto-send: ON', autoSendOff: 'Auto-send: OFF', enableAutoSend: 'Enable Auto-send', disableAutoSend: 'Disable Auto-send', webhookAutoSendHint: 'Once a URL is saved, an outbound webhook fires automatically on reservation created / updated / deleted (cancel = updated with status cancelled).',
  manualResSync: 'Refresh reservations from Make.com', reservationsSynced: 'Reservations refreshed', resFieldRef: 'oosrental_reservations field reference', resFieldRefHint: 'Required fields Make.com writes into the oosrental_reservations collection and that the outbound webhook sends.', inboundHint: 'Inbound: Make.com writes bookings straight into Firestore — use the refresh button to pull the latest ones.', sparkReadHint: 'On-demand single read (getDocs) — no extra onSnapshot, Spark-plan safe.', localCount: 'Locally loaded reservations',

  // early termination (long term contracts) + expense payer in Record Expense
  endContractEarly: 'End Contract Early', actualEndDate: 'Actual End Date', terminationReason: 'Termination Reason', earlyTermHint: 'The contract ends at the actual end date: the timeline map is trimmed to this date (later days removed) and the unit status is re-evaluated back to Available if nothing else occupies it.', earlyTermConfirm: 'Confirm early termination of this contract?', earlyTermDone: 'Contract ended early', earlyTermDateInvalid: 'End date must be inside the contract period', reasonRequired: 'Termination reason is required', endedEarlyL: 'Ended Early', unitReAvailable: 'Unit is available for rent again', payerL: 'Payer / Default Payer',

  // DR/CR statements + advance rent
  drL: 'DR', crL: 'CR', postingDate: 'Posting Date', paymentDayBlankHint: 'Blank = due on the contract start day each month', paymentDayStartL: 'start day of each month', invoicePostedNote: 'The first invoice posts on the activation date; later installments post on their due date.', advanceRent: 'Advance Rent', rentLbl: 'Rent', tenantLegend: 'DR = Debit (charge to tenant) · CR = Credit (payment / credit from tenant) · Balance = DR − CR (receivable)', ownerLegend: 'CR = Credit to owner (rent collected net of office commission and owner-borne deductions) · DR = Debit to owner (payouts, advances, deductions) · Balance = CR − DR (payable to owner)', officeLegend: 'DR = Cash received (in) · CR = Cash paid out · Balance = cash on hand (DR)', receivableL: 'Receivable (DR)', payableL: 'Payable (CR)', depositRefundL: 'Deposit Refund', depositAppliedL: 'Deposit Applied', depositTransferL: 'Deposit Transferred to Owner',

  // expense styling & payer routing
  tenantPayerContractRequired: 'Expenses charged to the tenant must be linked to a contract', payerRoutingOwner: 'Recorded on the OWNER account/statement only — never shown on the tenant statement.', payerRoutingTenant: 'Recorded on the TENANT account/statement.', payerRoutingOffice: 'Recorded on the OFFICE account — the tenant is never billed unless explicitly charged to tenant.', amountPreview: 'Amount preview',

  // aging — future separation
  futureB: 'Future (Unbilled)', totalDueL: 'Total Due', totalFutureL: 'Future (not yet due)',

  // reports — office account scope
  officeReceivableL: 'Office Receivable (Commission Due)', officeReceivableNote: 'Commission share of unpaid rent — the rest belongs to owners', grossArrearsL: 'Tenant rent arrears (gross)', grossArrearsNote: 'belongs to owners, not an office asset', 
  officeAccountL: 'Office Account', officeScopeNote: 'This tab shows Office Account activity only: office commissions, office fees and transactions where the Office account is involved. Owner and tenant balances have their dedicated statements.', officeRevenueL: 'Office Revenue (Commissions & Fees)', officeExpensesL: 'Office Expenses (Payer: Office)', officeNetProfitL: 'Office Net Profit', commissionOnRentL: 'Commission on Collected Rent', commissionReceiptsL: 'Commission Receipts', feeIncomeL: 'Fees & Other Office Income', passThroughRentL: 'Rent Collected (pass-through to owners)', commissionEarnedL: 'Commission Earned', excludedPayersNote: 'Owner-borne and tenant-borne expenses are excluded here — see the Owner / Tenant statements.', depositsTabL: 'Deposits',

  // deposit report
  depositReportL: 'Security Deposit Report', custodyL: 'Custody', statusHeldL: 'Held', statusRefundedL: 'Refunded', statusTransferredL: 'Transferred to Owner', statusAppliedL: 'Applied', statusPartialL: 'Partially Settled', recordDepositL: 'Record Deposit', recordRefundL: 'Record Refund', transferToOwnerL: 'Transfer to Owner', applyToDamagesL: 'Apply to Damages / Arrears', viewStatementL: 'View Statement', availableDepositL: 'Available deposit balance', refundAmountExceeds: 'Amount exceeds the remaining deposit balance', depositLiabilityNote: 'Deposits are a held liability — never revenue. DR settles the liability (refund / transfer / application); CR is the deposit collected.', damagesAppliedNote: 'Applied as a non-cash adjustment (method: Adjustment — No Cash).', depositTransferNote: 'Custody moves from Office to Owner: the office liability is settled (DR) and the owner now holds the deposit.', noDeposits: 'No deposits recorded yet.', lastMovementL: 'Last Movement',

  // settings — contract clauses (Egyptian lease)
  clauseModeL: 'Contract Mode', bilingualModeL: 'Bilingual (Arabic + English)', englishModeL: 'English', loadEgBilingual: 'Load Egyptian Lease (Bilingual)', loadEgEnglish: 'Load Egyptian Lease (English)', templateSetL: 'Template Set', setStandardL: 'Standard', setEgBilingualL: 'Egyptian — Bilingual', setEgEnglishL: 'Egyptian — English', allSetsL: 'All Sets', tenantNationalityL: 'Tenant Nationality', nationalityEgyptian: 'Egyptian', nationalityForeign: 'Non-Egyptian / Foreign', modeAutoNote: 'Auto-selected from tenant nationality: Egyptian → Bilingual (Arabic + English), Non-Egyptian → English.', clauseSetLoaded: 'Template set loaded', clauseSetCol: 'Set', nonCashExcluded: 'non-cash adjustments excluded',

  // reservations report
  reservationsReport: 'Reservations', checkedInL: 'Checked-in', reservationsReportL: 'Reservations & Occupancy Report', occupant: 'Occupant / Guest', checkInOut: 'Check-in → Check-out', nightsDays: 'Nights', typeSource: 'Type / Source', amountPaidBal: 'Amount / Paid / Balance', filterUnitL: 'Unit', filterStatusL: 'Status', filterPayStatusL: 'Payment status', payAllL: 'All statuses', resTypeReservation: 'Reservation', resTypeContract: 'Long-term contract', resTypeOwner: 'Owner stay', payStatusPaid: 'Paid', payStatusUnpaid: 'Unpaid', payStatusPartial: 'Partial Pay', bookedTotalL: 'Booked total', collectedL: 'Collected', remainingBalL: 'Remaining balance', overlappingL: 'Overlapping the period', withinRangeL: 'Within the period', exportCsvL: 'Export CSV', noReservationsR: 'No reservations in the selected period.', reservationsReportNote: 'Booked stay amounts vs. recorded payments (deposits excluded).',

  // owner portal
  ownerPortal: 'Owner Portal', portalLink: 'Owner Portal Link', portalEnabled: 'Portal enabled', portalDisabled: 'Portal disabled', portalEnable: 'Enable portal', portalDisable: 'Disable portal', copyLink: 'Copy Link', linkCopied: 'Portal link copied', regenerateToken: 'Regenerate / Revoke Token', tokenRegenerated: 'Portal token regenerated — old link revoked', portalMaskNames: 'Mask guest names', portalMaskNamesHint: 'Hide tenant/guest names in the owner portal (show "Guest" instead).', portalNoToken: 'No portal link yet — enable the portal to create one.', portalReadonly: 'Read-only view', portalOwnerStmt: 'Owner Statement', portalOccupancy: 'Occupancy Schedule', portalNotAvailable: 'This owner portal link is invalid or has been disabled.', portalInvalid: 'Portal unavailable', portalBalanceAsOf: 'Balance as of', portalGuestMasked: 'Guest', portalStay: 'Stay', portalNoUnits: 'No units are linked to this owner agreement yet.', portalGeneratedNote: 'Read-only owner portal — data shown as stored in the office system.', portalUnitCode: 'Unit code', portalHintL: 'The link is read-only and shows the owner units, occupancy schedule and Owner Statement (DR/CR).',

  // key holder fee
  keyHolderFeeLbl: 'Key Holder Fee', keyHolderFeeHint: 'Fixed amount collected by the office for key-holder agreements (office income — not credited to the owner).', keyHolderFeeNote: 'Charged per agreement / unit; recorded as Office income.', keyHolderFeeCharged: 'Key Holder Fee',

  // payment status badges
  paidL: 'Paid', unpaidL: 'Unpaid', partialPayL: 'Partial Pay', paidFull: 'Paid in full', partiallyPaid: 'Partially paid',

  // contract clause printing
  showClauses: 'Show contract clauses', hideClauses: 'Hide contract clauses', clausesOn: 'Clauses: ON', clausesOff: 'Clauses: OFF', noClausesContract: 'No clauses on this contract.', clauseLockedTag: 'Auto-filled',

  // agreement multi-unit
  agreementUnits: 'Units', selectUnitsL: 'Select units', unitAlreadyAgreed: 'This unit already has an active agreement:', unitsSelectedL: 'units selected', assignMultiUnitsHint: 'Select one or more units for this owner. Units with an active agreement are blocked.',
  // added: previously missing keys
  clients: 'Clients', searchContract: 'Search contract', templateSet: 'Template Set',
  saveAddAnother: 'Save & add another unit', pickExistingOwner: 'Pick an existing owner (or type a new one below)',
  ownersT: 'Owners', ownersHint: 'One permanent record per owner. Units and agreements link to it, so the owner statement always finds every unit.', linkOwnersBtn: 'Link existing data to owners', migrateOwnersQ: 'Create owner records from the existing units and agreements and link them? Nothing is deleted.', ownersCreated: 'Owners created', linkedL: 'Linked', notLinkedL: 'Not linked yet', ownerEditHint: 'Name and phone are updated on all the owner’s units and agreements; the old name is kept so earlier payments stay attached.',
  searchUnitToAdd: 'Search a unit to add…', onlyUnitsWithoutAgreementHint: 'search shows only units without an active agreement; add as many as you need',
  saved: 'Saved',
  voidPaymentQ: 'Void this payment? It stays on file but no longer counts anywhere.', voidReasonPrompt: 'Reason for voiding (required):', voidReasonRequired: 'A reason is required to void a payment', paymentVoided: 'Payment voided', voidedL: 'Voided', voidL: 'Void', showVoided: 'Show voided',
  contractHasPayments: 'This contract has recorded payments. Void them first (Payments → Void) — a contract with money on it is never deleted.', unitHasHistory: 'This unit has agreements, contracts or reservations. Set it to Inactive instead of deleting it.', clientHasHistory: 'This client has contracts, reservations or payments and cannot be deleted.',
  restoreQ: 'Restore this backup? Records are written back with their original ids (existing records with the same id are overwritten; nothing else is deleted).',
  auditT: 'Audit Log', auditHint: 'Every void and deletion is recorded here (who, when, why). Entries cannot be edited.', reasonL: 'Reason', byL: 'By',
  printAgreement: 'Print Agreement', keyHolderCol: 'Key Holder', commissionShortLongCol: 'Commission Short / Long %',
  whtApplyL: 'Withholding tax deducted',
  whtRateL: 'Rate %',
  whtAmountL: 'Tax withheld',
  whtNetL: 'Net received',
  whtHint: 'Amount stays gross (settles the invoice); tax is calculated from the rate and can be overridden.',
  auditAllModules: 'All modules',
  auditAllActions: 'All actions',
  auditModuleL: 'Module',
  auditActionL: 'Action',
  auditDetailsL: 'Details',
  auditBeforeL: 'Before',
  auditAfterL: 'After',
  auditSnapshotL: 'Record',
  ownersReportHint: 'Read-only directory of owners, their units and active agreements.',
  ownersActiveAgr: 'Active agreements',
  arPartial: 'Partially Paid',
  arOverdue: 'Overdue',
  arUnpaid: 'Unpaid',
  arTotalL: 'Total Outstanding',
  arItemsL: 'Open Items',
  arOverdueL: 'Overdue',
  arOfficeShareL: 'Office Share',
  arOfficeShareNote: 'Commission and fees due to the office',
  arFilteredL: 'Filtered Total',
  arAllTypes: 'All charge types',
  arAllUnits: 'All units',
  arNone: 'No outstanding receivables',
  arPartyL: 'Tenant / Client',
  arRefL: 'Reference',
  arDaysOverdueL: 'Days Overdue',
  arTotalCol: 'Total Due',
  arPaidCol: 'Paid',
  arRemainingCol: 'Remaining',
  arReportT: 'Accounts Receivable',
  whtReportT: 'Withholding Tax Report',
  ownersReportT: 'Owners Report',
  hubFinancial: 'Financial Reports',
  hubPlDesc: 'Office profit and loss summary',
  hubIncomeDesc: 'Office revenue by source',
  hubExpensesDesc: 'Office expenses by category',
  hubBalanceDesc: 'Assets, liabilities and equity',
  hubArDesc: 'Unpaid, partial and overdue charges',
  hubAgingDesc: 'Receivables by age bucket',
  hubOpen: 'OPEN',
  hubTaxes: 'Tax Reports',
  hubWhtDesc: 'Tax withheld by clients per receipt',
  hubOperations: 'Operations',
  hubOwnersDesc: 'Owners, units and agreements',
  hubOwners: 'OWNERS',
  hubClientsDesc: 'Client balances and activity',
  hubClients: 'CLIENTS',
  hubReservationsDesc: 'Bookings and revenue by stay',
  hubBookings: 'BOOKINGS',
  hubDepositsDesc: 'Security deposits held',
  hubSystem: 'System',
  hubAuditDesc: 'Every user action with before / after',
  hubLogs: 'LOGS',
  backToHub: 'Back to Reports Hub',
  reportNoAccess: 'You do not have access to this report',
  whtCreditL: 'Withholding Tax Credit',
  whtGrossL: 'Gross',
  whtTotalL: 'Total Tax Withheld',
  whtCreditNote: 'Tax withheld by clients is a credit against office tax.',
  receipts: 'Receipts',
  whtNone: 'No withholding tax in this period',
  whtT: 'Withholding Tax',
  whtInvalid: 'Invalid withholding tax amount',
  whtSettingsHint: 'Enable to show the withholding tax option on receipts.',
  whtEnableL: 'Enable withholding tax',
  whtDefaultRateL: 'Default rate %',
  whtQuickL: 'Quick rates',
  reportPermsL: 'Report Permissions',
  reportPermsHint: 'Choose which reports this user can open.',
  portalShowOccupancy: 'Show Occupancy Schedule on the portal',
  portalShowOccupancyHint: 'Untick to hide the occupancy schedule — the owner then sees the statement only.',
  arabicModeL: 'Arabic',
  setEgArabicL: 'Egyptian lease — Arabic',
  loadEgArabic: 'Load Egyptian lease (Arabic)',
  pickClientL: 'Select client from directory…',
  newClientInlineL: '+ New client',
  clientLinkedL: 'Linked to client directory',
};

// deposit report
