import React, { useState } from 'react';
import { useSettingsStore } from '../../store/settings';
import { useLangStore, t } from '../../lib/i18n';
import { BRAND_LINE1, BRAND_LINE2 } from '../../lib/brand';
import { toast } from '../../store/toast';
import { Button, Divider, Field, FormRow, Input, Textarea } from '../../components/ui/primitives';

export function CompanyTab() {
  const { settings, saveSettings, clearLogo } = useSettingsStore();
  const lang = useLangStore((s) => s.lang);

  const [company, setCompany] = useState(settings.company || BRAND_LINE1);
  const [tagline, setTagline] = useState(settings.tagline || BRAND_LINE2);
  const [phone, setPhone] = useState(settings.phone || '');
  const [email, setEmail] = useState(settings.email || '');
  const [address, setAddress] = useState(settings.address || '');
  const [commShort, setCommShort] = useState(String(settings.defaultCommissionShort ?? 20));
  const [commLong, setCommLong] = useState(String(settings.defaultCommissionLong ?? 10));
  const [maxExpense, setMaxExpense] = useState(String(settings.maxExpenseWithoutApproval ?? 2000));

  const save = async () => {
    try {
      await saveSettings({
        company: company.trim() || BRAND_LINE1,
        tagline: tagline.trim(),
        phone: phone.trim(),
        email: email.trim(),
        address: address.trim(),
        defaultCommissionShort: Number(commShort) || 0,
        defaultCommissionLong: Number(commLong) || 0,
        maxExpenseWithoutApproval: Number(maxExpense) || 0,
      });
      toast(t('companySaved'), 'success');
    } catch (e) {
      toast('Save failed: ' + (e as Error).message, 'error');
    }
  };

  const onLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 500 * 1024) {
      toast(t('logoTooBig'), 'error');
      return;
    }
    const dataUrl = await new Promise<string>((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(r.result as string);
      r.onerror = () => rej(r.error);
      r.readAsDataURL(f);
    });
    try {
      await saveSettings({ logo: dataUrl });
      toast(t('logoUploaded'), 'success');
    } catch (err) {
      toast('Upload failed: ' + (err as Error).message, 'error');
    }
  };

  return (
    <div className="bg-surface border border-line rounded-lg shadow-card p-5">
      <div className="font-bold text-[14px] mb-4">{t('companyInfo')}</div>
      <FormRow>
        <Field label={t('companyName')}>
          <Input value={company} onChange={(e) => setCompany(e.target.value)} />
        </Field>
        <Field label={t('taglineS')}>
          <Input value={tagline} onChange={(e) => setTagline(e.target.value)} placeholder="Property Management Office" />
        </Field>
      </FormRow>
      <FormRow>
        <Field label={t('phoneS')}>
          <Input type="tel" dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+20 …" />
        </Field>
        <Field label={t('emailS')}>
          <Input type="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
      </FormRow>
      <Field label={t('addressS')}>
        <Textarea value={address} onChange={(e) => setAddress(e.target.value)} />
      </Field>

      <Divider />

      <div className="font-bold text-[13.5px] mb-3">{t('defaultCommissionS')} · {t('maxExpenseSetting')}</div>
      <FormRow cols={3}>
        <Field label={t('commissionShortL')}>
          <Input type="number" step="0.1" min="0" max="100" value={commShort} onChange={(e) => setCommShort(e.target.value)} />
        </Field>
        <Field label={t('commissionLongL')}>
          <Input type="number" step="0.1" min="0" max="100" value={commLong} onChange={(e) => setCommLong(e.target.value)} />
        </Field>
        <Field label={t('maxExpenseSetting')}>
          <Input type="number" step="0.01" min="0" value={maxExpense} onChange={(e) => setMaxExpense(e.target.value)} />
        </Field>
      </FormRow>
      <p className="text-[12px] text-ink3 mb-4">
        {t('defaultCommissionHint')} · {t('maxExpenseHint')}
      </p>

      <Divider />

      <div className="font-bold text-[13.5px] mb-3">{t('logoT')}</div>
      <div className="flex flex-wrap gap-5 items-start">
        <div className="w-36 h-24 border border-line rounded-lg grid place-items-center bg-surface2 overflow-hidden">
          {settings.logo ? <img src={settings.logo} alt="logo" className="max-h-20 max-w-32 object-contain" /> : <span className="text-[11px] text-ink3">{t('noLogo')}</span>}
        </div>
        <div className="flex-1 min-w-60">
          <p className="text-[12px] text-ink3 mb-2">{t('logoHint')}</p>
          <input type="file" accept="image/*" onChange={onLogo} className="text-[12px]" />
          {settings.logo && (
            <Button
              variant="danger"
              size="sm"
              className="mt-3"
              onClick={async () => {
                try {
                  await clearLogo();
                  toast(t('logoRemoved'), 'success');
                } catch (e) {
                  toast('Failed: ' + (e as Error).message, 'error');
                }
              }}
            >
              {t('removeWebhook')} {t('logoT')}
            </Button>
          )}
        </div>
      </div>

      <div className="flex justify-end mt-5">
        <Button variant="primary" onClick={save}>
          {t('saveCompanyInfo')}
        </Button>
      </div>
      <span className="hidden">{lang}</span>
    </div>
  );
}
