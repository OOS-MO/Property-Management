import React, { useState } from 'react';
import { Plus, Pencil, Trash2, Sparkles, FileText, Languages } from 'lucide-react';
import { useDataStore } from '../../store/data';
import { t } from '../../lib/i18n';
import type { ClauseTemplate } from '../../types/models';
import { toast } from '../../store/toast';
import { fsAdd, fsDelete, fsUpdate } from '../../services/firestore';
import { confirmDialog } from '../../components/ui/Confirm';
import { Badge } from '../../components/ui/feedback';
import { Button, Checkbox, Field, FormRow, Input, Select, Textarea } from '../../components/ui/primitives';
import { IconBtn, Table, TableWrap, Td, Th } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';

/* ============================================================
   SETTINGS → CONTRACT CLAUSES
   Three ready-to-use template sets:
   · Standard (generic lease clauses)
   · Egyptian Lease — Bilingual (Arabic legal text + English translation)
   · Egyptian Lease — English (for non-Egyptian tenants, referencing
     the laws of the Arab Republic of Egypt)
   Mode selector filters the table; the contract form auto-picks the
   set from the tenant nationality (Egyptian → bilingual, else English).
   ============================================================ */

type TemplateSet = 'standard' | 'eg_ar_en' | 'eg_en';

const DEFAULT_CLAUSES: { title: string; autoKey: string; locked: boolean; required: boolean; order: number; text: string; templateSet: TemplateSet }[] = [
  { title: 'Parties', autoKey: 'parties', locked: true, required: true, order: 1, text: '', templateSet: 'standard' },
  { title: 'Unit', autoKey: 'unit', locked: true, required: true, order: 2, text: '', templateSet: 'standard' },
  { title: 'Duration', autoKey: 'duration', locked: true, required: true, order: 3, text: '', templateSet: 'standard' },
  { title: 'Rent', autoKey: 'rent', locked: true, required: true, order: 4, text: '', templateSet: 'standard' },
  { title: 'Deposit', autoKey: 'deposit', locked: true, required: true, order: 5, text: '', templateSet: 'standard' },
  { title: 'Payment Day', autoKey: 'payment_day', locked: true, required: true, order: 6, text: '', templateSet: 'standard' },
  { title: 'Maintenance', autoKey: '', locked: false, required: true, order: 7, text: 'The landlord / office is responsible for major maintenance. The tenant covers minor repairs up to a limit agreed by both parties.', templateSet: 'standard' },
  { title: 'Utilities', autoKey: '', locked: false, required: true, order: 8, text: 'Electricity, water, gas and internet are the responsibility of the tenant unless agreed otherwise in writing.', templateSet: 'standard' },
  { title: 'Renewal', autoKey: '', locked: false, required: false, order: 9, text: 'The contract renews automatically for the same period and rent unless either party gives written notice at least 30 days before the end date.', templateSet: 'standard' },
  { title: 'Early Termination', autoKey: '', locked: false, required: false, order: 10, text: 'Early termination requires 30 days written notice. The deposit may be used to settle any outstanding amounts.', templateSet: 'standard' },
  { title: 'Furniture', autoKey: '', locked: false, required: false, order: 11, text: 'The unit is delivered with the furniture and appliances listed in the attached inventory. The tenant keeps them in good condition.', templateSet: 'standard' },
  { title: 'House Rules', autoKey: '', locked: false, required: false, order: 12, text: 'Quiet hours from 10 PM to 8 AM. No subletting without written approval from the office.', templateSet: 'standard' },
  { title: 'Pets', autoKey: '', locked: false, required: false, order: 13, text: 'Pets are allowed only with prior written approval from the owner.', templateSet: 'standard' },
];

