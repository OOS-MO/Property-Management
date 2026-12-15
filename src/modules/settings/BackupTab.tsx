import React, { useRef, useState } from 'react';
import { useDataStore } from '../../store/data';
import { useSettingsStore } from '../../store/settings';
import { useLangStore, t } from '../../lib/i18n';
import { toast } from '../../store/toast';
import { todayISO } from '../../lib/format';
import { BACKUP_COLLECTIONS, buildBackup, deleteAllTransactions, downloadBackup, normalizeBackup, restoreBackup } from '../../services/backup';
import { invalidatePaymentsCache } from '../../store/paymentsCache';
import { confirmDialog } from '../../components/ui/Confirm';
import { StatCard } from '../../components/ui/feedback';
import { Button } from '../../components/ui/primitives';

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

  const exportAll = async () => {
    try {
      downloadBackup(await buildBackup(settings as unknown as Record<string, unknown>), todayISO());
      toast(t('backupExported'), 'success');
    } catch (e) {
      toast('Export failed: ' + (e as Error).message, 'error');
    }
  };

  const importBackup = () => {
    fileRef.current?.click();
  };

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const file = normalizeBackup(JSON.parse(await f.text()));
      if (!file) {
        toast(t('invalidBackup'), 'error');
        return;
      }
      const counts = BACKUP_COLLECTIONS.map((c) => `${c}: ${file.collections[c]?.length || 0}`).join(' · ');
      const ok = await confirmDialog(`${t('restoreQ')}\n${counts}`, true);
      if (!ok) return;
      const n = await restoreBackup(file);
      if (file.settings) await saveSettings(file.settings as never);
      toast(`${t('importedN')}: ${n}`, 'success');
      await state.loadAll();
    } catch (err) {
      toast('Failed to import: ' + (err as Error).message, 'error');
    } finally {
      e.target.value = '';
    }
  };

  const deleteAllTx = async () => {
    if (!(await confirmDialog(t('deleteAllTxQ'), true))) return;
    if (!(await confirmDialog(t('sureQ'), true))) return;
    try {
      // safety net: a full backup is downloaded BEFORE anything is removed
      downloadBackup(await buildBackup(settings as unknown as Record<string, unknown>), todayISO());
      const n = await deleteAllTransactions();
      invalidatePaymentsCache();
      toast(`${t('deleteAllTx')}: ${n}`, 'success');
      await state.loadAll();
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
