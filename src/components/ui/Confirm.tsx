import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Modal } from './Modal';
import { Button } from './primitives';
import { t } from '../../lib/i18n';

/* ============================================================
   CONFIRM — Promise-based confirmation modal (replaces window.confirm)
   ============================================================ */

interface ConfirmState {
  open: boolean;
  message: string;
  danger?: boolean;
  resolve: ((v: boolean) => void) | null;
}

let setConfirmState: React.Dispatch<React.SetStateAction<ConfirmState>> | null = null;

export function confirmDialog(message: string, danger?: boolean): Promise<boolean> {
  if (!setConfirmState) return Promise.resolve(window.confirm(message));
  return new Promise((resolve) => {
    setConfirmState!({ open: true, message, danger, resolve });
  });
}

export function ConfirmHost() {
  const [state, setState] = useState<ConfirmState>({ open: false, message: '', resolve: null });
  setConfirmState = setState;

  const close = (v: boolean) => {
    state.resolve?.(v);
    setState({ open: false, message: '', resolve: null });
  };

  if (typeof document === 'undefined') return null;
  return createPortal(
    <Modal
      open={state.open}
      onClose={() => close(false)}
      title={state.danger ? t('del') : t('close')}
      size="sm"
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={() => close(false)}>
            {t('cancel')}
          </Button>
          <Button variant={state.danger ? 'danger' : 'primary'} size="sm" onClick={() => close(true)}>
            {t('yes')}
          </Button>
        </>
      }
    >
      <p className="text-[13.5px] text-ink2 leading-relaxed">{state.message}</p>
    </Modal>,
    document.body,
  );
}