/* ---------- Egyptian Lease — Bilingual (Arabic + English) ---------- */
const AR = (s: string) => s; // readability helper
const EG_BILINGUAL: typeof DEFAULT_CLAUSES = [
  { title: 'Parties / الأطراف', autoKey: 'parties', locked: true, required: true, order: 1, text: '', templateSet: 'eg_ar_en' },
  { title: 'The Rented Unit / الوحدة المؤجرة', autoKey: 'unit', locked: true, required: true, order: 2, text: '', templateSet: 'eg_ar_en' },
  { title: 'Duration / مدة الإيجار', autoKey: 'duration', locked: true, required: true, order: 3, text: '', templateSet: 'eg_ar_en' },
  { title: 'Rent / قيمة الإيجار', autoKey: 'rent', locked: true, required: true, order: 4, text: '', templateSet: 'eg_ar_en' },
  { title: 'Security Deposit / التأمين', autoKey: 'deposit', locked: true, required: true, order: 5, text: '', templateSet: 'eg_ar_en' },
  { title: 'Payment Day / يوم السداد', autoKey: 'payment_day', locked: true, required: true, order: 6, text: '', templateSet: 'eg_ar_en' },
  {
    title: 'Late Payment / التأخير في السداد', autoKey: '', locked: false, required: true, order: 7,
    text: AR('إذا تأخر المستأجر في سداد الإيجار عن الموعد المحدد بأكثر من [__] أيام، جاز للمالك/المكتب إنذار المستأجر كتابيًا، ويُعد الإيجار غير منتهٍ بقوة القانون إلا بالحكم أو باتفاق الطرفين وفقًا لأحكام القانون المدني المصري رقم 131 لسنة 1948 وتعديلاته.')
      + '\n' + 'If the tenant delays payment of rent beyond the agreed date by more than [__] days, the owner / office may serve a written notice on the tenant. The lease shall not terminate by operation of law except by judgment or mutual agreement, in accordance with the Egyptian Civil Code (Law No. 131 of 1948), as amended.',
    templateSet: 'eg_ar_en',
  },
  {
    title: 'Utilities & Service Charges / المرافق ورسوم الخدمات', autoKey: '', locked: false, required: true, order: 8,
    text: AR('يتحمل المستأجر قيمة استهلاك الكهرباء والمياه والغاز والإنترنت ورسوم الخدمات والصيانة الشهرية إن وجدت، وتُسجَّل قراءات العدادات عند الاستلام والتسليم بمحضر موقَّع من الطرفين.')
      + '\n' + 'The tenant bears the cost of electricity, water, gas, internet and any monthly service or maintenance charges. Meter readings are recorded in a signed handover report at move-in and move-out.',
    templateSet: 'eg_ar_en',
  },
  {
    title: 'Maintenance / الصيانة', autoKey: '', locked: false, required: true, order: 9,
    text: AR('يتولى المالك أعمال الصيانة الأساسية والهيكلية للوحدة والتجهيزات الأساسية بها، ويتحمل المستأجر إصلاحات الأعطال البسيطة حتى [__] جنيهًا لكل عطل ما لم يُتفق كتابةً على غير ذلك، وذلك وفقًا للقانون المدني المصري.')
      + '\n' + 'The owner is responsible for major and structural maintenance of the unit and its essential installations. The tenant covers minor repairs up to EGP [__] per incident unless otherwise agreed in writing, in line with the Egyptian Civil Code.',
    templateSet: 'eg_ar_en',
  },
  {
    title: 'Use of the Unit & Subletting / استخدام الوحدة والتأجير من الباطن', autoKey: '', locked: false, required: true, order: 10,
    text: AR('تُستخدم الوحدة للسكن [أو: ________] فقط، ولا يجوز للمستأجر تأجيرها من الباطن أو التنازل عن العقد أو تغيير النشاط إلا بموافقة المالك الكتابية المسبقة.')
      + '\n' + 'The unit shall be used for residential purposes [or: ________] only. The tenant may not sublet the unit, assign the lease or change its use without the owner’s prior written consent.',
    templateSet: 'eg_ar_en',
  },
  {
    title: 'Inventory & Handover / محضر التسليم والمخزون', autoKey: '', locked: false, required: true, order: 11,
    text: AR('تُسلَّم الوحدة مفروشة وفق كشف المخزون المرفق، ويتعهد المستأجر برد الوحدة والتجهيزات بحالتها عند الاستلام ماعدا التلف الناتج عن الاستعمال العادي. ويُرفق بمحضر الاستلام صور فوتوغرافية مؤرخة.')
      + '\n' + 'The unit is delivered furnished according to the attached inventory list. The tenant undertakes to return the unit and its contents in the condition received, except for normal wear and tear. Dated photographs are attached to the handover report.',
    templateSet: 'eg_ar_en',
  },
  {
    title: 'Renewal & Early Termination / التجديد والإنهاء المبكر', autoKey: '', locked: false, required: true, order: 12,
    text: AR('يُجدَّد العقد لمدة مماثلة وبنفس القيمة ما لم يُخطِر أحد الطرفين الآخر كتابةً قبل [30/60] يومًا من انتهائه. وفي حال الإنهاء المبكر يلتزم المستأجر بإخطار كتابي قبل [__] يومًا ويجوز خصم ما يستحق من التأمين.')
      + '\n' + 'The lease renews automatically for an identical period and rent unless either party notifies the other in writing [30/60] days before expiry. On early termination, the tenant must give [__] days written notice, and any amounts due may be deducted from the security deposit.',
    templateSet: 'eg_ar_en',
  },
  {
    title: 'Insurance & Liability / التأمين والمسؤولية', autoKey: '', locked: false, required: false, order: 13,
    text: AR('يكون المستأجر مسؤولًا عن الأضرار الناتجة عن إهماله أو خطئه هو أو تابعيه. وله الحق في إبرام تأمين على المحتويات لصالحه على نفقته.')
      + '\n' + 'The tenant is liable for damages caused by his/her own negligence or that of his/her dependents. The tenant may obtain contents insurance at his/her own expense.',
    templateSet: 'eg_ar_en',
  },
  {
    title: 'Access & Inspection / الدخول والمعاينة', autoKey: '', locked: false, required: false, order: 14,
    text: AR('يلتزم المستأجر بتمكين المالك أو المكتب من معاينة الوحدة بعد إشعار مسبق مدته [24/48] ساعة، ولا يجوز الدخول دون إشعار إلا للطوارئ.')
      + '\n' + 'The tenant shall allow the owner or the office to inspect the unit after [24/48] hours prior notice. Entry without notice is permitted only in emergencies.',
    templateSet: 'eg_ar_en',
  },
  {
    title: 'Governing Law & Dispute Resolution / القانون الواجب التطبيق وتسوية المنازعات', autoKey: '', locked: false, required: true, order: 15,
    text: AR('يخضع هذا العقد لأحكام القوانين المعمول بها في جمهورية مصر العربية، وعلى وجه الخصوص القانون المدني المصري رقم 131 لسنة 1948 وتعديلاته. وتختص محاكم [المحافظة / الجهة التي تقع بها الوحدة] بنظر أي نزاع ينشأ عن هذا العقد، ما لم يتفق الطرفان كتابةً على التحكيم وفقًا لقانون التحكيم المصري رقم 27 لسنة 1994.')
      + '\n' + 'This lease is governed by the laws in force in the Arab Republic of Egypt, in particular the Egyptian Civil Code (Law No. 131 of 1948), as amended. The courts of [Governorate / the jurisdiction where the unit is located] shall have exclusive jurisdiction over any dispute arising herefrom, unless the parties agree in writing to arbitration under the Egyptian Arbitration Law (Law No. 27 of 1994).',
    templateSet: 'eg_ar_en',
  },
  {
    title: 'Registration & Taxes / التسجيل والضرائب', autoKey: '', locked: false, required: false, order: 16,
    text: AR('يجوز تسجيل هذا العقد و توثيقه وفقًا للإجراءات المقررة في القانون المصري، ويتحمل كل طرف الضرائب والرسوم المقررة عليه قانونًا.')
      + '\n' + 'This lease may be registered and notarized in accordance with the procedures prescribed under Egyptian law. Each party bears the taxes and fees legally imposed upon him/her/it.',
    templateSet: 'eg_ar_en',
  },
];

