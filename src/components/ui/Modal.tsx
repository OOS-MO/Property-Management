import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

/* Modal — portal based, ESC closes, backdrop click closes */

const SIZES: Record<string, string> = {
  sm: 'max-w-md',
  md: 'max-w-2xl',
  lg: 'max-w-4xl',
  xl: 'max-w-6xl',
};

export function Modal({
  open,
  onClose,
  title,
  children,
  size = 'md',
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  children: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  footer?: React.ReactNode;
}) {
  const topRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 bg-[rgba(16,24,40,.45)] flex items-center justify-center p-3 sm:p-6"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div ref={topRef} className={`w-full ${SIZES[size]} max-h-[calc(100dvh-1.5rem)] sm:max-h-[90vh] flex flex-col overflow-hidden bg-surface rounded-lg shadow-pop border border-line animate-[modalIn_.18s_ease-out]`}>
        {title && (
          <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-line shrink-0 bg-surface">
            <div className="font-bold text-[15px] text-ink">{title}</div>
            <button
              onClick={onClose}
              aria-label="close"
              className="w-8 h-8 rounded-full grid place-items-center text-ink3 hover:text-ink hover:bg-surface2"
            >
              <X size={17} />
            </button>
          </div>
        )}
        <div className="px-5 py-4 overflow-y-auto flex-1 min-h-0">{children}</div>
        {footer && <div className="px-5 py-4 border-t border-line flex flex-wrap items-center justify-end gap-2 shrink-0 bg-surface">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
