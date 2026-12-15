/** AR dictionary — ported verbatim from rental.html I18N (default language) */
export const AR: Record<string, string> = {
  tagline: 'مكتب إدارة الأملاك', username: 'اسم المستخدم', password: 'كلمة المرور', signIn: 'تسجيل الدخول', logout: 'خروج',
  defaultAdmin: 'المدير الافتراضي', connecting: 'جارٍ الاتصال بالسحابة...', cloudReady: 'متصل بالسحابة — يرجى تسجيل الدخول', signedIn: 'تم تسجيل الدخول — جارٍ التحميل...', readySignIn: 'جاهز لتسجيل الدخول', cloudConnected: 'متصل بالسحابة', localMode: 'الوضع المحلي — تُحفظ البيانات في هذا المتصفح', wrongCredentials: 'اسم المستخدم أو كلمة المرور غير صحيحة', enterUserPass: 'أدخل اسم المستخدم وكلمة المرور', loginError: 'خطأ في الدخول: ', profileNotFound: 'ملف المستخدم غير موجود. تواصل مع المدير.', adminExistsMismatch: 'المدير موجود لكن كلمة المرور غير صحيحة.', accessDenied: 'لا تملك صلاحية الوصول',

  nav_dashboard: 'لوحة التحكم', nav_grid: 'شبكة الحجوزات', nav_units: 'الوحدات', nav_owner_agreements: 'اتفاقيات الملاك', nav_contracts: 'عقود المستأجرين', nav_clients: 'العملاء', nav_payments: 'المدفوعات', nav_owner_statement: 'كشف المالك', nav_tenant_statement: 'كشف المستأجر', nav_aging: 'تقرير الأعمار', nav_reports: 'التقارير', nav_settings: 'الإعدادات',

  // common
  save: 'حفظ', saveUpdate: 'تحديث', cancel: 'إلغاء', del: 'حذف', edit: 'تعديل', print: 'طباعة', close: 'إغلاق', add: 'إضافة', search: 'بحث', actions: 'إجراءات', date: 'التاريخ', from: 'من', to: 'إلى', reset: 'تصفير', today: 'اليوم', total: 'الإجمالي', amount: 'المبلغ', notes: 'ملاحظات', status: 'الحالة', type: 'النوع', method: 'طريقة الدفع', unit: 'الوحدة', client: 'العميل', owner: 'المالك', tenant: 'المستأجر', all: 'الكل', allTypes: 'كل الأنواع', currency: 'العملة', user: 'المستخدم', yes: 'نعم', no: 'لا', none: '—', noData: 'لا توجد بيانات', searchDots: 'بحث...', prev: '← السابق', next: 'التالي →', serial: 'م', balance: 'الرصيد', description: 'الوصف', movement: 'الحركة / الوصف', category: 'التصنيف', active: 'نشط', code: 'الكود', name: 'الاسم', phone: 'الهاتف', email: 'البريد الإلكتروني', address: 'العنوان', startDate: 'تاريخ البداية', endDate: 'تاريخ النهاية', printAll: 'طباعة الكل', generated: 'تم الإصدار', signature: 'التوقيع', createdBy: 'بواسطة', seeDetails: 'عرض', duration: 'المدة',

  // units
  units: 'الوحدات', addUnit: 'إضافة وحدة', editUnit: 'تعديل الوحدة', governorate: 'المحافظة', area: 'المنطقة', location: 'الموقع / الكومباوند', building: 'المبنى', floor: 'الطابق', unitNo: 'رقم الوحدة', unitCode: 'كود الوحدة (تلقائي)', ownerName: 'اسم المالك', ownerPhone: 'هاتف المالك', ownerEmail: 'بريد المالك', emergencyPhone2: 'هاتف الطوارئ 2', managementType: 'نوع الإدارة', fullManagement: 'إدارة كاملة', keyHolder: 'حافظ مفاتيح', marketingOnly: 'تسويق فقط', commissionShort: 'عمولة قصيرة الأجل %', commissionLong: 'عمولة طويلة الأجل %', amenities: 'المميزات / التجهيزات', statusAuto: 'الحالة (تلقائية)', available: 'متاحة', longTermRented: 'مؤجرة طويل الأجل', shortTermRented: 'مؤجرة قصير الأجل', maintenance: 'صيانة', ownerStay: 'إقامة المالك', codeExists: 'الكود موجود بالفعل', unitSaved: 'تم حفظ الوحدة', unitUpdated: 'تم تحديث الوحدة', unitDeleted: 'تم حذف الوحدة', rentalDetails: 'بيانات الإيجار (اختياري — للحجوزات)', unitType: 'نوع الوحدة', areaM2: 'المساحة (م²)', dailyPrice: 'السعر اليومي', monthlyPrice: 'السعر الشهري', pricingMode: 'التسعير', dailyOnly: 'يومي فقط', monthlyOnly: 'شهري فقط', both: 'كلاهما', fullAddress: 'العنوان الكامل', searchUnits: 'بحث بالكود أو المالك أو العنوان...', allStatuses: 'كل الحالات', toggleMaint: 'تشغيل/إيقاف الصيانة', deleteUnitQ: 'حذف هذه الوحدة؟', deleteUnitWarn: 'هذه الوحدة مرتبطة بحجوزات أو عقود. حذفها على أي حال؟ ستشير السجلات إلى وحدة محذوفة.', buildingFloorUnitReq: 'المبنى والطابق ورقم الوحدة مطلوبة', unitsCount: 'وحدة', inactive: 'غير مفعلة', activeAvail: 'فعالة (متاحة)', underMaint: 'تحت الصيانة',

  // owner agreements
  ownerAgreements: 'اتفاقيات الملاك', agreements: 'الاتفاقيات', agreementNo: 'رقم الاتفاقية', newAgreement: 'اتفاقية جديدة', editAgreement: 'تعديل الاتفاقية', agreementStart: 'بداية الاتفاقية', agreementEnd: 'نهاية الاتفاقية (اختياري)', noEnd: 'مفتوحة', agreementSaved: 'تم حفظ اتفاقية المالك', agreementUpdated: 'تم تحديث اتفاقية المالك', agreementDeleted: 'تم حذف اتفاقية المالك', noActiveAgreement: 'لا توجد اتفاقية مالك نشطة لهذه الوحدة', activeAgreement: 'نشطة', ended: 'منتهية', agreementOverlap: 'توجد اتفاقية نشطة أخرى لنفس الوحدة في هذه التواريخ', agreementUnit: 'الوحدة', agreementOwner: 'المالك', commissionNote: 'تُحتسب العمولة من الإيجار المحصّل لهذه الوحدة', searchAgreements: 'بحث برقم الاتفاقية أو المالك أو كود الوحدة...', activeOnly: 'النشطة فقط',

  // contracts
  tenantContracts: 'عقود المستأجرين', contracts: 'العقود', newContract: 'عقد جديد', editContract: 'تعديل العقد', contractNo: 'رقم العقد', tenantName: 'اسم المستأجر', tenantPhone: 'هاتف المستأجر', tenantEmail: 'بريد المستأجر', emergencyPhone: 'هاتف الطوارئ', longTerm: 'طويل الأجل (إيجار شهري)', shortTerm: 'قصير الأجل (حجز / إقامة)', contractFrom: 'من', contractTo: 'إلى', monthlyRent: 'الإيجار الشهري', nightlyRate: 'السعر / الإجمالي', nights: 'الليالي', deposit: 'التأمين', depositHeld: 'التأمين (التزام محتفظ به — ليس دخلًا)', paymentDay: 'يوم السداد', commission: 'العمولة %', clauses: 'بنود العقد', locked: 'ثابت', editable: 'قابل للتعديل', requiredC: 'إلزامي', optionalC: 'اختياري', draft: 'مسودة', activeC: 'نشط', cancelled: 'ملغي', activateQ: 'تنشيط هذا العقد وإنشاء جدول الأقساط الشهرية؟', schedule: 'جدول الأقساط', installment: 'القسط', dueDate: 'تاريخ الاستحقاق', paid: 'مدفوع', unpaid: 'غير مدفوع', overdue: 'متأخر', partial: 'جزئي', noScheduleYet: 'لا يوجد جدول بعد — يتم إنشاؤه عند تنشيط العقد', contractSaved: 'تم حفظ العقد', contractUpdated: 'تم تحديث العقد', contractDeleted: 'تم حذف العقد', noAgreementForUnit: 'هذه الوحدة بلا اتفاقية مالك نشطة. أنشئ اتفاقية المالك أولاً.', overlapContract: 'تعارض: توجد لعقود أخرى لنفس الوحدة في هذه التواريخ', selectUnitByCode: 'اختر الوحدة (بالكود)', contractDetails: 'تفاصيل العقد', printContract: 'طباعة العقد', parties: 'الأطراف', durationC: 'المدة', rentAmount: 'الإيجار', paymentDayC: 'يوم السداد', maintenanceC: 'الصيانة', utilities: 'المرافق', renewal: 'التجديد', earlyTermination: 'الفسخ المبكر', furniture: 'الأثاث', houseRules: 'قواعد المنزل', petsC: 'الحيوانات الأليفة', clauseSnapshotNote: 'تُنسخ البنود إلى هذا العقد كنسخة مستقلة. تعديل القالب لاحقًا لا يغيّر هذا العقد.', activeContracts: 'العقود النشطة', months: 'أشهر', nightsW: 'ليالٍ', depositPaid: 'تم استلام التأمين', depositNone: 'لم يُسجَّل تأمين', tenantContractsOf: 'عقود هذا المستأجر',

  // payments
  payments: 'المدفوعات', expensesT: 'المصروفات', incomeT: 'الإيرادات', cashierSummary: 'ملخص الخزنة', recordPayment: 'تسجيل دفعة', editPayment: 'تعديل الدفعة', receiptNo: 'رقم السند', groupPrint: 'طباعة مجموعة', receipt: 'سند', rent: 'إيجار', commissionI: 'عمولة', depositI: 'تأمين', keyHolderFee: 'رسم حفظ مفاتيح', cleaningFee: 'رسم تنظيف', other: 'أخرى', payoutToOwner: 'دفعة للمالك', refund: 'استرداد', expense: 'مصروف', methodRequired: 'طريقة الدفع مطلوبة', descriptionRequired: 'الحركة / الوصف مطلوب', amountRequired: 'المبلغ يجب أن يكون أكبر من صفر', dateRequired: 'التاريخ مطلوب', paymentSaved: 'تم تسجيل الدفعة', paymentUpdated: 'تم تحديث الدفعة', paymentDeleted: 'تم حذف الدفعة', noPayments: 'لا توجد مدفوعات مسجلة', paymentReceipt: 'سند قبض', expenseVoucher: 'سند صرف مصروفات', ownerPayoutVoucher: 'سند دفعة مالك', transferVoucher: 'سند تحويل', receivedFrom: 'استلمنا من', paidTo: 'صُرف إلى', paymentMethodLbl: 'طريقة الدفع', receivedBy: 'المستلم / أمين الخزنة', payerSignature: 'توقيع الدافع', authorized: 'المعتمد', computerGenerated: 'هذا مستند صادر إلكترونيًا. شكرًا لتعاملكم معنا.', printedLbl: 'تاريخ الطباعة', linkContract: 'العقد', linkReservation: 'الحجز المرتبط', contractRequired: 'يجب ربط الدخل بعقد أو حجز', needsApproval: 'يحتاج اعتمادًا', expenseApprovalNote: 'هذا المصروف يتجاوز الحد الأقصى بدون اعتماد وسيُعلَّم للاعتماد.', paidToOwnerT: 'المدفوع للملاك', netProfitT: 'صافي الربح', pendingRentT: 'إيجارات مستحقة', totalIncomeT: 'إجمالي الدخل', totalExpensesT: 'إجمالي المصروفات', searchPayments: 'بحث بالعميل أو الوحدة أو الطريقة أو رقم السند...', searchPaymentsT: 'ابحث بالعميل أو الوحدة أو الطريقة أو رقم السند...', payoutBlocked: 'مرفوض: إجمالي التحويلات سيتجاوز الإيجار المحصّل لهذا المالك (لا تحويل قبل التحصيل)', statementBalance: 'المستحق',
  transferType: 'النوع', transferCat: 'الحركة / الوصف', recordTransfer: 'تسجيل تحويل', recordTransferOwner: 'تسجيل تحويل للمالك', amount2: 'المبلغ', transferSaved: 'تم تسجيل التحويل', transferMethod: 'طريقة الدفع',

  // cashier
  transactions: 'عدد الحركات', grossReceived: 'إجمالي الوارد', grossPaidOut: 'إجمالي المنصرف', netCash: 'صافي الخزنة', byCurrency: 'الإجماليات حسب العملة', byUser: 'الإجماليات حسب المستخدم', byMethod: 'الإجماليات حسب طريقة الدفع', byUnit: 'الإجماليات حسب الوحدة', transactionDetail: 'تفاصيل الحركات', exportExcel: 'تصدير Excel', incomeOnly: 'دخل فقط', expensesShares: 'مصروفات + حصص الملاك', inMinusOut: 'وارد − منصرف', noDataPeriod: 'لا توجد بيانات في هذه الفترة.', cashierTitle: 'ملخص الخزنة',

  // statements
  ownerStatementT: 'كشف المالك', tenantStatementT: 'كشف المستأجر', searchOwnerPlaceholder: 'اكتب اسم المالك أو الهاتف أو كود الوحدة...', searchTenantPlaceholder: 'اكتب اسم المستأجر أو الهاتف أو رقم العقد...', netBalance: 'الرصيد الصافي', totalIncomeLbl: 'إجمالي الدخل', totalExpensesLbl: 'إجمالي المصروفات', commissionLbl: 'العمولة', alreadyTransferred: 'المحوَّل سابقًا', movements: 'الحركات', receiptN: 'رقم السند', balanceRunning: 'الرصيد', printStatement: 'طباعة / PDF', noMovements: 'لا توجد حركات في هذه الفترة', statementOf: 'كشف حساب', period: 'الفترة', beginning: 'البداية', owedToOwner: 'مستحق للمالك', settled: 'مسدد / فائض', payoutHistory: 'سجل التحويلات', noPayouts: 'لا توجد تحويلات لهذا المالك في الفترة المحددة.', grossIncome: 'إجمالي الدخل', netOwnerShare: 'صافي حصة المالك', depositsHeld: 'التأمينات المحتفظ بها', totalCharges: 'إجمالي المستحق (الإيجار)', totalPaidLbl: 'إجمالي المدفوع', depositHeldLbl: 'التأمين المحتفظ به', recordTenantPayment: 'تحصيل دفعة', chargesS: 'مستحقات الإيجار', paymentsMade: 'المدفوعات', contractLbl: 'العقد',

  // dashboard
  collectedRent: 'الإيجار المحصّل', netProfitKpi: 'صافي ربح المكتب', cashBalance: 'رصيد الخزنة', outstandingDue: 'المستحقات المتأخرة', revenueAccrued: 'الإيرادات (مستحقة)', expensesKpi: 'المصروفات', collectedCash: 'المحصّل (نقدي)', consolidatedCashTrend: 'اتجاه التدفق النقدي الموحد', collectionsByUnit: 'التحصيلات حسب الوحدة', unitPerformance: 'أداء الوحدات', topExpenseCategories: 'أعلى تصنيفات المصروفات', receivablesAging: 'أعمار الذمم المدينة', margin: 'الهامش', contractsC: 'العقود', currentB: 'جارية', d1to30: '1–30 يوم', d31to60: '31–60 يوم', d61to90: '61–90 يوم', d90plus: 'أكثر من 90', invoiced: 'الإيراد (مستحق)', collected: 'المحصّل', expensesChart: 'المصروفات', noUnitsYet: 'لا توجد وحدات بعد — أضف وحدتك الأولى لتظهر المؤشرات', totalUnits: 'إجمالي الوحدات', revenue: 'الإيراد', collected2: 'المحصّل', profit: 'الربح', outstanding: 'المستحق',

  // aging
  agingReport: 'تقرير الأعمار', pendingRentL: 'الإيجارات المستحقة', currentLbl: 'جارية', overdueN: 'متأخرة', severelyOverdue: 'متأخرة جدًا', notDueYet: 'غير مستحقة بعد', totalPending: 'إجمالي المستحق', noPending: 'لا توجد أرصدة مستحقة', everythingSettled: '— كل شيء مسدد!', searchAging: 'بحث بالوحدة أو المستأجر أو الهاتف...', allBuckets: 'كل الفئات', currentNotDue: 'جارية (غير مستحقة)', dueMonth: 'شهر الاستحقاق', dueDateL: 'تاريخ الاستحقاق', daysOverdue: 'أيام التأخير', lastPaymentL: 'آخر دفعة', amountPending: 'المبلغ المستحق', bucket: 'الفئة', noPendingBucket: 'لا إيجار مستحق في هذه الفئة',

  // reports
  reportsT: 'التقارير', businessAnalytics: 'تحليلات الأعمال', pl: 'الأرباح والخسائر', incomeReport: 'الدخل', expensesReport: 'المصروفات', clientsReport: 'العملاء', lineItem: 'البند', grossRevenue: 'إجمالي الإيرادات', operatingExpenses: '− المصروفات التشغيلية', ownerPayoutsLbl: '− حصص الملاك', netProfitLine: 'صافي الربح', incomeReportTotal: 'تقرير الدخل', expensesByCategory: 'المصروفات حسب التصنيف', expensesDetail: 'تفاصيل المصروفات', pctTotal: '% من الإجمالي', clientReportLbl: 'تقرير العملاء', totalBookedLbl: 'إجمالي المحجوز', downloadExcel: 'تنزيل Excel', noIncome: 'لا دخل في الفترة المحددة.', noExpensesR: 'لا مصروفات في الفترة المحددة.', noClientsR: 'لا يوجد عملاء.', totalBookedC: 'إجمالي المحجوز',

  // clients
  clientDirectory: 'العملاء', clientsCount: 'عميل', addClient: 'إضافة عميل', clientID: 'كود العميل', fullName: 'الاسم الكامل', idPassport: 'الرقم القومي / الجواز', resCountLbl: 'الحجوزات', paidAmountLbl: 'المبلغ المدفوع', receiptNos: 'رقم السند', noClients: 'لا يوجد عملاء. أضف أول عميل.', clientHistory: 'سجل العميل', totalSpentC: 'إجمالي المدفوع', totalBookedC2: 'إجمالي الحجوزات', quickNewClient: 'عميل جديد سريع', saveSelect: 'حفظ واختيار', clientAdded: 'تمت إضافة العميل', clientUpdated: 'تم تحديث العميل', clientDeleted: 'تم حذف العميل', searchClients: 'بحث بكود العميل أو الاسم أو الهاتف أو البريد...', clientNameReq: 'الاسم مطلوب', searchClient: 'بحث عن عميل', searchClientPh: 'اكتب الاسم أو الكود (CL-00001) أو الهاتف أو الجواز...', noClientsMatch: 'لا يوجد عملاء مطابقون. استخدم "عميل جديد".', newClientBtn: '+ عميل جديد', clearLink: 'إلغاء الربط (دفعة مستقلة)', searchReservation: 'بحث عن حجز', searchReservationPh: 'اكتب اسم العميل أو كود الوحدة...', noResFound: 'لا توجد حجوزات.', noResMatch: 'لا حجوزات مطابقة',

  // reservations
  reservationGrid: 'شبكة الحجوزات', timelineMap: 'خريطة زمنية', newReservation: 'حجز جديد', editReservation: 'تعديل الحجز', checkIn: 'تاريخ الوصول', checkOut: 'تاريخ المغادرة', rateMode: 'نوع السعر', daily: 'يومي', monthly: 'شهري', rateLbl: 'السعر', durationT: 'المدة', totalLbl: 'الإجمالي', confirmed: 'مؤكد', tentative: 'مبدئي', cancelledLbl: 'ملغي', completed: 'مكتمل', bookingSource: 'مصدر الحجز', externalBookingId: 'رقم حجز خارجي (Airbnb/Booking)', resCreated: 'تم إنشاء الحجز', resUpdatedL: 'تم تحديث الحجز', resDeletedL: 'تم حذف الحجز', resDetails: 'تفاصيل الحجز', paymentHistory: 'سجل المدفوعات', conflict: 'تعارض', conflictBooked: 'محجوز بالفعل', reservationTotal: 'إجمالي الحجز', balanceL: 'الرصيد', noArrivals: 'لا وصول مجدول اليوم', noDepartures: 'لا مغادرة مجدولة اليوم', upcomingNext7: 'القادم (7 أيام)', noUpcoming: 'لا حجوزات قادمة', unitNeeded: 'أضف وحدة أولاً', clientNeeded: 'أضف عميلاً أولاً', checkOutAfter: 'المغادرة يجب أن تكون بعد الوصول', datesRequired: 'التواريخ مطلوبة', resTotalQ: 'الإجمالي', nightW: 'ليلة', nightsL: 'ليالٍ', monthW: 'شهر', deleteResQ: 'حذف هذا الحجز؟ ستُفك ارتباط المدفوعات دون حذفها.', addFirstUnit: 'لا توجد وحدات بعد.', addYourFirstUnit: '+ أضف وحدتك الأولى',

  // settings
  settings: 'الإعدادات', configuration: 'الإعداد', companyInfo: 'بيانات الشركة', currencyRates: 'العملة وأسعار الصرف', usersPermissions: 'المستخدمون والصلاحيات', banksT: 'البنوك', paymentMethodsT: 'طرق الدفع', integrationsT: 'التكاملات', backupRestore: 'النسخ الاحتياطي', expenseCatsT: 'تصنيفات المصروفات', contractClausesT: 'بنود العقود',
  companyName: 'اسم الشركة', taglineS: 'الشعار النصي', phoneS: 'الهاتف', emailS: 'البريد الإلكتروني', addressS: 'العنوان', logoT: 'شعار الشركة', saveCompanyInfo: 'حفظ بيانات الشركة', companySaved: 'تم حفظ بيانات الشركة', logoUploaded: 'تم رفع الشعار', logoRemoved: 'تم حذف الشعار', logoTooBig: 'الملف كبير جدًا (الحد 500KB)', noLogo: 'لا شعار', logoHint: 'ارفع شعارًا (PNG/JPG/SVG — حد 500KB). يظهر على الكشوفات والسندات.',
  defaultCommissionS: 'العمولة الافتراضية قصيرة / طويلة الأجل %', defaultCommissionHint: 'تُستخدم عند إنشاء الاتفاقيات والعقود', maxExpenseSetting: 'الحد الأقصى للمصروف بدون اعتماد', maxExpenseHint: 'المصروفات فوق هذا المبلغ تُعلَّم للاعتماد', commissionShortL: 'عمولة قصيرة الأجل %', commissionLongL: 'عمولة طويلة الأجل %',
  currencyPrimary: 'العملة الأساسية', exchangeRate: 'سعر الصرف (إلى الدولار)', availableCurrencies: 'العملات المتاحة', addCurrency: '+ إضافة عملة', currencySaved: 'تم حفظ إعدادات العملة', bankNames: 'أسماء البنوك', bankHint: 'البنوك المعروضة عند تسجيل مدفوعات بالتحويل البنكي.', addBank: '+ إضافة بنك', banksSaved: 'تم حفظ البنوك', pmHint: 'طرق الدفع المتاحة عند تسجيل الحركات.', addMethod: '+ إضافة طريقة', methodsSaved: 'تم حفظ طرق الدفع',
  usersLimit: 'مستخدمو النظام', newUser: 'مستخدم جديد', editUserL: 'تعديل المستخدم', usernameL: 'اسم المستخدم', passwordL: 'كلمة المرور', passwordKeep: '(اتركها فارغة للإبقاء عليها)', passwordReq: '6 أحرف على الأقل', roleL: 'الدور', roleUser: 'مستخدم', roleOos: 'مدير OOS (كامل الصلاحيات)', permissionsL: 'الصلاحيات', grantAll: 'منح الكل', userSavedL: 'تم تحديث المستخدم', userCreatedL: 'تم إنشاؤه بنجاح', userNameTakenL: 'اسم المستخدم مستخدم بالفعل', maxUsers: 'تم بلوغ الحد (10 مستخدمين)', reauthTitle: 'تأكيد كلمة مرور المدير', reauthHint: 'إنشاء مستخدم جديد سيُخرجك مؤقتًا — أعد إدخال كلمة مرورك للمتابعة.', yourAdminPw: 'كلمة مرور المدير', confirmCreate: 'تأكيد وإنشاء', onlyOosManage: 'مدير OOS فقط يدير المستخدمين.', permDashboard: 'لوحة التحكم', permGrid: 'شبكة الحجوزات', permUnits: 'الوحدات', permAgreements: 'اتفاقيات الملاك', permContracts: 'عقود المستأجرين', permClients: 'العملاء', permPayments: 'المدفوعات', permReports: 'التقارير', permOwnerStatement: 'كشف المالك', permTenantStatement: 'كشف المستأجر', permAging: 'تقرير الأعمار', permSettings: 'الإعدادات', selectTabsHint: 'اختر التبويبات التي سيراها هذا المستخدم. مدير OOS يملك كامل الصلاحيات.', cannotDeleteSelf: 'لا يمكنك حذف نفسك', deleteUserQ: 'حذف هذا المستخدم؟ لن يستطيع تسجيل الدخول.', userDeletedL: 'تم حذف ملف المستخدم. لن يستطيع الدخول.',
  nameEn: 'الاسم (إنجليزي)', nameAr: 'الاسم (عربي)', kind: 'النوع', perStay: 'لكل إقامة', perMonth: 'شهري', perIncident: 'لكل حادثة', defaultPayer: 'الجهة الدافعة الافتراضية', payerOwner: 'المالك', payerTenant: 'المستأجر', payerOffice: 'المكتب', defaultAmountL: 'المبلغ الافتراضي', needsReceipt: 'يلزم إيصال', needsApprovalAbove: 'يحتاج اعتمادًا فوق', loadDefaults: 'تحميل الافتراضيات', catSavedL: 'تم حفظ التصنيف', catUpdatedL: 'تم تحديث التصنيف', catDeletedL: 'تم تعطيل التصنيف', catDeleteQ: 'تعطيل هذا التصنيف؟ لن يظهر في المصروفات الجديدة.', noExpenseCats: 'لا تصنيفات بعد. اضغط "تحميل الافتراضيات" لإدراج القائمة القياسية.',
  clauseTitle: 'عنوان البند', clauseText: 'نص البند', lockEditable: 'ثابت / قابل للتعديل', reqOptional: 'إلزامي / اختياري', addClause: '+ إضافة بند', clauseSavedL: 'تم حفظ البند', clauseUpdatedL: 'تم تحديث البند', clauseDeleteQ: 'حذف هذا البند؟ العقود القائمة تحتفظ بنسختها.', clauseDeletedL: 'تم حذف البند', clauseLockedHint: 'البنود الثابتة تُملأ تلقائيًا من بيانات العقد (الأطراف، الوحدة، المدة، الإيجار، التأمين، يوم السداد).', clauseRequiredHint: 'البنود الإلزامية تُدرج دائمًا في العقود الجديدة.', clauseOrder: 'الترتيب', noClauses: 'لا بنود بعد. اضغط "تحميل الافتراضيات" لإدراج القالب القياسي.',
  webhookTitle: 'تكامل Make.com لمدير القنوات', webhookCfg: 'Webhook مُهيأ', webhookNotCfg: 'غير مُهيأ', webhookUrlL: 'رابط Webhook — Make.com', saveWebhook: 'حفظ الرابط', testConn: 'اختبار الاتصال', removeWebhook: 'إزالة', webhookSaved: 'تم حفظ الرابط', webhookCleared: 'تمت إزالة الرابط', webhookRemoveQ: 'إزالة رابط الـ Webhook؟ سيتوقف المزامنة الصادرة.', webhookTestOk: 'استجاب الـ Webhook بنجاح!', sendingTest: 'جارٍ إرسال حزمة الاختبار إلى Make.com...',
  exportBackupT: 'تصدير نسخة احتياطية (JSON)', importBackupT: 'استيراد نسخة احتياطية', loadSampleT: 'تحميل بيانات تجريبية', dangerZone: 'منطقة الخطر', dangerHint: 'حذف جميع الحركات نهائيًا (الحجوزات + المدفوعات). تبقى الوحدات والعملاء.', deleteAllTx: 'حذف كل الحركات', deleteAllTxQ: 'حذف كل الحجوزات والمدفوعات؟ لا يمكن التراجع.', sureQ: 'هل أنت متأكد؟ اضغط موافق مرة أخرى.', backupExported: 'تم تصدير النسخة', invalidBackup: 'ملف نسخة غير صالح', importedN: 'سجلات مستوردة', seedConfirm: 'سيتم إضافة بيانات تجريبية إلى سجلاتك. المتابعة؟', sampleLoaded: 'تم تحميل البيانات التجريبية',

  // misc
  occupiedToday: 'مشغولة اليوم', availableNow: 'متاحة الآن', ofInventory: '% من المخزون', readyToBook: 'جاهزة للحجز', outstandingBalance: 'رصيد مستحق', paidToDate: 'محصل حتى الآن', checkinsToday: 'وصول اليوم', checkoutsToday: 'مغادرة اليوم', arrivals: 'وصول مجدول', departures: 'مغادرة مجدولة', occupancyMonth: 'نسبة الإشغال (الشهر)', activeClients: 'عملاء نشطون', inDirectory: 'في الدليل', unitDays: 'يوم-وحدة', keyIndicators: 'مؤشرات رئيسية', totalUnitsL: 'إجمالي الوحدات', totalReservations: 'إجمالي الحجوزات', unitsInMaintenance: 'وحدات تحت الصيانة', arriving: 'قادم', clear: 'خالص', arrivingN: 'قادم', noClientsYet: 'لا يوجد عملاء.', methodCol: 'الطريقة', bankCol: 'البنك', countCol: 'العدد',
  deletePaymentQ: 'حذف هذه الدفعة؟ لا يمكن التراجع.', deleteTxQ: 'حذف؟', transferMovement: 'الحركة / الوصف', ownerCol: 'المالك', tenantCol: 'المستأجر', paidIn: 'مدفوع', manualSrc: 'يدوي', depositsNote: 'التأمين ليس دخلًا — التزام محتفظ به ويُستثنى من دخل المالك.',

  // additions for the modular app
  thisMonth: 'هذا الشهر', last3Months: 'آخر 3 أشهر', thisYear: 'هذا العام', allTime: 'كل الفترات', loading: 'جارٍ التحميل…', range: 'الفترة', saveAndPrint: 'حفظ وطباعة',
  // phase 2 — dashboard / reports / clients / timeline
  totalPaid: 'إجمالي المدفوع', editClient: 'تعديل العميل', deleteClientWarn: 'لهذا العميل حجوزات أو عقود أو مدفوعات مرتبطة. حذفه سيترك تلك السجلات دون عميل. المتابعة؟', deleteClientQ: 'حذف هذا العميل؟',
  cashBalanceNote: 'نقدية بالعهدة تشمل أموال الملاك والتأمينات (للعلم فقط — ليست ربح المكتب)', netProfitCalc: 'العمولات + رسوم المكتب − مصروفات المكتب', cashBasis: 'أساس نقدي — من سندات INC/EXP/TRF', depositNote: 'التأمينات مستثناة — التزام محتفظ به وليس دخلًا', memo: 'ملاحظات إضافية', incomeByCategory: 'الدخل حسب التصنيف', asOf: 'حتى تاريخ',
  timelineHint: 'اضغط على أي بلوك لفتحه · اضغط على يوم فارغ لإنشاء حجز',

  // improvement pack — timeline views / balance sheet / payments / make.com
  viewMode: 'طريقة العرض', yearlyView: 'سنوي (12 شهرًا)', monthlyView: 'شهري', weeklyView: 'أسبوعي', dailyView: 'يومي', yearLbl: 'السنة', monthLbl: 'الشهر',
  recordExpense: 'تسجيل مصروف', recordIncome: 'تسجيل إيراد',
  balanceSheet: 'الميزانية العمومية', assets: 'الأصول', liabilitiesEquity: 'الالتزامات وحقوق الملكية', cashOnHandB: 'رصيد النقدية (خزنة وبنوك)', receivablesB: 'مستحقات لدى المستأجرين', ownerPayables: 'مستحقات الملاك غير المحولة', officeEquity: 'صافي أرباح المكتب المحتجزة', totalAssets: 'إجمالي الأصول', totalLiabEq: 'إجمالي الالتزامات وحقوق الملكية', bsBalanced: 'متوازنة', byOwner: 'حسب المالك',
  autoSendOn: 'الإرسال التلقائي: مفعّل', autoSendOff: 'الإرسال التلقائي: متوقف', enableAutoSend: 'تفعيل الإرسال التلقائي', disableAutoSend: 'إيقاف الإرسال التلقائي', webhookAutoSendHint: 'عند حفظ الرابط يُرسل تلقائيًا Webhook صادر عند إنشاء أو تعديل أو حذف أي حجز (الإلغاء = تعديل بالحالة ملغي).',
  manualResSync: 'تحديث الحجوزات القادمة من Make.com', reservationsSynced: 'تم تحديث الحجوزات', resFieldRef: 'مرجع حقول oosrental_reservations', resFieldRefHint: 'الحقول المطلوبة التي يكتبها Make.com في مجموعة oosrental_reservations ويرسلها الـ Webhook الصادر.', inboundHint: 'الاتجاه الوارد: يكتب Make.com الحجوزات مباشرة في Firestore — استخدم زر التحديث لجلب أحدث الحجوزات.', sparkReadHint: 'قراءة واحدة عند الطلب (getDocs) — لا onSnapshot إضافي حفاظًا على خطة Spark.', localCount: 'الحجوزات المحمّلة محليًا', integrationLocalDisabled: 'مزامنة الويب هوك غير متاحة في الوضع المحلي.',

  // early termination (long term contracts) + expense payer in Record Expense
  endContractEarly: 'إنهاء مبكر للعقد', actualEndDate: 'تاريخ الإنهاء الفعلي', terminationReason: 'سبب الإنهاء', earlyTermHint: 'ينتهي العقد عند التاريخ الفعلي: تُحدَّث الخريطة الزمنية حتى هذا التاريخ وتُزال الأيام اللاحقة، وتُعاد تقييم حالة الوحدة لتعود متاحة للإيجار إن لم يوجد شاغل آخر.', earlyTermConfirm: 'تأكيد الإنهاء المبكر للعقد؟', earlyTermDone: 'تم إنهاء العقد مبكرًا', earlyTermDateInvalid: 'تاريخ الإنهاء يجب أن يكون داخل مدة العقد', reasonRequired: 'سبب الإنهاء مطلوب', endedEarlyL: 'منتهٍ مبكرًا', unitReAvailable: 'الوحدة متاحة للإيجار من جديد', payerL: 'الجهة الدافعة',

  // DR/CR statements + advance rent
  drL: 'DR', crL: 'CR', postingDate: 'تاريخ القيد', paymentDayBlankHint: 'اتركه فارغًا = الاستحقاق في يوم بداية العقد شهريًا', paymentDayStartL: 'يوم بداية العقد شهريًا', invoicePostedNote: 'يُقيد أول فاتورة في تاريخ التنشيط، وتُقيد الأقساط التالية في تاريخ استحقاقها.', advanceRent: 'إيجار مقدم', rentLbl: 'إيجار', tenantLegend: 'مدين (DR) = زيادة مستحقات المستأجر · دائن (CR) = دفعة/إشعار دائن من المستأجر · الرصيد = مدين − دائن (مستحق مدين)', ownerLegend: 'دائن (CR) = إيرادات تُنسب للمالك (صافي عمولة المكتب والمصروفات على المالك) · مدين (DR) = تحويلات وسلف وخصومات على المالك · الرصيد = دائن − مدين (مستحق للمالك)', officeLegend: 'مدين (DR) = النقد الوارد · دائن (CR) = النقد المنصرف · الرصيد = رصيد الخزنة (مدين)', receivableL: 'مستحق (مدين)', payableL: 'مستحق (دائن)', depositRefundL: 'استرداد التأمين', depositAppliedL: 'تأمين مطبَّق', depositTransferL: 'تحويل تأمين للمالك',

  // expense styling & payer routing
  tenantPayerContractRequired: 'المصروفات المحمّلة على المستأجر يجب ربطها بعقد', payerRoutingOwner: 'يُسجَّل على حساب المالك فقط — ولا يظهر إطلاقًا في كشف المستأجر.', payerRoutingTenant: 'يُسجَّل على حساب المستأجر / كشف المستأجر.', payerRoutingOffice: 'يُسجَّل على حساب المكتب — ولا يُحمَّل على المستأجر إلا إذا اختير المستأجر صراحةً.', amountPreview: 'معاينة المبلغ',

  // aging — future separation
  futureB: 'قادم (غير مفوتر)', totalDueL: 'إجمالي المستحق', totalFutureL: 'قادم (غير مستحق بعد)',

  // reports — office account scope
  officeReceivableL: 'مستحقات المكتب (عمولة مستحقة)', officeReceivableNote: 'حصة العمولة من الإيجار غير المحصّل — الباقي ملك الملاك', grossArrearsL: 'متأخرات إيجار المستأجرين (إجمالي)', grossArrearsNote: 'ملك للملاك وليست أصلًا للمكتب', 
  officeAccountL: 'حساب المكتب', officeScopeNote: 'تعرض هذه التبويبات نشاط حساب المكتب فقط: عمولات المكتب ورسومه والحركات التي يكون المكتب طرفًا فيها. أرصدة الملاك والمستأجرين لها كشوفات مخصصة.', officeRevenueL: 'إيرادات المكتب (عمولات ورسوم)', officeExpensesL: 'مصروفات المكتب (الجهة: المكتب)', officeNetProfitL: 'صافي ربح المكتب', commissionOnRentL: 'عمولة على الإيجار المحصّل', commissionReceiptsL: 'سندات العمولة', feeIncomeL: 'الرسوم ودخل المكتب الآخر', passThroughRentL: 'الإيجار المحصّل (يُحوَّل للملاك)', commissionEarnedL: 'العمولة المحققة', excludedPayersNote: 'مصروفات المالك والمستأجر مستثناة هنا — راجع كشف المالك / المستأجر.', depositsTabL: 'التأمينات',

  // deposit report
  depositReportL: 'تقرير التأمينات', custodyL: 'الحضانة', statusHeldL: 'محتفظ به', statusRefundedL: 'مسترد', statusTransferredL: 'محوَّل للمالك', statusAppliedL: 'مطبَّق', statusPartialL: 'مسدد جزئيًا', recordDepositL: 'تسجيل تأمين', recordRefundL: 'تسجيل استرداد', transferToOwnerL: 'تحويل للمالك', applyToDamagesL: 'تطبيق على أضرار / متأخرات', viewStatementL: 'عرض الكشف', availableDepositL: 'رصيد التأمين المتاح', refundAmountExceeds: 'المبلغ يتجاوز رصيد التأمين المتبقي', depositLiabilityNote: 'التأمين التزام محتفظ به — وليس دخلًا. المدين (DR) يسوّي الالتزام (استرداد/تحويل/تطبيق) والدائن (CR) هو التأمين المُحصَّل.', damagesAppliedNote: 'يُسجَّل كتسوية غير نقدية (الطريقة: Adjustment — No Cash).', depositTransferNote: 'تنتقل الحضانة من المكتب إلى المالك: يسوّى التزام المكتب (مدين) ويصبح التأمين بحوزة المالك.', noDeposits: 'لا توجد تأمينات مسجلة.', lastMovementL: 'آخر حركة',

  // settings — contract clauses (Egyptian lease)
  clauseModeL: 'وضع العقد', bilingualModeL: 'ثنائي اللغة (عربي + إنجليزي)', englishModeL: 'إنجليزي', loadEgBilingual: 'تحميل عقد إيجار مصري (ثنائي اللغة)', loadEgEnglish: 'تحميل عقد إيجار مصري (إنجليزي)', templateSetL: 'مجموعة القالب', setStandardL: 'قياسي', setEgBilingualL: 'مصري — ثنائي اللغة', setEgEnglishL: 'مصري — إنجليزي', allSetsL: 'كل المجموعات', tenantNationalityL: 'جنسية المستأجر', nationalityEgyptian: 'مصري', nationalityForeign: 'غير مصري / أجنبي', modeAutoNote: 'يُحدَّد تلقائيًا حسب جنسية المستأجر: مصري → ثنائي اللغة، غير مصري → إنجليزي.', clauseSetLoaded: 'تم تحميل مجموعة القالب', clauseSetCol: 'المجموعة', nonCashExcluded: 'التسويات غير النقدية مستثناة',

  // reservations report
  reservationsReport: 'الحجوزات', checkedInL: 'واصل', reservationsReportL: 'تقرير الحجوزات والإشغال', occupant: 'النزيل / المستأجر', checkInOut: 'الوصول ← المغادرة', nightsDays: 'الليالي', typeSource: 'النوع / المصدر', amountPaidBal: 'المبلغ / المدفوع / الرصيد', filterUnitL: 'الوحدة', filterStatusL: 'الحالة', filterPayStatusL: 'حالة السداد', payAllL: 'كل الحالات', resTypeReservation: 'حجز', resTypeContract: 'عقد طويل الأجل', resTypeOwner: 'إقامة المالك', payStatusPaid: 'مدفوع', payStatusUnpaid: 'غير مدفوع', payStatusPartial: 'سداد جزئي', bookedTotalL: 'إجمالي المحجوز', collectedL: 'المحصّل', remainingBalL: 'الرصيد المتبقي', overlappingL: 'متداخل مع الفترة', withinRangeL: 'داخل الفترة', exportCsvL: 'تصدير CSV', noReservationsR: 'لا توجد حجوزات في الفترة المحددة.', reservationsReportNote: 'مبالغ الحجوزات مقابل المدفوعات المسجلة (لا تشمل التأمين).',

  // owner portal
  ownerPortal: 'بوابة المالك', portalLink: 'رابط بوابة المالك', portalEnabled: 'البوابة مفعّلة', portalDisabled: 'البوابة معطّلة', portalEnable: 'تفعيل البوابة', portalDisable: 'تعطيل البوابة', copyLink: 'نسخ الرابط', linkCopied: 'تم نسخ رابط البوابة', regenerateToken: 'إعادة إنشاء / إلغاء الرمز', tokenRegenerated: 'تم إعادة إنشاء رمز البوابة — الرابط القديم ملغى', portalMaskNames: 'إخفاء أسماء النزلاء', portalMaskNamesHint: 'إخفاء أسماء المستأجرين/النزلاء في بوابة المالك (عرض "نزيل" بدلًا من الاسم).', portalNoToken: 'لا يوجد رابط بعد — فعّل البوابة لإنشائه.', portalReadonly: 'عرض للقراءة فقط', portalOwnerStmt: 'كشف المالك', portalOccupancy: 'جدول الإشغال', portalNotAvailable: 'رابط بوابة المالك هذا غير صالح أو تم تعطيله.', portalInvalid: 'البوابة غير متاحة', portalBalanceAsOf: 'الرصيد حتى', portalGuestMasked: 'نزيل', portalStay: 'إقامة', portalNoUnits: 'لا توجد وحدات مرتبطة بهذه الاتفاقية بعد.', portalGeneratedNote: 'بوابة مالك للقراءة فقط — البيانات كما هي مخزنة في نظام المكتب.', portalUnitCode: 'كود الوحدة', portalHintL: 'الرابط للقراءة فقط ويعرض وحدات المالك وجدول الإشغال وكشف المالك (مدين/دائن).',

  // key holder fee
  keyHolderFeeLbl: 'رسم حفظ المفاتيح', keyHolderFeeHint: 'مبلغ ثابت تحصّله المكتب لاتفاقيات حفظ المفاتيح (دخل للمكتب — لا يُضاف للمالك).', keyHolderFeeNote: 'يُحتسب لكل اتفاقية / وحدة ويُسجَّل كدخل للمكتب.', keyHolderFeeCharged: 'رسم حفظ المفاتيح',

  // payment status badges
  paidL: 'مدفوع', unpaidL: 'غير مدفوع', partialPayL: 'سداد جزئي', paidFull: 'مدفوع بالكامل', partiallyPaid: 'مدفوع جزئيًا',

  // contract clause printing
  showClauses: 'إظهار بنود العقد', hideClauses: 'إخفاء بنود العقد', clausesOn: 'البنود: ظاهرة', clausesOff: 'البنود: مخفية', noClausesContract: 'لا توجد بنود في هذا العقد.', clauseLockedTag: 'تعبئة تلقائية',

  // agreement multi-unit
  agreementUnits: 'الوحدات', selectUnitsL: 'اختيار الوحدات', unitAlreadyAgreed: 'هذه الوحدة لديها اتفاقية نشطة بالفعل:', unitsSelectedL: 'وحدة مختارة', assignMultiUnitsHint: 'اختر وحدة أو أكثر لهذا المالك. الوحدات ذات الاتفاقية النشطة محظورة.',
  // مفاتيح كانت ناقصة
  clients: 'العملاء', searchContract: 'بحث عن عقد', templateSet: 'مجموعة القوالب', agreement: 'الاتفاقية', error: 'خطأ',
  saveAddAnother: 'حفظ وإضافة وحدة أخرى', pickExistingOwner: 'اختر مالكًا موجودًا (أو اكتب مالكًا جديدًا بالأسفل)',
  ownersT: 'الملّاك', ownersHint: 'سجل دائم لكل مالك. الوحدات والاتفاقيات ترتبط به، فيجد كشف المالك كل وحداته دائمًا.', linkOwnersBtn: 'ربط البيانات الحالية بالملّاك', migrateOwnersQ: 'إنشاء سجلات ملّاك من الوحدات والاتفاقيات الحالية وربطها؟ لن يُحذف شيء.', ownersCreated: 'ملّاك أُنشئوا', linkedL: 'مرتبط', notLinkedL: 'غير مرتبط بعد', ownerEditHint: 'يُحدَّث الاسم والهاتف في كل وحدات المالك واتفاقياته، ويُحفظ الاسم القديم ليبقى ربط الدفعات السابقة.',
  searchUnitToAdd: 'ابحث عن وحدة لإضافتها…', onlyUnitsWithoutAgreementHint: 'البحث يعرض فقط الوحدات التي ليس لها اتفاقية سارية؛ أضف ما تشاء من الوحدات',
  saved: 'تم الحفظ',
  voidPaymentQ: 'إلغاء هذه الدفعة؟ تبقى في السجل لكنها لا تُحتسب في أي مكان.', voidReasonPrompt: 'سبب الإلغاء (مطلوب):', voidReasonRequired: 'سبب الإلغاء مطلوب', paymentVoided: 'تم إلغاء الدفعة', voidedL: 'ملغاة', voidL: 'إلغاء', showVoided: 'إظهار الملغاة',
  contractHasPayments: 'هذا العقد عليه دفعات مسجّلة. ألغِ الدفعات أولًا (المدفوعات ← إلغاء) — العقد الذي عليه أموال لا يُحذف.', unitHasHistory: 'هذه الوحدة لها اتفاقيات أو عقود أو حجوزات. اجعلها غير نشطة بدل حذفها.', clientHasHistory: 'هذا العميل لديه عقود أو حجوزات أو دفعات ولا يمكن حذفه.',
  restoreQ: 'استعادة هذه النسخة؟ تُكتب السجلات بمعرّفاتها الأصلية (السجل بنفس المعرّف يُستبدل، ولا يُحذف أي شيء آخر).',
  auditT: 'سجل التدقيق', auditHint: 'كل إلغاء وحذف يُسجَّل هنا (من، متى، لماذا). لا يمكن تعديل السجلات.', reasonL: 'السبب', byL: 'بواسطة',
  printAgreement: 'طباعة الاتفاقية', keyHolderCol: 'حافظ المفاتيح', commissionShortLongCol: 'العمولة قصيرة / طويلة %',
  whtApplyL: 'خصم ضريبة المنبع',
  whtRateL: 'النسبة %',
  whtAmountL: 'الضريبة المخصومة',
  whtNetL: 'صافي المستلم',
  whtHint: 'المبلغ يبقى إجمالياً (يسدد الفاتورة)، والضريبة تُحسب من النسبة ويمكن تعديلها يدوياً.',
  auditAllModules: 'كل الأقسام',
  auditAllActions: 'كل العمليات',
  auditModuleL: 'القسم',
  auditActionL: 'العملية',
  auditDetailsL: 'التفاصيل',
  auditBeforeL: 'قبل',
  auditAfterL: 'بعد',
  auditSnapshotL: 'السجل',
  ownersReportHint: 'دليل للقراءة فقط للملاك ووحداتهم واتفاقياتهم النشطة.',
  ownersActiveAgr: 'الاتفاقيات النشطة',
  arPartial: 'مدفوع جزئياً',
  arOverdue: 'متأخر',
  arUnpaid: 'غير مدفوع',
  arTotalL: 'إجمالي المستحق',
  arItemsL: 'بنود مفتوحة',
  arOverdueL: 'متأخرات',
  arOfficeShareL: 'حصة المكتب',
  arOfficeShareNote: 'العمولات والرسوم المستحقة للمكتب',
  arFilteredL: 'إجمالي المصفّى',
  arAllTypes: 'كل أنواع الرسوم',
  arAllUnits: 'كل الوحدات',
  arNone: 'لا توجد مستحقات',
  arPartyL: 'المستأجر / العميل',
  arRefL: 'المرجع',
  arDaysOverdueL: 'أيام التأخير',
  arTotalCol: 'إجمالي المستحق',
  arPaidCol: 'المدفوع',
  arRemainingCol: 'المتبقي',
  arReportT: 'الذمم المدينة',
  whtReportT: 'تقرير ضريبة المنبع',
  ownersReportT: 'تقرير الملاك',
  hubFinancial: 'التقارير المالية',
  hubPlDesc: 'ملخص أرباح وخسائر المكتب',
  hubIncomeDesc: 'إيرادات المكتب حسب المصدر',
  hubExpensesDesc: 'مصروفات المكتب حسب البند',
  hubBalanceDesc: 'الأصول والالتزامات وحقوق الملكية',
  hubArDesc: 'المستحقات غير المدفوعة والجزئية والمتأخرة',
  hubAgingDesc: 'المستحقات حسب فترات التأخير',
  hubOpen: 'مفتوح',
  hubTaxes: 'التقارير الضريبية',
  hubWhtDesc: 'الضريبة المخصومة من العملاء لكل إيصال',
  hubOperations: 'العمليات',
  hubOwnersDesc: 'الملاك ووحداتهم واتفاقياتهم',
  hubOwners: 'مالك',
  hubClientsDesc: 'أرصدة ونشاط العملاء',
  hubClients: 'عميل',
  hubReservationsDesc: 'الحجوزات والإيراد لكل إقامة',
  hubBookings: 'حجز',
  hubDepositsDesc: 'التأمينات المحتجزة',
  hubSystem: 'النظام',
  hubAuditDesc: 'كل إجراء للمستخدمين قبل / بعد',
  hubLogs: 'سجل',
  backToHub: 'العودة لمركز التقارير',
  reportNoAccess: 'ليست لديك صلاحية لهذا التقرير',
  whtCreditL: 'رصيد ضريبة المنبع',
  whtGrossL: 'الإجمالي',
  whtTotalL: 'إجمالي الضريبة المخصومة',
  whtCreditNote: 'الضريبة المخصومة بواسطة العملاء رصيد دائن ضد ضريبة المكتب.',
  receipts: 'الإيصالات',
  whtNone: 'لا توجد ضريبة منبع في هذه الفترة',
  whtT: 'ضريبة المنبع',
  whtInvalid: 'قيمة ضريبة المنبع غير صحيحة',
  whtSettingsHint: 'فعّلها لإظهار خيار ضريبة المنبع في الإيصالات.',
  whtEnableL: 'تفعيل ضريبة المنبع',
  whtDefaultRateL: 'النسبة الافتراضية %',
  whtQuickL: 'نسب سريعة',
  reportPermsL: 'صلاحيات التقارير',
  reportPermsHint: 'اختر التقارير التي يمكن لهذا المستخدم فتحها.',
  portalShowOccupancy: 'إظهار جدول الإشغال في البوابة',
  portalShowOccupancyHint: 'ألغِ التحديد لإخفاء جدول الإشغال — يرى المالك كشف الحساب فقط.',
  arabicModeL: 'عربي',
  setEgArabicL: 'عقد إيجار مصري — عربي',
  loadEgArabic: 'تحميل عقد الإيجار المصري (عربي)',
  pickClientL: 'اختر العميل من الدليل…',
  newClientInlineL: '+ عميل جديد',
  clientLinkedL: 'مرتبط بدليل العملاء',
};

// deposit report
