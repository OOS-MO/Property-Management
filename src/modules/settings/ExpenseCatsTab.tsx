import React, { useState } from 'react';
import { Plus, Pencil, Trash2, Sparkles } from 'lucide-react';
import { useDataStore } from '../../store/data';
import { useLangStore, t } from '../../lib/i18n';
import { toast } from '../../store/toast';
import { fmtMoney } from '../../lib/format';
import { fsAdd, fsUpdate } from '../../services/firestore';
import { confirmDialog } from '../../components/ui/Confirm';
import { Badge } from '../../components/ui/feedback';
import { Button, Checkbox, Field, FormRow, Input, Select } from '../../components/ui/primitives';
import { IconBtn, Table, TableWrap, Td, Th } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import type { ExpenseCategory } from '../../types/models';

const DEFAULTS: Omit<ExpenseCategory, 'id'>[] = [
  { nameEn: 'Cleaning', nameAr: 'تنظيف', kind: 'per_stay', defaultAmount: 0, needsReceipt: false, approvalAbove: 0 },
  { nameEn: 'Maintenance', nameAr: 'صيانة', kind: 'incident', defaultAmount: 0, needsReceipt: true, approvalAbove: 2000 },
  { nameEn: 'Utilities', nameAr: 'مرافق', kind: 'monthly', defaultAmount: 0, needsReceipt: true, approvalAbove: 0 },
  { nameEn: 'Repairs', nameAr: 'إصلاحات', kind: 'incident', defaultAmount: 0, needsReceipt: true, approvalAbove: 2000 },
  { nameEn: 'Internet / WiFi', nameAr: 'إنترنت', kind: 'monthly', defaultAmount: 0, needsReceipt: false, approvalAbove: 0 },
  { nameEn: 'Marketing', nameAr: 'تسويق', kind: 'incident', defaultAmount: 0, needsReceipt: false, approvalAbove: 0 },
  { nameEn: 'Salaries', nameAr: 'رواتب', kind: 'monthly', defaultAmount: 0, needsReceipt: false, approvalAbove: 0 },
  { nameEn: 'Other', nameAr: 'أخرى', kind: 'incident', defaultAmount: 0, needsReceipt: false, approvalAbove: 0 },
];