/* ---------- Egyptian Lease — English (non-Egyptian tenants) ---------- */
const EG_ENGLISH: typeof DEFAULT_CLAUSES = [
  { title: 'Parties', autoKey: 'parties', locked: true, required: true, order: 1, text: '', templateSet: 'eg_en' },
  { title: 'The Rented Unit', autoKey: 'unit', locked: true, required: true, order: 2, text: '', templateSet: 'eg_en' },
  { title: 'Duration', autoKey: 'duration', locked: true, required: true, order: 3, text: '', templateSet: 'eg_en' },
  { title: 'Rent', autoKey: 'rent', locked: true, required: true, order: 4, text: '', templateSet: 'eg_en' },
  { title: 'Security Deposit', autoKey: 'deposit', locked: true, required: true, order: 5, text: '', templateSet: 'eg_en' },
  { title: 'Payment Day', autoKey: 'payment_day', locked: true, required: true, order: 6, text: '', templateSet: 'eg_en' },
  {
    title: 'Late Payment', autoKey: '', locked: false, required: true, order: 7,
    text: 'If the Tenant fails to pay rent more than [__] days after the agreed payment day, the Owner / Office may serve a written notice. Termination of the lease shall only occur by court judgment or mutual agreement, in accordance with the Egyptian Civil Code (Law No. 131 of 1948), as amended.',
    templateSet: 'eg_en',
  },
  {
    title: 'Utilities & Service Charges', autoKey: '', locked: false, required: true, order: 8,
    text: 'The Tenant bears the cost of electricity, water, gas, internet and any monthly service or maintenance charges. Meter readings are recorded in a signed handover report at move-in and move-out.',
    templateSet: 'eg_en',
  },
  {
    title: 'Maintenance', autoKey: '', locked: false, required: true, order: 9,
    text: 'The Owner is responsible for major and structural maintenance of the unit and its essential installations. The Tenant covers minor repairs up to EGP [__] per incident unless otherwise agreed in writing.',
    templateSet: 'eg_en',
  },
  {
    title: 'Use of the Unit & Subletting', autoKey: '', locked: false, required: true, order: 10,
    text: 'The unit shall be used for residential purposes [or: ________] only. The Tenant may not sublet the unit, assign the lease or change its use without the Owner’s prior written consent.',
    templateSet: 'eg_en',
  },
  {
    title: 'Inventory & Handover', autoKey: '', locked: false, required: true, order: 11,
    text: 'The unit is delivered furnished according to the attached inventory list. The Tenant undertakes to return the unit and its contents in the condition received, except for normal wear and tear. Dated photographs are attached to the handover report.',
    templateSet: 'eg_en',
  },
  {
    title: 'Renewal & Early Termination', autoKey: '', locked: false, required: true, order: 12,
    text: 'This lease renews automatically for an identical period and rent unless either party notifies the other in writing [30/60] days before expiry. On early termination, the Tenant must give [__] days written notice, and any amounts due may be deducted from the security deposit.',
    templateSet: 'eg_en',
  },
  {
    title: 'Insurance & Liability', autoKey: '', locked: false, required: false, order: 13,
    text: 'The Tenant is liable for damages caused by his/her own negligence or that of his/her dependents or invitees. The Tenant may obtain contents insurance at his/her own expense.',
    templateSet: 'eg_en',
  },
  {
    title: 'Access & Inspection', autoKey: '', locked: false, required: false, order: 14,
    text: 'The Tenant shall allow the Owner or the Office to inspect the unit after [24/48] hours prior notice. Entry without notice is permitted only in emergencies.',
    templateSet: 'eg_en',
  },
  {
    title: 'Governing Law & Dispute Resolution', autoKey: '', locked: false, required: true, order: 15,
    text: 'This lease is governed by the laws in force in the Arab Republic of Egypt, in particular the Egyptian Civil Code (Law No. 131 of 1948), as amended. The courts of [Governorate / the jurisdiction where the unit is located], Arab Republic of Egypt, shall have exclusive jurisdiction over any dispute arising herefrom, unless the parties agree in writing to arbitration under the Egyptian Arbitration Law (Law No. 27 of 1994). The parties agree that the venue for dispute resolution is [CITY], Egypt. This agreement may be executed in Arabic and English; in case of conflict, the [Arabic / English] version shall prevail.',
    templateSet: 'eg_en',
  },
  {
    title: 'Registration & Taxes', autoKey: '', locked: false, required: false, order: 16,
    text: 'This lease may be registered and notarized in accordance with the procedures prescribed under Egyptian law. Each party bears the taxes and fees legally imposed upon him/her/it.',
    templateSet: 'eg_en',
  },
];

