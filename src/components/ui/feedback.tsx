import React from 'react';
import { createPortal } from 'react-dom';
import { Inbox } from 'lucide-react';
import { useToastStore } from '../../store/toast';

/* Badge — status pills, semantic colours only (no gradients) */
export type BadgeTone = 'green' | 'red' | 'blue' | 'gray' | 'amber' | 'orange' | 'teal' | 'purple' | 'indigo' | 'cyan';

const TONES: Record<BadgeTone, string> = {
  green: 'bg-[#E8F8EF] text-[#137A43] border-[#BBE9CD]',
  red: 'bg-[#FDECEC] text-[#C2373B] border-[#F6C6C8]',
  blue: 'bg-[#EAF1FE] text-[#0067AC] border-[#C4D8FA]',
  amber: 'bg-[#FDF4E0] text-[#A96A0B] border-[#F3E0B2]',
  orange: 'bg-[#FEF0E5] text-[#C05614] border-[#F6D9BF]',
  teal: 'bg-[#E6F7F5] text-[#0D9488] border-[#BEE7E2]',
  purple: 'bg-[#F5EDFE] text-[#7C3AED] border-[#E2D2FA]',
  indigo: 'bg-[#EFEFFD] text-[#4F53B8] border-[#D5D7F4]',
  cyan: 'bg-[#E5F5FB] text-[#0E7FAE] border-[#BFE2F0]',
  gray: 'bg-surface2 text-ink2 border-line2',
};

export function Badge({ tone = 'gray', children, className = '' }: { tone?: BadgeTone; children: React.ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[11px] font-bold whitespace-nowrap ${TONES[tone]} ${className}`}>
      {children}
    </span>
  );
}

/* StatCard — single-level card, hairline border + coloured side rule (no card-in-card) */
export function StatCard({
  label,
  value,
  sub,
  tone = 'gray',
  valueClass = '',
  icon,
}: {
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  tone?: 'green' | 'red' | 'blue' | 'amber' | 'teal' | 'indigo' | 'gray' | 'orange' | 'purple';
  valueClass?: string;
  icon?: React.ReactNode;
}) {
  const side: Record<string, string> = {
    green: 'bg-green', red: 'bg-red', blue: 'bg-blue', amber: 'bg-amber',
    teal: 'bg-teal', indigo: 'bg-accent', orange: 'bg-orange', gray: 'bg-ink3', purple: 'bg-purple',
  };
  return (
    <div className="bg-surface border border-line rounded-lg shadow-card p-4 relative overflow-hidden">
      <div className={`absolute top-0 bottom-0 ${typeof document !== 'undefined' && document.documentElement.dir === 'rtl' ? 'right-0' : 'left-0'} w-1 ${side[tone]}`} />
      <div className="ps-3">
        <div className="flex items-center gap-2 text-ink2">
          {icon}
          <span className="text-[12px] font-semibold">{label}</span>
        </div>
        <div className={`num mt-1 text-[22px] font-extrabold text-ink ${valueClass}`}>{value}</div>
        {sub && <div className="text-[11.5px] text-ink3 mt-0.5">{sub}</div>}
      </div>
    </div>
  );
}

/* EmptyState */
export function EmptyState({ icon, text, action }: { icon?: React.ReactNode; text: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-10 text-center">
      <div className="text-ink3">{icon ?? <Inbox size={34} strokeWidth={1.5} />}</div>
      <p className="text-[13px] text-ink2">{text}</p>
      {action}
    </div>
  );
}

/* Tabs */
export function Tabs({ tabs, active, onChange }: { tabs: { key: string; label: string; icon?: React.ReactNode }[]; active: string; onChange: (k: string) => void }) {
  return (
    <div className="flex gap-1.5 flex-wrap border-b border-line pb-0 mb-4">
      {tabs.map((tb) => (
        <button
          key={tb.key}
          onClick={() => onChange(tb.key)}
          className={`inline-flex items-center gap-2 px-4 h-10 text-[13px] font-semibold rounded-t-lg border border-b-0 transition-colors ${
            active === tb.key ? 'bg-surface border-line text-accent' : 'bg-transparent border-transparent text-ink2 hover:text-ink'
          }`}
          style={active === tb.key ? { borderBottom: '2px solid var(--surface)', marginBottom: '-1px' } : undefined}
        >
          {tb.icon}
          {tb.label}
        </button>
      ))}
    </div>
  );
}

/* Toast host */
export function Toaster() {
  const toasts = useToastStore((s) => s.toasts);
  if (typeof document === 'undefined') return null;
  return createPortal(
    <div className="fixed z-[60] top-4 end-4 flex flex-col gap-2 max-w-sm">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`px-4 py-3 rounded-lg text-[13px] font-semibold shadow-pop border text-white ${
            t.type === 'success' ? 'bg-green border-green' : t.type === 'error' ? 'bg-red border-red' : t.type === 'warn' ? 'bg-amber border-amber' : 'bg-accent border-accent'
          }`}
          style={{ animation: 'toastIn .22s ease-out' }}
        >
          {t.msg}
        </div>
      ))}
    </div>,
    document.body,
  );
}
