import React, { useState } from 'react';
import { useSettingsStore } from '../../store/settings';
import { t } from '../../lib/i18n';
import { toast } from '../../store/toast';
import { Button, Input } from '../../components/ui/primitives';

/* Banks / Payment methods — simple editable lists (kept from rental.html) */

function ListEditor({ title, hint, items, onAdd, addLabel }: { title: string; hint: string; items: string[]; onAdd: (list: string[]) => Promise<void>; addLabel: string }) {
  const [list, setList] = useState<string[]>(items);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      await onAdd(list.filter(Boolean));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-surface border border-line rounded-lg shadow-card p-5">
      <div className="font-bold text-[14px] mb-1">{title}</div>
      <p className="text-[12px] text-ink3 mb-3">{hint}</p>
      <div className="flex flex-col gap-2 max-w-md">
        {list.map((b, i) => (
          <div key={i} className="flex gap-2">
            <Input
              value={b}
              placeholder="—"
              onChange={(e) => setList((prev) => prev.map((x, ix) => (ix === i ? e.target.value : x)))}
            />
            <Button variant="danger" size="sm" onClick={() => setList((prev) => prev.filter((_, ix) => ix !== i))}>
              ✕
            </Button>
          </div>
        ))}
      </div>
      <Button variant="secondary" size="sm" className="mt-3" onClick={() => setList((prev) => [...prev, ''])}>
        {addLabel}
      </Button>
      <div className="mt-5">
        <Button variant="primary" disabled={saving} onClick={save}>
          {t('save')}
        </Button>
      </div>
    </div>
  );
}

export function BanksTab() {
  const { settings, saveSettings } = useSettingsStore();
  return (
    <ListEditor
      title={t('bankNames')}
      hint={t('bankHint')}
      items={settings.bankNames || []}
      addLabel={t('addBank')}
      onAdd={async (list) => {
        try {
          await saveSettings({ bankNames: list });
          toast(t('banksSaved'), 'success');
        } catch (e) {
          toast('Save failed: ' + (e as Error).message, 'error');
        }
      }}
    />
  );
}

export function MethodsTab() {
  const { settings, saveSettings } = useSettingsStore();
  return (
    <ListEditor
      title={t('paymentMethodsT')}
      hint={t('pmHint')}
      items={settings.paymentMethods || []}
      addLabel={t('addMethod')}
      onAdd={async (list) => {
        try {
          await saveSettings({ paymentMethods: list });
          toast(t('methodsSaved'), 'success');
        } catch (e) {
          toast('Save failed: ' + (e as Error).message, 'error');
        }
      }}
    />
  );
}