const SETS: { key: TemplateSet | 'all'; label: string }[] = [
  { key: 'all', label: 'allSetsL' },
  { key: 'standard', label: 'setStandardL' },
  { key: 'eg_ar_en', label: 'setEgBilingualL' },
  { key: 'eg_en', label: 'setEgEnglishL' },
];

export function ClausesTab() {
  const { clauseTemplates, refresh } = useDataStore();
  const [editing, setEditing] = useState<ClauseTemplate | 'new' | null>(null);
  const [setFilter, setSetFilter] = useState<TemplateSet | 'all'>('all');

  const clauses = clauseTemplates
    .slice()
    .sort((a, b) => (setOf(a) === setOf(b) ? (a.order || 0) - (b.order || 0) : setOf(a).localeCompare(setOf(b))));
  const visible = setFilter === 'all' ? clauses : clauses.filter((c) => setOf(c) === setFilter);

  const loadSet = async (set: TemplateSet) => {
    const templates = set === 'standard' ? DEFAULT_CLAUSES : set === 'eg_ar_en' ? EG_BILINGUAL : EG_ENGLISH;
    try {
      for (const d of templates) {
        if (!clauseTemplates.some((c) => c.title === d.title && setOf(c) === set)) {
          await fsAdd('contract_clauses', { ...d } as Record<string, unknown>);
        }
      }
      toast(t('clauseSetLoaded'), 'success');
      refresh('contract_clauses');
    } catch (e) {
      toast('Failed: ' + (e as Error).message, 'error');
    }
  };

  return (
    <div className="bg-surface border border-line rounded-lg shadow-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="font-bold text-[14px]">
          {t('contractClausesT')} ({visible.length})
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" icon={<Sparkles size={14} />} onClick={() => loadSet('standard')}>
            {t('loadDefaults')}
          </Button>
          <Button variant="secondary" size="sm" icon={<Languages size={14} />} onClick={() => loadSet('eg_ar_en')}>
            {t('loadEgBilingual')}
          </Button>
          <Button variant="secondary" size="sm" icon={<FileText size={14} />} onClick={() => loadSet('eg_en')}>
            {t('loadEgEnglish')}
          </Button>
          <Button variant="primary" size="sm" icon={<Plus size={14} />} onClick={() => setEditing('new')}>
            {t('addClause')}
          </Button>
        </div>
      </div>

      {/* mode / template-set selector */}
      <div className="flex flex-wrap items-center gap-1.5 mb-3">
        <span className="text-[11.5px] font-semibold text-ink2 me-1">{t('templateSetL')}:</span>
        {SETS.map((s) => (
          <button
            key={s.key}
            onClick={() => setSetFilter(s.key)}
            className={`px-3 h-7 rounded-full text-[11.5px] font-bold border transition-colors ${
              setFilter === s.key ? 'bg-accent text-white border-accent' : 'bg-surface text-ink2 border-line hover:text-ink'
            }`}
          >
            {t(s.label)}
          </button>
        ))}
      </div>
      <p className="text-[11.5px] text-ink3 mb-3">
        {t('modeAutoNote')} · {t('clauseLockedHint')} · {t('clauseRequiredHint')}
      </p>

      <TableWrap className="!max-h-none">
        <Table minWidth="900px">
          <thead>
            <tr>
              <Th center>{t('clauseOrder')}</Th>
              <Th>{t('clauseTitle')}</Th>
              <Th>{t('clauseSetCol')}</Th>
              <Th>{t('clauseText')}</Th>
              <Th center>{t('lockEditable')}</Th>
              <Th center>{t('reqOptional')}</Th>
              <Th width={80} center>{t('actions')}</Th>
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 ? (
              <tr>
                <Td colSpan={7}>
                  <div className="py-8 text-center text-[13px] text-ink2">{t('noClauses')}</div>
                </Td>
              </tr>
            ) : (
              visible.map((cl) => (
                <tr key={cl.id}>
                  <Td center mono>{cl.order || 0}</Td>
                  <Td><b>{cl.title}</b></Td>
                  <Td>
                    <Badge tone={setOf(cl) === 'eg_ar_en' ? 'amber' : setOf(cl) === 'eg_en' ? 'blue' : 'gray'}>
                      {setOf(cl) === 'standard' ? t('setStandardL') : setOf(cl) === 'eg_ar_en' ? t('setEgBilingualL') : t('setEgEnglishL')}
                    </Badge>
                  </Td>
                  <Td>
                    <div dir="auto" className="text-[12px] text-ink2 max-w-80 truncate">{(cl.text || '').slice(0, 90)}{(cl.text || '').length > 90 ? '…' : ''}</div>
                  </Td>
                  <Td center>{cl.locked ? <Badge tone="orange">{t('locked')}</Badge> : <Badge tone="green">{t('editable')}</Badge>}</Td>
                  <Td center>{cl.required ? <Badge tone="indigo">{t('requiredC')}</Badge> : <Badge>{t('optionalC')}</Badge>}</Td>
                  <Td>
                    <div className="flex items-center justify-center gap-0.5">
                      <IconBtn title={t('edit')} onClick={() => setEditing(cl)}>
                        <Pencil size={15} />
                      </IconBtn>
                      <IconBtn
                        title={t('del')}
                        danger
                        onClick={async () => {
                          const ok = await confirmDialog(t('clauseDeleteQ'), true);
                          if (!ok) return;
                          try {
                            await fsDelete('contract_clauses', cl.id!);
                            toast(t('clauseDeletedL'), 'success');
                            refresh('contract_clauses');
                          } catch (e) {
                            toast('Failed: ' + (e as Error).message, 'error');
                          }
                        }}
                      >
                        <Trash2 size={15} />
                      </IconBtn>
                    </div>
                  </Td>
                </tr>
              ))
            )}
          </tbody>
        </Table>
      </TableWrap>

      {editing && (
        <ClauseModal
          key={editing === 'new' ? 'new' : editing.id}
          editing={editing}
          count={clauses.length}
          defaultSet={setFilter === 'all' ? 'standard' : setFilter}
          onClose={() => setEditing(null)}
          onSaved={() => refresh('contract_clauses')}
        />
      )}
    </div>
  );
}

