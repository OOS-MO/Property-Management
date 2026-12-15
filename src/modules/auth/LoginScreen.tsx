import React, { useState } from 'react';
import { Building2, Loader2 } from 'lucide-react';
import { BRAND_LINE1, BRAND_LINE2 } from '../../lib/brand';
import { useAuthStore } from '../../store/auth';
import { isLocalMode } from '../../firebase/client';
import { useLangStore, t } from '../../lib/i18n';
import { Button, Field, Input } from '../../components/ui/primitives';

export function LoginScreen() {
  const { login, statusText } = useAuthStore();
  const { lang, setLang } = useLangStore();
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!username.trim() || !password) {
      setError(t('enterUserPass'));
      return;
    }
    setBusy(true);
    setError('');
    try {
      await login(username, password);
    } catch (err) {
      const key = err instanceof Error ? err.message : 'loginError';
      setError(t(key) !== key ? t(key) : t('loginError') + (err instanceof Error && !['wrongCredentials','enterUserPass','profileNotFound','adminExistsMismatch'].includes(err.message) ? err.message : ''));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="min-h-screen grid place-items-center p-4"
      style={{
        background:
          'radial-gradient(ellipse at 15% 20%, rgba(91,95,199,.10) 0%, transparent 50%), radial-gradient(ellipse at 85% 80%, rgba(14,127,174,.07) 0%, transparent 50%), var(--bg)',
      }}
    >
      <div className="w-full max-w-sm bg-surface border border-line rounded-lg shadow-pop p-8">
        <div className="flex flex-col items-center gap-2 mb-7">
          <div className="w-14 h-14 rounded-2xl bg-accent grid place-items-center text-white">
            <Building2 size={26} />
          </div>
          <h1 className="text-[20px] font-extrabold text-ink leading-none">{BRAND_LINE1}</h1>
          <p className="text-[12.5px] font-semibold text-ink2 tracking-[0.14em] uppercase">{BRAND_LINE2}</p>
        </div>

        <form onSubmit={submit} className="flex flex-col gap-4">
          <Field label={t('username')} required>
            <Input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" />
          </Field>
          <Field label={t('password')} required>
            <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" placeholder="—" />
          </Field>

          <Button type="submit" variant="primary" disabled={busy} icon={busy ? <Loader2 size={15} className="animate-spin" /> : undefined}>
            {busy ? t('connecting') : t('signIn')}
          </Button>

          {error && <div className="text-[12.5px] font-semibold text-red text-center">{error}</div>}

          <div className="flex items-center justify-center gap-2 text-[11px] text-ink3">
            <span>{isLocalMode ? t('localMode') : statusText === 'connecting' ? t('connecting') : t('cloudConnected')}</span>
          </div>

          {isLocalMode && (
            <p className="text-center text-[11px] text-ink3">
              {t('defaultAdmin')}: <span className="mono">admin</span> / <span className="mono">admin123</span>
            </p>
          )}

          <div className="flex justify-center gap-1.5 pt-1">
            <div className="flex rounded-full border border-line2 overflow-hidden text-[11.5px] font-bold">
              <button type="button" onClick={() => setLang('en')} className={`px-3 h-7 ${lang === 'en' ? 'bg-accent text-white' : 'bg-surface text-ink2'}`}>
                EN
              </button>
              <button type="button" onClick={() => setLang('ar')} className={`px-3 h-7 ${lang === 'ar' ? 'bg-accent text-white' : 'bg-surface text-ink2'}`}>
                عربي
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