export function ExpenseCatsTab() {
  const { expenseCategories, refresh } = useDataStore();
  const [editing, setEditing] = useState<ExpenseCategory | 'new' | null>(null);

  const cats = expenseCategories.slice().sort((a, b) => String(a.nameEn).localeCompare(String(b.nameEn)));
  const kindLbl = (k?: string) => (k === 'per_stay' ? t('perStay') : k === 'monthly' ? t('perMonth') : t('perIncident'));

  const loadDefaults = async () => {
    try {
      for (const d of DEFAULTS) {
        if (!expenseCategories.some((c) => c.nameEn === d.nameEn)) {
          await fsAdd('expense_categories', d as Record<string, unknown>);
        }
      }
      toast(t('catSavedL'), 'success');
      refresh('expense_categories');
    } catch (e) {
      toast('Failed: ' + (e as Error).message, 'error');
    }
  };

  return (
    <div className="bg-surface border border-line rounded-lg shadow-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div className="font-bold text-[14px]">
          {t('expenseCatsT')} ({cats.length})
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" icon={<Sparkles size={14} />} onClick={loadDefaults}>
            {t('loadDefaults')}
          </Button>
          <Button variant="primary" size="sm" icon={<Plus size={14} />} onClick={() => setEditing('new')}>
            {t('add')}
          </Button>
        </div>
      </div>
      <p className="text-[12px] text-ink3 mb-3">{t('noExpenseCats')}</p>

      <TableWrap className="!max-h-none">
        <Table minWidth="860px">
          <thead>
            <tr>
              <Th>{t('nameEn')}</Th>
              <Th>{t('nameAr')}</Th>
              <Th>{t('kind')}</Th>
              <Th right>{t('defaultAmountL')}</Th>
              <Th center>{t('needsReceipt')}</Th>
              <Th right>{t('needsApprovalAbove')}</Th>
              <Th>{t('status')}</Th>
              <Th width={80} center>{t('actions')}</Th>
            </tr>
          </thead>
          <tbody>
            {cats.length === 0 ? (
              <tr>
                <Td colSpan={8}>
                  <div className="py-8 text-center text-[13px] text-ink2">{t('noExpenseCats')}</div>
                </Td>
              </tr>
            ) : (
              cats.map((cat) => (
                <tr key={cat.id} className={cat.status === 'inactive' ? 'opacity-50' : ''}>
                  <Td><b>{cat.nameEn}</b></Td>
                  <Td>{cat.nameAr || '—'}</Td>
                  <Td><Badge tone="cyan">{kindLbl(cat.kind)}</Badge></Td>
                  <Td right mono>{cat.defaultAmount ? fmtMoney(cat.defaultAmount) : '—'}</Td>
                  <Td center>{cat.needsReceipt ? '✓' : '—'}</Td>
                  <Td right mono>{cat.approvalAbove ? fmtMoney(cat.approvalAbove) : '—'}</Td>
                  <Td>{cat.status === 'inactive' ? <Badge>{t('inactive')}</Badge> : <Badge tone="green">{t('active')}</Badge>}</Td>
                  <Td>
                    <div className="flex items-center justify-center gap-0.5">
                      <IconBtn title={t('edit')} onClick={() => setEditing(cat)}>
                        <Pencil size={15} />
                      </IconBtn>
                      <IconBtn
                        title={t('del')}
                        danger
                        onClick={async () => {
                          const ok = await confirmDialog(t('catDeleteQ'), true);
                          if (!ok) return;
                          try {
                            await fsUpdate('expense_categories', cat.id, { status: 'inactive' });
                            toast(t('catDeletedL'), 'success');
                            refresh('expense_categories');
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
        <CatModal
          key={editing === 'new' ? 'new' : editing.id}
          editing={editing}
          onClose={() => setEditing(null)}
          onSaved={() => refresh('expense_categories')}
        />
      )}
    </div>
  );
}

function CatModal({ editing, onClose, onSaved }: { editing: ExpenseCategory | 'new'; onClose: () => void; onSaved: () => void }) {
  const isNew = editing === 'new';
  const cat = isNew ? null : editing;
  const [nameEn, setNameEn] = useState(cat?.nameEn || '');
  const [nameAr, setNameAr] = useState(cat?.nameAr || '');
  const [kind, setKind] = useState<NonNullable<ExpenseCategory['kind']>>(cat?.kind || 'per_stay');
  const [amount, setAmount] = useState(String(cat?.defaultAmount || 0));
  const [approval, setApproval] = useState(String(cat?.approvalAbove || 0));
  const [needsReceipt, setNeedsReceipt] = useState(!!cat?.needsReceipt);

  const save = async () => {
    if (!nameEn.trim() || !nameAr.trim()) {
      toast(t('clientNameReq'), 'error');
      return;
    }
    const data: Record<string, unknown> = {
      nameEn: nameEn.trim(),
      nameAr: nameAr.trim(),
      kind,
      defaultPayer: '', // moved to the Record Expense form (kept for Firestore shape)
      defaultAmount: Number(amount) || 0,
      approvalAbove: Number(approval) || 0,
      needsReceipt,
      status: 'active',
    };
    try {
      if (cat) {
        await fsUpdate('expense_categories', cat.id, data);
        toast(t('catUpdatedL'), 'success');
      } else {
        await fsAdd('expense_categories', data);
        toast(t('catSavedL'), 'success');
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
      title={cat ? t('edit') : t('add')}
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
        <Field label={`${t('nameEn')} *`}>
          <Input value={nameEn} onChange={(e) => setNameEn(e.target.value)} placeholder="Cleaning" />
        </Field>
        <Field label={`${t('nameAr')} *`}>
          <Input value={nameAr} onChange={(e) => setNameAr(e.target.value)} placeholder="تنظيف" />
        </Field>
      </FormRow>
      <FormRow>
        <Field label={t('kind')}>
          <Select value={kind} onChange={(e) => setKind(e.target.value as NonNullable<ExpenseCategory['kind']>)}>
            <option value="per_stay">{t('perStay')}</option>
            <option value="monthly">{t('perMonth')}</option>
            <option value="incident">{t('perIncident')}</option>
          </Select>
        </Field>
        <Field label={t('defaultAmountL')}>
          <Input type="number" step="0.01" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>
      </FormRow>
      <FormRow>
        <Field label={t('needsApprovalAbove')}>
          <Input type="number" step="0.01" min="0" value={approval} onChange={(e) => setApproval(e.target.value)} />
        </Field>
      </FormRow>
      <div className="mt-2">
        <Checkbox label={t('needsReceipt')} checked={needsReceipt} onChange={setNeedsReceipt} />
      </div>
    </Modal>
  );
}
