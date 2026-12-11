import React, { useEffect } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Building2, Handshake, FileText, Wallet, Landmark, UserRound, Settings as SettingsIcon, LogOut, Cloud, CloudOff, RefreshCw, LayoutDashboard, CalendarRange, Users, BarChart3, Database } from 'lucide-react';
import { useAuthStore } from '../../store/auth';
import { useDataStore } from '../../store/data';
import { useLangStore, t, applyDocumentLang } from '../../lib/i18n';
import { fmtDate, todayISO } from '../../lib/format';
import { useSettingsStore } from '../../store/settings';
import { isLocalMode } from '../../firebase/client';
import { brandLines } from '../../lib/brand';

const NAV = [
  { page: 'dashboard', icon: LayoutDashboard, labelKey: 'nav_dashboard', color: '#2F6FEB' },
  { page: 'grid', icon: CalendarRange, labelKey: 'nav_grid', color: '#16A34A' },
  { page: 'units', icon: Building2, labelKey: 'nav_units', color: '#F76B15' },
  { page: 'owner_agreements', icon: Handshake, labelKey: 'nav_owner_agreements', color: '#D4A017' },
  { page: 'contracts', icon: FileText, labelKey: 'nav_contracts', color: '#4F53B8' },
  { page: 'clients', icon: Users, labelKey: 'nav_clients', color: '#0EA5A4' },
  { page: 'payments', icon: Wallet, labelKey: 'nav_payments', color: '#D23B8E' },
  { page: 'owner_statement', icon: Landmark, labelKey: 'nav_owner_statement', color: '#7C3AED' },
  { page: 'tenant_statement', icon: UserRound, labelKey: 'nav_tenant_statement', color: '#0E7FAE' },
  { page: 'reports', icon: BarChart3, labelKey: 'nav_reports', color: '#E5484D' },
  { page: 'settings', icon: SettingsIcon, labelKey: 'nav_settings', color: '#64748B' },
];
/* Aging Report moved INSIDE the Reports tab (sidebar link removed) */

export function AppShell() {
  const { currentUser, logout, hasPerm } = useAuthStore();
  const sync = useDataStore((s) => s.sync);
  const settings = useSettingsStore((s) => s.settings);
  const { lang, setLang } = useLangStore();
  const navigate = useNavigate();

  useEffect(() => {
    applyDocumentLang(lang);
  }, [lang]);

  const visible = NAV.filter((n) => hasPerm(n.page));

  return (
    <div className="min-h-screen flex flex-col">
      {/* Topbar */}
      <header className="sticky top-0 z-40 bg-surface border-b border-line px-4 sm:px-6 h-14 flex items-center justify-between gap-3 print:hidden">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-accent grid place-items-center text-white shrink-0">
            <Building2 size={17} />
          </div>
          {/* stacked two-line brand: OOS / Property Management */}
          <span className="flex flex-col leading-none whitespace-nowrap">
            <span className="font-extrabold text-[16px] tracking-wide">{brandLines(settings)[0]}</span>
            <span className="text-[10.5px] font-semibold text-ink2 tracking-[0.14em] uppercase mt-0.5">{brandLines(settings)[1]}</span>
          </span>
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          <span
            className={`inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-full border ${
              isLocalMode
                ? 'text-[#5B5FC7] bg-[#EFEFFD] border-[#D5D7F4]'
                : sync === 'live'
                ? 'text-[#137A43] bg-[#E8F8EF] border-[#BBE9CD]'
                : sync === 'offline'
                  ? 'text-[#C2373B] bg-[#FDECEC] border-[#F6C6C8]'
                  : 'text-amber bg-[#FDF4E0] border-[#F3E0B2]'
            }`}
            title={isLocalMode ? 'Saved in this browser' : sync}
          >
            {isLocalMode ? <Database size={12} /> : sync === 'live' ? <Cloud size={12} /> : sync === 'offline' ? <CloudOff size={12} /> : <RefreshCw size={12} className="animate-spin" />}
            <span className="hidden sm:inline">{isLocalMode ? 'LOCAL' : sync === 'live' ? 'LIVE' : sync === 'offline' ? 'OFFLINE' : 'SYNC'}</span>
          </span>
          <div className="flex rounded-full border border-line2 overflow-hidden text-[11.5px] font-bold">
            <button onClick={() => setLang('en')} className={`px-2.5 h-7 ${lang === 'en' ? 'bg-accent text-white' : 'bg-surface text-ink2'}`}>
              EN
            </button>
            <button onClick={() => setLang('ar')} className={`px-2.5 h-7 ${lang === 'ar' ? 'bg-accent text-white' : 'bg-surface text-ink2'}`}>
              عربي
            </button>
          </div>
          <span className={`hidden sm:inline-flex px-2.5 py-1 rounded-full text-[10.5px] font-bold border ${currentUser?.role === 'oos' ? 'bg-[#EFEFFD] text-[#4F53B8] border-[#D5D7F4]' : 'bg-[#EAF1FE] text-[#0067AC] border-[#C4D8FA]'}`}>
            {currentUser?.role === 'oos' ? 'OOS ADMIN' : 'USER'}
          </span>
          <span className="hidden md:inline text-[13px] font-semibold">{currentUser?.name || currentUser?.username}</span>
          <span className="num hidden lg:inline text-[12px] text-ink2">{fmtDate(todayISO(), true)}</span>
          <button
            onClick={async () => {
              await logout();
              navigate('/login', { replace: true });
            }}
            className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-ink2 hover:text-red border border-line2 rounded-full h-8 px-3 transition-colors"
          >
            <LogOut size={13} />
            {t('logout')}
          </button>
        </div>
      </header>

      <div className="flex flex-1 min-h-0">
        {/* Sidebar */}
        <nav className="hidden md:flex flex-col gap-1 w-56 shrink-0 border-e border-line bg-surface p-3 print:hidden">
          {visible.map((n) => (
            <NavLink
              key={n.page}
              to={`/${n.page}`}
              className={({ isActive }) =>
                `flex items-center gap-2.5 px-3 h-10 rounded-lg text-[13.5px] font-semibold transition-colors ${
                  isActive ? 'bg-accent-fade text-accent' : 'text-ink2 hover:text-ink hover:bg-surface2'
                }`
              }
            >
              <n.icon size={17} strokeWidth={2} style={{ color: n.color }} className="shrink-0" />
              {t(n.labelKey)}
            </NavLink>
          ))}
        </nav>

        {/* Mobile nav strip */}
        <div className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-surface border-t border-line flex overflow-x-auto print:hidden">
          {visible.map((n) => (
            <NavLink
              key={n.page}
              to={`/${n.page}`}
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 px-4 py-2 text-[10px] font-bold whitespace-nowrap ${
                  isActive ? 'text-accent' : 'text-ink3'
                }`
              }
            >
              <n.icon size={18} style={{ color: n.color }} />
              {t(n.labelKey)}
            </NavLink>
          ))}
        </div>

        {/* Content */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 pb-20 md:pb-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
