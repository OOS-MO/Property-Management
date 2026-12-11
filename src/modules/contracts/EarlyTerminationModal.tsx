import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Modal } from '../../components/ui/Modal';
import { Badge } from '../../components/ui/feedback';
import { Button, Field, Input, Textarea } from '../../components/ui/primitives';
import { useDataStore } from '../../store/data';
import { t } from '../../lib/i18n';
import { toast } from '../../store/toast';
import { fmtDate, todayISO } from '../../lib/format';
import { unitCode } from '../../lib/codes';
import { fsUpdate } from '../../services/firestore';
import { confirmDialog } from '../../components/ui/Confirm';
import type { Contract, Installment } from '../../types/models';

/* ============================================================
   EARLY TERMINATION (long term contracts) — asks for the
   actual end date + reason, then:
   · status → ended, dateTo trimmed to the actual end
     (timeline map ends there, later days removed)
   · schedule truncated after the actual end (paid rows kept)
   · unit status re-evaluated → Available again when no other
     active contract / reservation / maintenance / owner stay
   ============================================================ */

export function EarlyTerminationModal({
  contract,
  onClose,
  onDone,
}: {
  contract: Contract;
  onClose: () => void;
  onDone: () => void;
}) {
  const { units, contracts, reservations, refresh } = useDataStore();

  const today = todayISO();
  // default: today clamped inside the contract period
  const [end, setEnd] = useState(
    today < (contract.dateFrom || '') ? contract.dateFrom || today : today > (contract.dateTo || '') ? contract.dateTo || today : today,
  );
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const u = units.find((x) => x.id === contract.unitId);

  const save = async () => {
    if (busy) return;
    if (!reason.trim()) {
      toast(t('reasonRequired'), 'error');
      return;
    }
    if (!end || !contract.dateFrom || !contract.dateTo || end < contract.dateFrom || end > contract.dateTo) {
      toast(t('earlyTermDateInvalid'), 'error');
      return;
    }
    const ok = await confirmDialog(`${t('earlyTermConfirm')} ${contract.contractNo || ''} — ${fmtDate(end)}`, true);
    if (!ok) return;

    setBusy(true);
    try {
      // 1) truncate the rent schedule after the actual end (keep paid / partial rows)
      const schedule: Installment[] = (contract.schedule || []).filter(
        (i) => i.dueDate <= end || Number(i.paidAmount || 0) > 0,
      );

      // 2) end the contract: occupancy on the timeline map stops at the actual end
      await fsUpdate('contracts', contract.id, {
        status: 'ended',
        dateTo: end,
        actualEndDate: end,
        originalDateTo: contract.dateTo || '',
        endedEarly: true,
        terminationReason: reason.trim(),
        schedule,
      });

      // 3) re-evaluate the unit → Available again if nothing else occupies it
      const unit = units.find((x) => x.id === contract.unitId);
      if (unit && unit.status !== 'maintenance' && unit.status !== 'owner_stay' && unit.status !== 'inactive') {
        const stillActive = contracts.some(
          (c) =>
            c.id !== contract.id &&
            c.unitId === contract.unitId &&
            c.status === 'active' &&
            !!c.dateFrom && !!c.dateTo &&
            today >= c.dateFrom && today <= c.dateTo,
        );
        const booked = reservations.some(
          (r) => r.unitId === contract.unitId && r.status !== 'cancelled' && r.checkIn <= today && r.checkOut >= today,
        );
        if (!stillActive && !booked && unit.status !== 'active') {
          await fsUpdate('units', unit.id, { status: 'active' });
        }
      }

      await refresh('contracts');
      await refresh('units');
      toast(t('earlyTermDone'), 'success');
      onDone();
    } catch (e) {
      toast('Failed: ' + (e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      size="sm"
      title={`${t('endContractEarly')} — ${contract.contractNo || ''}`}
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button variant="danger" size="sm" disabled={busy} onClick={save}>
            {busy ? <Loader2 size={14} className="animate-spin" /> : null}
            {t('endContractEarly')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        {/* contract summary */}
        <div className="flex flex-wrap items-center gap-2 text-[12.5px] bg-surface2 border border-line rounded-lg px-3 py-2">
          <span className="mono font-bold text-accent">{u ? unitCode(u) : '—'}</span>
          <b>{contract.tenantName || '—'}</b>
          <span className="mono text-ink2">
            {fmtDate(contract.dateFrom)} → {fmtDate(contract.dateTo)}
          </span>
          <Badge tone="green">{t('activeC')}</Badge>
        </div>

        <Field label={`${t('actualEndDate')} *`}>
          <Input
            type="date"
            value={end}
            min={contract.dateFrom}
            max={contract.dateTo}
            onChange={(e) => setEnd(e.target.value)}
          />
        </Field>
        <Field label={`${t('terminationReason')} *`}>
          <Textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="…"
            className="!min-h-[72px]"
          />
        </Field>
        <div className="text-[11.5px] text-ink3 leading-relaxed">{t('earlyTermHint')}</div>
      </div>
    </Modal>
  );
}
