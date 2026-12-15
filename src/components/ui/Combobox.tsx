import React, { useMemo, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';

/* ============================================================
   COMBOBOX — search by typing with autocomplete dropdown.
   Used for owners / tenants / contracts / clients / reservations.
   ============================================================ */

export interface ComboItem {
  key: string;
  title: string;
  subtitle?: string;
  trailing?: string;
}

export function Combobox({
  value,
  placeholder,
  items,
  filter,
  onPick,
  onQuery,
  inputClassName = '',
  autoFocusSelect = true,
}: {
  value: string;
  placeholder?: string;
  items: ComboItem[];
  /** return true when the item matches the typed query */
  filter?: (item: ComboItem, query: string) => boolean;
  onPick: (key: string) => void;
  /** called when the user types freely (optional external handling) */
  onQuery?: (q: string) => void;
  inputClassName?: string;
  autoFocusSelect?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState<string | null>(null); // null = untouched
  const [active, setActive] = useState(0);
  const wrapRef = useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  const shown = useMemo(() => {
    const q = (query || '').toLowerCase().trim();
    if (!q) return items.slice(0, 15);
    return items.filter((it) => (filter ? filter(it, q) : true)).slice(0, 15);
  }, [items, query, filter]);

  return (
    <div ref={wrapRef} className="relative">
      <input
        type="text"
        value={query ?? value}
        placeholder={placeholder}
        autoComplete="off"
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
          setOpen(true);
          onQuery?.(e.target.value);
        }}
        onFocus={(e) => {
          setOpen(true);
          if (autoFocusSelect) e.target.select();
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setOpen(false);
          else if (e.key === 'ArrowDown') {
            e.preventDefault();
            setOpen(true);
            setActive((a) => Math.min(a + 1, Math.max(shown.length - 1, 0)));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActive((a) => Math.max(a - 1, 0));
          } else if (e.key === 'Enter' && open && shown[active]) {
            e.preventDefault();
            onPick(shown[active].key);
            setQuery(null);
            setOpen(false);
          }
        }}
        className={`w-full h-10 px-3 bg-surface text-ink text-[13.5px] border border-line2 rounded-lg outline-none transition-colors focus:border-accent placeholder:text-ink3 ${inputClassName}`}
      />
      <ChevronDown size={14} className="absolute top-1/2 -translate-y-1/2 end-3 text-ink3 pointer-events-none" />
      {open && (
        <div className="absolute z-40 mt-1 w-full bg-surface border border-line2 rounded-lg shadow-pop max-h-64 overflow-y-auto">
          {shown.length === 0 ? (
            <div className="px-3 py-3 text-[12.5px] text-ink3">—</div>
          ) : (
            shown.map((it, idx) => (
              <button
                key={it.key}
                type="button"
                ref={idx === active ? (el) => el?.scrollIntoView({ block: 'nearest' }) : undefined}
                onClick={() => {
                  onPick(it.key);
                  setQuery(null);
                  setOpen(false);
                }}
                className={`w-full text-start px-3 py-2.5 hover:bg-surface2 border-b border-line last:border-b-0 transition-colors ${idx === active ? 'bg-surface2' : ''}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[13px] font-semibold text-ink truncate">{it.title}</div>
                    {it.subtitle && <div className="text-[11.5px] text-ink2 truncate">{it.subtitle}</div>}
                  </div>
                  {it.trailing && <div className="text-[11.5px] text-ink2 shrink-0">{it.trailing}</div>}
                </div>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
