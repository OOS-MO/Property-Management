import React, { useRef, useState } from 'react';
import { useDataStore } from '../../store/data';
import { useSettingsStore } from '../../store/settings';
import { useLangStore, t } from '../../lib/i18n';
import { toast } from '../../store/toast';
import { todayISO } from '../../lib/format';
import { db, isLocalMode, NS } from '../../firebase/client';
import { addLocalDocument, deleteLocalDocument } from '../../lib/localDatabase';
import { confirmDialog } from '../../components/ui/Confirm';
import { StatCard } from '../../components/ui/feedback';
import { Button } from '../../components/ui/primitives';
import { writeBatch, serverTimestamp, doc, collection } from 'firebase/firestore';

/* ============================================================
   BACKUP & RESTORE — JSON export, batch import (writeBatch),
   danger zone (delete all transactions, units/clients kept).
   ============================================================ */

export function BackupTab() {
  const state = useDataStore();
  const { settings, saveSettings } = useSettingsStore();
  const fileRef = useRef<HTMLInputElement>(null);
  void useLangStore((s) => s.lang);

  const counts = {
    units: state.units.length,
    clients: state.clients.length,
    contracts: state.contracts.length,
    agreements: state.agreements.length,
  };

  const exportAll = () => {
    const data = {
      version: 3,
      app: 'OOS Property Management ERP',
      exportedAt: new Date().toISOString(),
      settings,
      units: state.units,
      clients: state.clients,
      reservations: state.reservations,
      owner_agreements: state.agreements,
      contracts: state.contracts,
      expense_categories: state.expenseCategories,
      contract_clauses: state.clauseTemplates,
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `oos-rental-backup-${todayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast(t('backupExported'), 'success');
  };

  const importBackup = () => {
    fileRef.current?.click();
  };

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const text = await f.text();
    try {
      const data = JSON.parse(text);
      if (!data.units || !data.clients) {
        toast(t('invalidBackup'), 'error');
        return;
      }
      const ok = await confirmDialog(`${t('importedN')}: ${data.units.length} units, ${data.clients.length} clients…`, true);
      if (!ok) return;

      if (isLocalMode) {
        let count = 0;
        const push = (colName: string, items: Record<string, unknown>[]) => {
          items.forEach(({ id: _id, createdAt: _createdAt, ...rest }) => {
            addLocalDocument(colName, { ...rest, createdAt: new Date().toISOString() });
            count++;
          });
        };
        push('units', data.units || []);
        push('clients', data.clients || []);
        push('reservations', data.reservations || []);
        push('owner_agreements', data.owner_agreements || []);
        push('contracts', data.contracts || []);
        push('expense_categories', data.expense_categories || []);
        push('contract_clauses', data.contract_clauses || []);
        if (data.settings) await saveSettings(data.settings);
        toast(`${t('importedN')}: ${count}`, 'success');
        state.loadAll();
        return;
      }

      const batch = writeBatch(db);
      let count = 0;
      const push = (colName: string, item: Record<string, unknown>) => {
        const { id, createdAt, ...rest } = item;
        const ref = doc(collection(db, NS + '_' + colName));
        batch.set(ref, { ...rest, createdAt: serverTimestamp() });
        count++;
      };
      (data.units || []).forEach((u: Record<string, unknown>) => push('units', u));
      (data.clients || []).forEach((c: Record<string, unknown>) => push('clients', c));
      (data.reservations || []).forEach((r: Record<string, unknown>) => push('reservations', r));
      (data.owner_agreements || []).forEach((a: Record<string, unknown>) => push('owner_agreements', a));
      (data.contracts || []).forEach((c: Record<string, unknown>) => push('contracts', c));
      (data.expense_categories || []).forEach((c: Record<string, unknown>) => push('expense_categories', c));
      (data.contract_clauses || []).forEach((c: Record<string, unknown>) => push('contract_clauses', c));
      await batch.commit();
      if (data.settings) await saveSettings(data.settings);
      toast(`${t('importedN')}: ${count}`, 'success');
      state.loadAll();
    } catch (err) {
      toast('Failed to import: ' + (err as Error).message, 'error');
    } finally {
      e.target.value = '';
    }
  };

  const deleteAllTx = async () => {
    const ok1 = await confirmDialog(t('deleteAllTxQ'), true);
    if (!ok1) return;
    const ok2 = await confirmDialog(t('sureQ'), true);
    if (!ok2) return;
    try {
      if (isLocalMode) {
        state.reservations.forEach((r) => deleteLocalDocument('reservations', r.id));
        state.contracts.forEach((c) => deleteLocalDocument('contracts', c.id));
        toast(t('deleteAllTx'), 'success');
        state.loadAll();
        return;
      }
      const batch = writeBatch(db);
      state.reservations.forEach((r) => batch.delete(doc(db, NS + '_reservations', r.id)));
      state.contracts.forEach((c) => batch.delete(doc(db, NS + '_contracts', c.id)));
      await batch.commit();
      toast(t('deleteAllTx'), 'success');
      state.loadAll();
    } catch (e) {
      toast('Delete failed: ' + (e as Error).message, 'error');
    }
  };

  return (
    <div className="bg-surface border border-line rounded-lg shadow-card p-5">
      <div className="font-bold text-[14px] mb-4">{t('backupRestore')}</div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
        <StatCard tone="indigo" label={t('units')} value={counts.units} />
        <StatCard tone="blue" label={t('clients')} value={counts.clients} />
        <StatCard tone="purple" label={t('contracts')} value={counts.contracts} />
        <StatCard tone="amber" label={t('agreements')} value={counts.agreements} />
      </div>
      <div className="flex flex-wrap gap-2.5 mb-6">
        <Button variant="primary" onClick={exportAll}>
          {t('exportBackupT')}
        </Button>
        <Button variant="secondary" onClick={importBackup}>
          {t('importBackupT')}
        </Button>
        <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={onFile} />
      </div>

      <hr className="border-0 border-t border-line mb-4" />
      <div className="font-bold text-[13.5px] text-red mb-1">{t('dangerZone')}</div>
      <p className="text-[12px] text-ink3 mb-3">{t('dangerHint')}</p>
      <Button variant="danger" size="sm" onClick={deleteAllTx}>
        {t('deleteAllTx')}
      </Button>
    </div>
  );
}
