import React from 'react';

/* ============================================================
   DATA TABLE — hairline grids (Retool discipline):
   1px rules at two strengths, sticky header, square data cells,
   numeric columns tabular + right-aligned (logical props for RTL).
   ============================================================ */

export function TableWrap({ children, tall, className = '' }: { children: React.ReactNode; tall?: boolean; className?: string }) {
  return (
    <div
      className={`bg-surface border border-line rounded-lg shadow-card overflow-auto border-collapse ${
        tall ? 'max-h-[calc(100vh-260px)]' : 'max-h-[70vh]'
      } ${className}`}
    >
      {children}
    </div>
  );
}

export function Table({ children, minWidth = '900px' }: { children: React.ReactNode; minWidth?: string }) {
  return (
    <table className="w-full text-[13px] border-separate border-spacing-0" style={{ minWidth }}>
      {children}
    </table>
  );
}

export function Th({ children, right, center, width, className = '' }: { children?: React.ReactNode; right?: boolean; center?: boolean; width?: number | string; className?: string }) {
  return (
    <th
      style={{ width: width === undefined ? undefined : typeof width === 'number' ? `${width}px` : width }}
      className={`sticky top-0 z-10 bg-surface2 text-ink2 text-[11.5px] font-bold text-start px-3 h-10 border-b border-line2 whitespace-nowrap ${
        right ? 'text-end' : center ? 'text-center' : ''
      } ${className}`}
    >
      {children}
    </th>
  );
}

export function Td({ children, right, center, mono, className = '', colSpan }: { children?: React.ReactNode; right?: boolean; center?: boolean; mono?: boolean; className?: string; colSpan?: number }) {
  return (
    <td
      colSpan={colSpan}
      className={`px-3 py-2.5 border-b border-line text-ink align-middle ${right ? 'text-end' : ''} ${center ? 'text-center' : ''} ${
        mono ? 'num' : ''
      } ${className}`}
    >
      {children}
    </td>
  );
}

/** small square icon button for row actions */
export function IconBtn({
  title,
  onClick,
  danger,
  children,
}: {
  title: string;
  onClick: () => void;
  danger?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      title={title}
      aria-label={title}
      onClick={onClick}
      className={`w-7 h-7 rounded-md grid place-items-center border border-transparent transition-colors ${
        danger ? 'text-red hover:bg-[#FDECEC] hover:border-[#F6C6C8]' : 'text-ink2 hover:text-accent hover:bg-accent-fade hover:border-[#D5D7F4]'
      }`}
    >
      {children}
    </button>
  );
}
