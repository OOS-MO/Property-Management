import React from 'react';

/* ============================================================
   PRIMITIVES — Light ERP identity, Retool hairline discipline.
   One primary pill (single accent), one secondary outline,
   focus-visible rings from index.css, labels sentence case.
   ============================================================ */

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'success' | 'ghost';
type ButtonSize = 'sm' | 'md';

const BTN_BASE =
  'inline-flex items-center justify-center gap-2 font-medium rounded-full whitespace-nowrap transition-[transform,opacity,background-color,border-color,color] select-none disabled:opacity-50 disabled:pointer-events-none active:scale-[.98]';

const BTN_VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-accent text-white hover:bg-accent-deep',
  secondary: 'bg-surface text-ink border border-line2 hover:border-accent hover:text-accent',
  danger: 'bg-red text-white hover:opacity-90',
  success: 'bg-green text-white hover:opacity-90',
  ghost: 'bg-transparent text-ink2 hover:text-accent hover:bg-accent-fade',
};

const BTN_SIZES: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-xs',
  md: 'h-10 px-5 text-sm',
};

export function Button({
  variant = 'secondary',
  size = 'md',
  icon,
  children,
  className = '',
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: ButtonSize; icon?: React.ReactNode }) {
  return (
    <button className={`${BTN_BASE} ${BTN_VARIANTS[variant]} ${BTN_SIZES[size]} ${className}`} {...rest}>
      {icon}
      {children}
    </button>
  );
}

export function Field({ label, children, hint, required }: { label?: string; children: React.ReactNode; hint?: string; required?: boolean }) {
  return (
    <label className="block text-start">
      {label && (
        <span className="block mb-1.5 text-[12.5px] font-semibold text-ink2">
          {label} {required && <span className="text-red">*</span>}
        </span>
      )}
      {children}
      {hint && <span className="block mt-1 text-[11px] text-ink3">{hint}</span>}
    </label>
  );
}

const INPUT_CLS =
  'w-full h-10 px-3 bg-surface text-ink text-[13.5px] border border-line2 rounded-lg outline-none transition-colors focus:border-accent placeholder:text-ink3';

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className = '', ...rest }, ref) {
    return <input ref={ref} className={`${INPUT_CLS} ${className}`} {...rest} />;
  },
);

export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  function Select({ className = '', children, ...rest }, ref) {
    return (
      <select ref={ref} className={`${INPUT_CLS} cursor-pointer ${className}`} {...rest}>
        {children}
      </select>
    );
  },
);

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function Textarea({ className = '', ...rest }, ref) {
    return <textarea ref={ref} className={`${INPUT_CLS} h-auto min-h-[56px] py-2 resize-y ${className}`} {...rest} />;
  },
);

export function Checkbox({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center gap-2.5 text-[13px] cursor-pointer text-ink select-none">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="w-4 h-4 accent-[var(--accent)] cursor-pointer"
      />
      {label}
    </label>
  );
}

export function FormRow({ children, cols = 2, cols3 }: { children: React.ReactNode; cols?: 1 | 2 | 3; cols3?: boolean }) {
  const cls = cols3 || cols === 3 ? 'sm:grid-cols-3' : cols === 1 ? '' : 'sm:grid-cols-2';
  return <div className={`grid grid-cols-1 ${cls} gap-3`}>{children}</div>;
}

/** unit code / receipt number display — Latin, tabular */
export function CodeText({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <span className={`mono text-[12.5px] font-bold text-accent ${className}`}>{children}</span>;
}

export function Divider() {
  return <hr className="border-0 border-t border-line my-4" />;
}
