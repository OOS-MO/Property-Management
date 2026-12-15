import { useEffect, useState } from 'react';
import { t } from '../../lib/i18n';
import { readWholeCollection } from '../../services/backup';
import type { AuditEntry } from '../../services/audit';
import { Table, TableWrap, Td, Th } from '../../components/ui/DataTable';
import { Badge, EmptyState } from '../../components/ui/feedback';

/* Audit log — read-only trail of voids and deletions */

export function AuditTab() {
  const [rows, setRows] = useState<AuditEntry[] | null>(null);
  useEffect(() => {
    readWholeCollection('audit_log')
      .then((r) => setRows((r as unknown as AuditEntry[]).sort((a, b) => String(b.at || '').localeCompare(String(a.at || ''))).slice(0, 300)))
      .catch(() => setRows([]));
  }, []);

  return (
    <div className="bg-surface border border-line rounded-lg shadow-card p-5 flex flex-col gap-3">
      <div>
        <div className="font-bold text-[14px]">{t('auditT')}</div>
        <p className="text-[12px] text-ink3">{t('auditHint')}</p>
      </div>
      {!rows || rows.length === 0 ? (
        <EmptyState text={rows ? t('noData') : t('loading')} />
      ) : (
        <TableWrap className="!max-h-[60vh]">
          <Table minWidth="760px">
            <thead>
              <tr>
                <Th>{t('date')}</Th>
                <Th>{t('type')}</Th>
                <Th>{t('notes')}</Th>
                <Th>{t('reasonL')}</Th>
                <Th>{t('byL')}</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.id || i}>
                  <Td mono>{String(r.at || '').replace('T', ' ').slice(0, 16)}</Td>
                  <Td><Badge tone={r.action === 'delete' ? 'red' : r.action === 'update' ? 'amber' : 'green'}>{r.action} · {r.entity}</Badge></Td>
                  <Td>{r.summary}</Td>
                  <Td>{r.reason || '—'}</Td>
                  <Td>{r.by || '—'}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </TableWrap>
      )}
    </div>
  );
}

export const AuditLog = AuditTab;
