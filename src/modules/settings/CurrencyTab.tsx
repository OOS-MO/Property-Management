import React, { useState } from 'react';
import { useSettingsStore } from '../../store/settings';
import { t } from '../../lib/i18n';
import { toast } from '../../store/toast';
import { Button, Divider, Field, FormRow, Input, Select } from '../../components/ui/primitives';

export function CurrencyTab() {
  const { settings, saveSettings } = useSettingsStore();
  const currencies = settings.currencies?.length ? settings.currencies : ['EGP'];
  const [currency, setCurrency] = useState(settings.currency || 'EGP');
  const [rate, setRate] = useState(String(settings.exchangeRate ?? 1));
  const [list, setList] = useState<string[]>(currencies);

  const save = async () => {
    try {
      await saveSettings({
        currency,
        exchangeRate: Number(rate) || 1,
        currencies: list.length ? list : ['EGP'],
      });
      toast(t('currencySaved'), 'success');
    } catch (e) {
      toast('Save failed: ' + (e as Error).message, 'error');
    }
  };

  return (
    <div className="bg-surface border border-line rounded-lg shadow-card p-5">
      <div className="font-bold text-[14px] mb-4">{t('currencyRates')}</div>
      <FormRow>
        <Field label={t('currencyPrimary')}>
          <Select value={currency} onChange={(e) => setCurrency(e.target.value)}>
            {(list.length ? list : ['EGP']).map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('exchangeRate')}>
          <Input type="number" step="0.0001" min="0" value={rate} onChange={(e) => setRate(e.target.value)} />
        </Field>
      </FormRow>
      <p className="text-[12px] text-ink3 mb-3">EGP — {t('currencyPrimary')}</p>
      <Divider />
      <div className="font-bold text-[13.5px] mb-3">{t('availableCurrencies')}</div>
      <div className="flex flex-col gap-2">
        {list.map((c, i) => (
          <div key={i} className="flex gap-2">
            <Input
              value={c}
              onChange={(e) => setList((prev) => prev.map((x, ix) => (ix === i ? e.target.value : x)))}
            />
            <Button variant="danger" size="sm" onClick={() => setList((prev) => prev.filter((_, ix) => ix !== i))}>
              ✕
            </Button>
          </div>
        ))}
      </div>
      <Button variant="secondary" size="sm" className="mt-3" onClick={() => setList((prev) => [...prev, ''])}>
        {t('addCurrency')}
      </Button>
      <div className="flex justify-end mt-5">
        <Button variant="primary" onClick={save}>
          {t('save')}
        </Button>
      </div>
    </div>
  );
}