function setOf(cl: ClauseTemplate): TemplateSet {
  return cl.templateSet || 'standard';
}

function ClauseModal({
  editing,
  count,
  defaultSet,
  onClose,
  onSaved,
}: {
  editing: ClauseTemplate | 'new';
  count: number;
  defaultSet: TemplateSet;
  onClose: () => void;
  onSaved: () => void;
}) {
  const isNew = editing === 'new';
  const cl = isNew ? null : editing;
  const [title, setTitle] = useState(cl?.title || '');
  const [order, setOrder] = useState(String(cl?.order ?? count + 1));
  const [text, setText] = useState(cl?.text || '');
  const [locked, setLocked] = useState(!!cl?.locked);
  const [required, setRequired] = useState(cl?.required ?? true);
  const [autoKey, setAutoKey] = useState(cl?.autoKey || '');
  const [templateSet, setTemplateSet] = useState<TemplateSet>(cl ? setOf(cl) : defaultSet);

  const save = async () => {
    if (!title.trim()) {
      toast(t('clientNameReq'), 'error');
      return;
    }
    const data: Record<string, unknown> = {
      title: title.trim(),
      text: text.trim(),
      order: Number(order) || 0,
      locked,
      required,
      autoKey,
      templateSet,
    };
    try {
      if (cl) {
        await fsUpdate('contract_clauses', cl.id!, data);
        toast(t('clauseUpdatedL'), 'success');
      } else {
        await fsAdd('contract_clauses', data);
        toast(t('clauseSavedL'), 'success');
      }
      onSaved();
      onClose();
    } catch (e) {
      toast('Save failed: ' + (e as Error).message, 'error');
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={cl ? t('edit') : t('addClause')}
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button variant="primary" size="sm" onClick={save}>
            {t('save')}
          </Button>
        </>
      }
    >
      <FormRow>
        <Field label={`${t('clauseTitle')} *`}>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Maintenance" />
        </Field>
        <Field label={t('clauseOrder')}>
          <Input type="number" min="1" value={order} onChange={(e) => setOrder(e.target.value)} />
        </Field>
      </FormRow>
      <Field label={`${t('clauseText')} (auto for locked · bilingual = Arabic + English lines)`}>
        <Textarea dir="auto" value={text} onChange={(e) => setText(e.target.value)} className="!min-h-[120px]" />
      </Field>
      <FormRow cols={2}>
        <Field label={t('templateSet')}>
          <Select value={templateSet} onChange={(e) => setTemplateSet(e.target.value as TemplateSet)}>
            <option value="standard">{t('setStandardL')}</option>
            <option value="eg_ar_en">{t('setEgBilingualL')}</option>
            <option value="eg_en">{t('setEgEnglishL')}</option>
          </Select>
        </Field>
        <Field label="Auto-fill key (locked clauses)">
          <Select value={autoKey} onChange={(e) => setAutoKey(e.target.value)}>
            <option value="">—</option>
            <option value="parties">Parties / الأطراف</option>
            <option value="unit">Unit MB1-2-15 / الوحدة</option>
            <option value="duration">Duration / المدة</option>
            <option value="rent">Rent / الإيجار</option>
            <option value="deposit">Deposit / التأمين</option>
            <option value="payment_day">Payment Day / يوم السداد</option>
          </Select>
        </Field>
      </FormRow>
      <FormRow>
        <div className="pt-7">
          <Checkbox label={t('locked')} checked={locked} onChange={setLocked} />
        </div>
        <div className="pt-7">
          <Checkbox label={t('requiredC')} checked={required} onChange={setRequired} />
        </div>
      </FormRow>
    </Modal>
  );
}
