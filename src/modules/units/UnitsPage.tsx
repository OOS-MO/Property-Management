import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Pencil, Trash2, Wrench, Handshake, Search } from 'lucide-react';
import { useDataStore } from '../../store/data';
import { useAuthStore } from '../../store/auth';
import { useLangStore, t } from '../../lib/i18n';
import { toast } from '../../store/toast';
import { fsUpdate } from '../../services/firestore';
import { deleteAudited } from '../../services/audit';
import { confirmDialog } from '../../components/ui/Confirm';
import { Badge, type BadgeTone } from '../../components/ui/feedback';
import { Button } from '../../components/ui/primitives';
import { IconBtn, Table, TableWrap, Td, Th } from '../../components/ui/DataTable';
import { amenityLabel, makeUnitCode, unitAddress, unitAmenities, unitCode, unitStatusToday, type UnitLiveStatus } from '../../lib/codes';
import { todayISO } from '../../lib/format';
import { UnitForm } from './UnitForm';
import type { Unit } from '../../types/models';

export function UnitsPage() {
  const { units, contracts, reservations, refresh } = useDataStore();
  const hasPerm = useAuthStore((s) => s.hasPerm);
  const lang = useLangStore((s) => s.lang);
  const [filter, setFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [editing, setEditing] = useState<Unit | 'new' | null>(null);
  const navigate = useNavigate();

  const today = todayISO();

  const list = useMemo(() => {
    const f = filter.toLowerCase();
    return units
      .filter((u) => {
        if (statusFilter !== 'all' && unitStatusToday(u, contracts, reservations, today) !== statusFilter) return false;
        if (!f) return true;
        return (
          unitCode(u) + ' ' + unitAddress(u) + ' ' + (u.ownerName || u.owner || '') + ' ' + (u.ownerPhone || '') + ' ' + (u.notes || '')
        ).toLowerCase().includes(f);
      })
      .sort((a, b) => unitCode(a).localeCompare(unitCode(b)));
  }, [units, contracts, reservations, filter, statusFilter, today]);

  const statusBadge = (u: Unit) => {
    const map: Record<UnitLiveStatus, [BadgeTone, string]> = {
      available: ['green', t('available')],
      long_rented: ['blue', t('longTermRented')],
      short_rented: ['teal', t('shortTermRented')],
      maintenance: ['red', t('maintenance')],
      owner_stay: ['orange', t('ownerStay')],
      inactive: ['gray', t('inactive')],
    };
    const [tone, label] = map[unitStatusToday(u, contracts, reservations, today)];
    return <Badge tone={tone}>{label}</Badge>;
  };

  const toggleMaint = async (u: Unit) => {
    const next = u.status === 'maintenance' ? 'active' : 'maintenance';
    try {
      await fsUpdate('units', u.id, { status: next });
      toast(t('unitUpdated'), 'success');
    } catch (e) {
      toast('Update failed: ' + (e as Error).message, 'error');
    }
  };

  const remove = async (u: Unit) => {
    const hasTx = reservations.some((r) => r.unitId === u.id) || contracts.some((c) => c.unitId === u.id);
    if (hasTx) {
      toast(t('unitHasHistory'), 'error');
      return;
    }
    const ok = await confirmDialog(t('deleteUnitQ'), true);
    if (!ok) return;
    try {
      await deleteAudited('units', u, unitCode(u));
      setEditing(null);
      toast(t('unitDeleted'), 'success');
    } catch (e) {
      toast('Delete failed: ' + (e as Error).message, 'error');
    }
  };

  const mgrLabel = (u: Unit) =>
    u.managementType === 'key_holder' ? t('keyHolder') : u.managementType === 'marketing' ? t('marketingOnly') : t('fullManagement');

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[19px] font-extrabold text-ink">
          {t('nav_units')} <span className="text-[12px] font-semibold text-ink3 ms-1">{units.length} {t('unitsCount')}</span>
        </h1>
        <Button variant="primary" icon={<Plus size={15} />} onClick={() => setEditing('new')}>
          {t('addUnit')}
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 bg-surface border border-line rounded-lg shadow-card p-3">
        <div className="relative flex-1 min-w-56">
          <Search size={14} className="absolute top-1/2 -translate-y-1/2 start-3 text-ink3 pointer-events-none" />
          <input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder={t('searchUnits')}
            className="w-full h-9 ps-9 pe-3 bg-surface2 text-[13px] border border-line rounded-lg outline-none focus:border-accent placeholder:text-ink3"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-9 px-3 bg-surface2 text-[13px] border border-line rounded-lg cursor-pointer outline-none focus:border-accent"
        >
          <option value="all">{t('allStatuses')}</option>
          <option value="available">{t('available')}</option>
          <option value="long_rented">{t('longTermRented')}</option>
          <option value="short_rented">{t('shortTermRented')}</option>
          <option value="maintenance">{t('maintenance')}</option>
          <option value="owner_stay">{t('ownerStay')}</option>
        </select>
      </div>

      <TableWrap tall>
        <Table minWidth="1050px">
          <thead>
            <tr>
              <Th>{t('code')}</Th>
              <Th>{t('fullAddress')}</Th>
              <Th>{t('owner')}</Th>
              <Th>{t('managementType')}</Th>
              <Th right>{t('commissionShort')} / {t('commissionLong')}</Th>
              <Th>{t('amenities')}</Th>
              <Th>{t('statusAuto')}</Th>
              <Th width={130} center>{t('actions')}</Th>
            </tr>
          </thead>
          <tbody>
            {list.length === 0 ? (
              <tr>
                <Td colSpan={8}>
                  <div className="py-10 text-center text-[13px] text-ink2">{t('noData')}</div>
                </Td>
              </tr>
            ) : (
              list.map((u) => (
                <tr key={u.id} className="hover:bg-surface2/60">
                  <Td><span className="mono text-[12.5px] font-bold text-accent">{unitCode(u)}</span></Td>
                  <Td><div className="text-[12px] text-ink2 max-w-64 truncate" title={unitAddress(u)}>{unitAddress(u)}</div></Td>
                  <Td>
                    <div className="font-semibold">{u.ownerName || u.owner || '—'}</div>
                    {u.ownerPhone && <div className="mono text-[11.5px] text-ink2">{u.ownerPhone}</div>}
                  </Td>
                  <Td>{mgrLabel(u)}</Td>
                  <Td right mono>
                    {Number(u.commissionShort ?? u.commissionPct ?? 0).toFixed(1)}% / {Number(u.commissionLong ?? u.commissionPct ?? 0).toFixed(1)}%
                  </Td>
                  <Td>
                    {unitAmenities(u).length
                      ? unitAmenities(u).map((a) => (
                          <span key={a} className="amenity-chip">{amenityLabel(a, lang)}</span>
                        ))
                      : <span className="text-ink3">—</span>}
                  </Td>
                  <Td>{statusBadge(u)}</Td>
                  <Td>
                    <div className="flex items-center justify-center gap-0.5">
                      {hasPerm('owner_agreements') && (
                        <IconBtn title={t('newAgreement')} onClick={() => navigate(`/owner_agreements?new=${u.id}`)}>
                          <Handshake size={15} />
                        </IconBtn>
                      )}
                      <IconBtn title={t('toggleMaint')} onClick={() => toggleMaint(u)}>
                        <Wrench size={15} />
                      </IconBtn>
                      <IconBtn title={t('edit')} onClick={() => setEditing(u)}>
                        <Pencil size={15} />
                      </IconBtn>
                      <IconBtn title={t('del')} danger onClick={() => remove(u)}>
                        <Trash2 size={15} />
                      </IconBtn>
                    </div>
                  </Td>
                </tr>
              ))
            )}
          </tbody>
        </Table>
      </TableWrap>

      {editing && (
        <UnitForm
          key={editing === 'new' ? 'new' : editing.id}
          editing={editing}
          onClose={() => setEditing(null)}
          onSaved={() => refresh('units')}
        />
      )}
    </div>
  );
}
