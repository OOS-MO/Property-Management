import { useState } from 'react';
import { Building2, ReceiptText, ScrollText, Coins, Users, Landmark, CreditCard, Link2, DatabaseBackup, UserSquare } from 'lucide-react';
import { useAuthStore } from '../../store/auth';
import { useLangStore, t } from '../../lib/i18n';
import { Tabs, EmptyState } from '../../components/ui/feedback';
import { CompanyTab } from './CompanyTab';
import { ExpenseCatsTab } from './ExpenseCatsTab';
import { ClausesTab } from './ClausesTab';
import { CurrencyTab } from './CurrencyTab';
import { UsersTab } from './UsersTab';
import { BanksTab, MethodsTab } from './ListsTab';
import { IntegrationsTab } from './IntegrationsTab';
import { BackupTab } from './BackupTab';
import { OwnersTab } from './OwnersTab';

const TABS = [
  { key: 'company', icon: <Building2 size={15} />, label: t('companyInfo') },
  { key: 'owners', icon: <UserSquare size={15} />, label: t('ownersT') },
  { key: 'expense_cats', icon: <ReceiptText size={15} />, label: t('expenseCatsT') },
  { key: 'clauses', icon: <ScrollText size={15} />, label: t('contractClausesT') },
  { key: 'currency', icon: <Coins size={15} />, label: t('currencyRates') },
  { key: 'users', icon: <Users size={15} />, label: t('usersPermissions') },
  { key: 'banks', icon: <Landmark size={15} />, label: t('banksT') },
  { key: 'methods', icon: <CreditCard size={15} />, label: t('paymentMethodsT') },
  { key: 'integrations', icon: <Link2 size={15} />, label: t('integrationsT') },
  { key: 'backup', icon: <DatabaseBackup size={15} />, label: t('backupRestore') },
];

export function SettingsPage() {
  const [tab, setTab] = useState('company');
  const currentUser = useAuthStore((s) => s.currentUser);
  useLangStore((s) => s.lang); // re-render on language change

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-[19px] font-extrabold text-ink">
        {t('nav_settings')} <span className="text-[12px] font-semibold text-ink3 ms-1">{t('configuration')}</span>
      </h1>

      <Tabs tabs={TABS} active={tab} onChange={setTab} />

      <div>
        {tab === 'company' && <CompanyTab />}
        {tab === 'owners' && <OwnersTab />}
        {tab === 'expense_cats' && <ExpenseCatsTab />}
        {tab === 'clauses' && <ClausesTab />}
        {tab === 'currency' && <CurrencyTab />}
        {tab === 'users' && (currentUser?.role === 'oos' ? <UsersTab /> : (
          <div className="bg-surface border border-line rounded-lg shadow-card">
            <EmptyState text={t('onlyOosManage')} />
          </div>
        ))}
        {tab === 'banks' && <BanksTab />}
        {tab === 'methods' && <MethodsTab />}
        {tab === 'integrations' && <IntegrationsTab />}
        {tab === 'backup' && <BackupTab />}
      </div>
    </div>
  );
}
