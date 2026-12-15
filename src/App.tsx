import { useEffect, useState } from 'react';
import { Navigate, Route, Routes, useNavigate, useParams } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { Toaster } from './components/ui/feedback';
import { ConfirmHost } from './components/ui/Confirm';
import { useAuthStore, firstAllowedPage } from './store/auth';
import { useDataStore } from './store/data';
import { useSettingsStore } from './store/settings';
import { useLangStore, applyDocumentLang, t } from './lib/i18n';
import { isLocalMode } from './firebase/client';
import { BRAND_LINE1, BRAND_LINE2, brandLines } from './lib/brand';

import { LoginScreen } from './modules/auth/LoginScreen';
import { UnitsPage } from './modules/units/UnitsPage';
import { AgreementsPage } from './modules/agreements/AgreementsPage';
import { ContractsPage } from './modules/contracts/ContractsPage';
import { PaymentsPage } from './modules/payments/PaymentsPage';
import { OwnerStatementPage } from './modules/statements/OwnerStatementPage';
import { TenantStatementPage } from './modules/statements/TenantStatementPage';
import { SettingsPage } from './modules/settings/SettingsPage';
import { DashboardPage } from './modules/dashboard/DashboardPage';
import { ClientsPage } from './modules/clients/ClientsPage';
import { TimelinePage } from './modules/grid/TimelinePage';
import { AgingPage } from './modules/aging/AgingPage';
import './services/audit'; // registers the automatic audit-trail hook
import { ReportsPage } from './modules/reports/ReportsPage';
import { OwnerPortalPage } from './modules/portal/OwnerPortalPage';
import { portalTokenFromHash } from './lib/portal';

export default function App() {
  const { currentUser, authChecked, bootstrap } = useAuthStore();
  // read-only owner portal — public link, works with the hash route on static hosts
  const [portalToken, setPortalToken] = useState<string | null>(() => portalTokenFromHash(window.location.hash));
  const lang = useLangStore((s) => s.lang);
  const loadAll = useDataStore((s) => s.loadAll);
  const loadUsers = useDataStore((s) => s.loadUsers);
  const subscribeSettings = useSettingsStore((s) => s.subscribe);
  const settingsCompany = useSettingsStore((s) => (s.settings as { company?: string }).company);
  const settingsTagline = useSettingsStore((s) => (s.settings as { tagline?: string }).tagline);

  useEffect(() => {
    applyDocumentLang(lang);
  }, [lang]);

  // browser title follows the stacked brand (or the company name overridden in Settings)
  useEffect(() => {
    const [line1, line2] = brandLines({ company: settingsCompany, tagline: settingsTagline });
    document.title = `${line1} — ${line2}`;
  }, [settingsCompany, settingsTagline]);

  useEffect(() => {
    const unsub = bootstrap();
    return () => unsub();
  }, [bootstrap]);

  useEffect(() => {
    const onHash = () => setPortalToken(portalTokenFromHash(window.location.hash));
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    if (currentUser) {
      loadAll();
      loadUsers();
      const unsub = subscribeSettings();
      return () => {
        unsub();
      };
    }
  }, [currentUser, loadAll, loadUsers, subscribeSettings]);

  if (portalToken) {
    return <OwnerPortalPage token={portalToken} />;
  }

  if (!authChecked) {
    return <BootScreen />;
  }

  if (!currentUser) {
    return (
      <>
        <LoginScreen />
        <Toaster />
        <ConfirmHost />
      </>
    );
  }

  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route path="/" element={<Navigate to={firstAllowedPage()} replace />} />
        <Route path="/dashboard" element={<Guard page="dashboard"><DashboardPage /></Guard>} />
        <Route path="/grid" element={<Guard page="grid"><TimelinePage /></Guard>} />
        <Route path="/clients" element={<Guard page="clients"><ClientsPage /></Guard>} />
        <Route path="/aging" element={<Guard page="aging"><AgingPage /></Guard>} />
        <Route path="/reports" element={<Guard page="reports"><ReportsPage /></Guard>} />
        <Route path="/units" element={<Guard page="units"><UnitsPage /></Guard>} />
        <Route path="/owner_agreements" element={<Guard page="owner_agreements"><AgreementsPage /></Guard>} />
        <Route path="/contracts" element={<Guard page="contracts"><ContractsPage /></Guard>} />
        <Route path="/payments" element={<Guard page="payments"><PaymentsPage /></Guard>} />
        <Route path="/owner_statement" element={<Guard page="owner_statement"><OwnerStatementPage /></Guard>} />
        <Route path="/tenant_statement" element={<Guard page="tenant_statement"><TenantStatementPage /></Guard>} />
        <Route path="/settings" element={<Guard page="settings"><SettingsPage /></Guard>} />
        <Route path="*" element={<Navigate to={firstAllowedPage()} replace />} />
      </Route>
      <Route path="/login" element={<Navigate to={firstAllowedPage()} replace />} />
      <Route path="/owner-portal/:token" element={<OwnerPortalRoute />} />
    </Routes>
  );
}

function OwnerPortalRoute() {
  const { token } = useParams();
  return <OwnerPortalPage token={token || ''} />;
}

function Guard({ page, children }: { page: string; children: JSX.Element }) {
  const hasPerm = useAuthStore((s) => s.hasPerm);
  const navigate = useNavigate();
  useEffect(() => {
    if (!hasPerm(page)) navigate('/' + firstAllowedPage(), { replace: true });
  }, [page, hasPerm, navigate]);
  if (!hasPerm(page)) return null;
  return (
    <>
      {children}
      <Toaster />
      <ConfirmHost />
    </>
  );
}

function BootScreen() {
  return (
    <div className="min-h-screen grid place-items-center bg-bg">
      <div className="flex flex-col items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-accent grid place-items-center text-white font-extrabold">OOS</div>
        <div className="flex flex-col items-center leading-none">
          <span className="text-[13px] font-bold text-ink">{BRAND_LINE1}</span>
          <span className="text-[11px] text-ink2 mt-0.5">{BRAND_LINE2}</span>
        </div>
        <div className="text-[13px] text-ink2">{isLocalMode ? t('localMode') : t('connecting')}</div>
      </div>
    </div>
  );
}
