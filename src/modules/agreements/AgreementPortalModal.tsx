import React, { useState } from 'react';
import { Copy, Link2, RefreshCw } from 'lucide-react';
import { Modal } from '../../components/ui/Modal';
import { Badge } from '../../components/ui/feedback';
import { Button, Field, Input } from '../../components/ui/primitives';
import { useLangStore, t } from '../../lib/i18n';
import { toast } from '../../store/toast';
import { fsUpdate } from '../../services/firestore';
import { generatePortalToken, portalUrl } from '../../lib/portal';
import type { OwnerAgreement } from '../../types/models';

/* ============================================================
   OWNER PORTAL MANAGER — per agreement: enable/disable the
   read-only portal, copy the link, regenerate/revoke the token,
   and optionally mask guest names. The token is stored on the
   agreement document (local mode now, Firestore later).
   ============================================================ */

export function AgreementPortalModal({
  agreement,
  onClose,
  onSaved,
}: {
  agreement: OwnerAgreement;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [enabled, setEnabled] = useState(agreement.portalEnabled !== false && !!agreement.portalToken);
  const [mask, setMask] = useState(!!agreement.portalMaskNames);
  const [showOcc, setShowOcc] = useState(agreement.portalShowOccupancy !== false);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const link = agreement.portalToken ? portalUrl(agreement.portalToken) : '';

  const persist = async (patch: Partial<OwnerAgreement>) => {
    setBusy(true);
    try {
      await fsUpdate('owner_agreements', agreement.id, patch as Record<string, unknown>);
      onSaved();
    } catch (e) {
      toast('Save failed: ' + (e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const toggleEnabled = async () => {
    const next = !enabled;
    setEnabled(next);
    if (next) {
      const token = agreement.portalToken || generatePortalToken();
      await persist({ portalEnabled: true, portalToken: token, portalTokenCreatedAt: new Date().toISOString(), portalRevokedAt: '' });
    } else {
      await persist({ portalEnabled: false, portalRevokedAt: new Date().toISOString() });
    }
  };

  const regenerate = async () => {
    const token = generatePortalToken();
    setEnabled(true);
    await persist({ portalEnabled: true, portalToken: token, portalTokenCreatedAt: new Date().toISOString(), portalRevokedAt: '' });
    toast(t('tokenRegenerated'), 'success');
  };

  const copy = async () => {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      toast(t('linkCopied'), 'success');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast(link, 'info');
    }
  };

  const saveMask = async () => {
    setMask(!mask);
    await persist({ portalMaskNames: !mask });
  };

  const saveShowOcc = async () => {
    setShowOcc(!showOcc);
    await persist({ portalShowOccupancy: !showOcc });
  };

  return (
    <Modal open onClose={onClose} size="md" title={`${t('portalLink')} · ${agreement.agreementNo || ''}`}>
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3 bg-surface2 border border-line rounded-lg px-3 py-2.5">
          <div>
            <div className="text-[12.5px] font-bold">{t('ownerPortal')}</div>
            <div className="text-[11.5px] text-ink2">{agreement.ownerName || '—'}</div>
          </div>
          <Badge tone={enabled ? 'green' : 'gray'}>{enabled ? t('portalEnabled') : t('portalDisabled')}</Badge>
        </div>

        <Field label={t('portalLink')}>
          <div className="flex gap-1.5">
            <Input readOnly dir="ltr" value={enabled ? link : ''} placeholder={t('portalNoToken')} className="mono !text-[11.5px] bg-surface2" />
            <Button variant="secondary" size="sm" className="h-10 shrink-0" icon={<Copy size={14} />} onClick={copy} disabled={!enabled || !link}>
              {copied ? '✓' : t('copyLink')}
            </Button>
          </div>
        </Field>

        <label className="flex items-center gap-2 text-[12.5px] text-ink2 cursor-pointer select-none">
          <input type="checkbox" checked={showOcc} onChange={saveShowOcc} disabled={busy} className="w-4 h-4 accent-[var(--accent)]" />
          {t('portalShowOccupancy')}
        </label>
        <p className="text-[11px] text-ink3 -mt-1.5">{t('portalShowOccupancyHint')}</p>

        <label className="flex items-center gap-2 text-[12.5px] text-ink2 cursor-pointer select-none">
          <input type="checkbox" checked={mask} onChange={saveMask} disabled={busy} className="w-4 h-4 accent-[var(--accent)]" />
          {t('portalMaskNames')}
        </label>
        <p className="text-[11px] text-ink3 -mt-1.5">{t('portalMaskNamesHint')}</p>

        <div className="flex flex-wrap gap-2 pt-1 border-t border-line">
          <Button variant={enabled ? 'danger' : 'primary'} size="sm" icon={<Link2 size={14} />} onClick={toggleEnabled} disabled={busy}>
            {enabled ? t('portalDisable') : t('portalEnable')}
          </Button>
          {enabled && (
            <Button variant="secondary" size="sm" icon={<RefreshCw size={14} />} onClick={regenerate} disabled={busy}>
              {t('regenerateToken')}
            </Button>
          )}
        </div>
        <p className="text-[11px] text-ink3">{t('portalHintL')}</p>
      </div>
    </Modal>
  );
}
