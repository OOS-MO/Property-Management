import React, { useEffect, useState } from 'react';
import { Building2, CalendarDays, EyeOff, FileText, Lock, Printer } from 'lucide-react';
import { Badge, EmptyState, StatCard } from '../../components/ui/feedback';
import { useLangStore, t } from '../../lib/i18n';
import { fmtDate, fmtMoney } from '../../lib/format';
import { loadOwnerPortalBundle, type OwnerPortalBundle } from '../../lib/portal';
import { printOwnerPortal } from '../../lib/print/statements';
import type { OccupancyRow } from '../../lib/stays';

/* ============================================================
   OWNER PORTAL — read-only, responsive (mobile / laptop) view of
   one owner's units: occupancy schedule + Owner Statement (DR/CR).
   Opened from a non-guessable link, never editable from here.
   ============================================================ */

export function OwnerPortalPage({ token }: { token: string }) {
  const lang = useLangStore((s) => s.lang);
  const [data, setData] = useState<OwnerPortalBundle | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'invalid'>('loading');

  useEffect(() => {
    let alive = true;
    setState('loading');
    loadOwnerPortalBundle(token)
      .then((b) => {
        if (!alive) return;
        if (b) {
          setData(b);
          setState('ready');
        } else setState('invalid');
      })
      .catch(() => {
        if (alive) setState('invalid');
      });
    return () => {
      alive = false;
    };
  }, [token, lang]);

  const payBadge = (status: OccupancyRow['paymentStatus']) => {
    if (status === 'paid') return <Badge tone="green">{t('payStatusPaid')}</Badge>;
    if (status === 'partial') return <Badge tone="orange">{t('payStatusPartial')}</Badge>;
    return <Badge tone="red">{t('payStatusUnpaid')}</Badge>;
  };

  if (state === 'loading') {
    return (
      <div className="min-h-screen grid place-items-center bg-bg p-6">
        <div className="text-[13px] text-ink2">{t('loading')}</div>
      </div>
    );
  }

  if (state === 'invalid' || !data) {
    return (
      <div className="min-h-screen grid place-items-center bg-bg p-6">
        <div className="max-w-md w-full bg-surface border border-line rounded-xl shadow-card p-6 text-center">
          <div className="w-11 h-11 mx-auto rounded-full bg-surface2 grid place-items-center text-ink3">
            <Lock size={20} />
          </div>
          <h1 className="text-[16px] font-extrabold text-ink mt-3">{t('portalInvalid')}</h1>
          <p className="text-[12.5px] text-ink2 mt-1.5">{t('portalNotAvailable')}</p>
        </div>
      </div>
    );
  }

  const { totals } = data.statement;
  const cr = totals.netBalance >= 0;

  return (
    <div className="min-h-screen bg-bg text-ink">
      <div className="max-w-5xl mx-auto p-3 sm:p-5 flex flex-col gap-3 sm:gap-4">
        <div className="bg-surface border border-line rounded-xl shadow-card p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-[10px] font-bold text-ink3 uppercase tracking-wider">{t('ownerPortal')}</div>
              <div className="text-[19px] font-extrabold text-ink leading-tight mt-0.5">{data.ownerName || '—'}</div>
              {data.ownerPhone && <div className="mono text-[12px] text-ink2 mt-0.5" dir="ltr">{data.ownerPhone}</div>}
            </div>
            <div className="flex flex-col items-end gap-1.5">
              <Badge tone="indigo">
                <EyeOff size={11} /> {t('portalReadonly')}
              </Badge>
              <span className="text-[11px] text-ink3" dir="ltr">{data.agreementNo}</span>
              <button
                type="button"
                onClick={() => printOwnerPortal(data)}
                className="inline-flex items-center gap-1.5 text-[11.5px] font-bold text-accent hover:underline"
              >
                <Printer size={13} /> {t('printStatement')}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 mt-3">
            {data.units.map((u) => (
              <span key={u.id} className="inline-flex items-center gap-1.5 bg-surface2 border border-line rounded-lg px-2.5 py-1 text-[11.5px]">
                <Building2 size={12} className="text-accent" />
                <span className="mono font-bold text-accent">{u.code}</span>
                <span className="text-ink2 truncate max-w-52">{u.address}</span>
              </span>
            ))}
          </div>
          {data.maskNames && <div className="text-[11px] text-ink3 mt-2">{t('portalMaskNamesHint')}</div>}
        </div>

        <div className={`bg-surface border rounded-xl shadow-card p-4 sm:p-5 ${cr ? 'border-green' : 'border-red'}`}>
          <div className="text-[11.5px] font-bold text-ink2">
            {t('netBalance')} · <span className="text-ink3 font-semibold">{t('portalBalanceAsOf')} {fmtDate(data.asOf)}</span>
          </div>
          <div className="flex flex-wrap items-end justify-between gap-3 mt-1">
            <div className={`num text-[30px] sm:text-[36px] leading-none font-extrabold ${cr ? 'text-green' : 'text-red'}`}>
              {fmtMoney(Math.abs(totals.netBalance))}
              <span className="text-[14px] ms-1.5">{cr ? t('crL') : t('drL')}</span>
            </div>
            <div className="text-[12px] text-ink2">{cr ? t('owedToOwner') : t('settled')}</div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <StatCard tone="green" label={`${t('totalIncomeLbl')} (${t('crL')})`} value={fmtMoney(totals.totalIncome)} />
          <StatCard tone="red" label={`${t('totalExpensesLbl')} (${t('drL')})`} value={fmtMoney(totals.totalExpense)} />
          <StatCard tone="amber" label={t('commissionLbl')} value={fmtMoney(totals.commission)} />
          <StatCard tone="orange" label={t('keyHolderFeeCharged')} value={fmtMoney(totals.keyHolderFees)} />
        </div>

        {data.showOccupancy && (
        <div className="bg-surface border border-line rounded-xl shadow-card p-4">
          <div className="flex items-center gap-2 mb-3">
            <CalendarDays size={15} className="text-accent" />
            <h2 className="text-[14px] font-extrabold">{t('portalOccupancy')}</h2>
            <span className="text-[11px] text-ink3 ms-auto">{data.stays.length}</span>
          </div>
          {data.stays.length === 0 ? (
            <EmptyState text={t('portalNoUnits')} />
          ) : (
            <>
              <div className="flex flex-col gap-2 md:hidden">
                {data.stays.map((s) => (
                  <div key={s.key} className="border border-line rounded-lg p-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="mono text-[12.5px] font-bold text-accent">{s.unitCode}</span>
                      {payBadge(s.paymentStatus)}
                    </div>
                    <div className="text-[12.5px] font-semibold mt-1">{s.occupant || '—'}</div>
                    <div className="text-[11.5px] text-ink2 mt-0.5">{fmtDate(s.checkIn)} → {fmtDate(s.checkOut)}</div>
                    <div className="text-[11.5px] text-ink3 mt-0.5">
                      {s.typeLabel === 'reservation' ? t('resTypeReservation') : s.typeLabel === 'contract' ? t('resTypeContract') : t('resTypeOwner')}
                      {' · '}
                      {s.nights} {t('nightsDays')}
                    </div>
                    <div className="flex justify-between text-[11.5px] mt-1 pt-1 border-t border-line">
                      <span className="text-ink3">{t('amountPaidBal')}</span>
                      <span className="mono font-bold">{fmtMoney(s.amount)}</span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="hidden md:block overflow-auto">
                <table className="w-full text-[12px]">
                  <thead>
                    <tr className="text-ink3 text-[11px] uppercase tracking-wide">
                      <th className="text-start font-bold pb-2 pe-3">{t('unit')}</th>
                      <th className="text-start font-bold pb-2 pe-3">{t('occupant')}</th>
                      <th className="text-start font-bold pb-2 pe-3">{t('checkInOut')}</th>
                      <th className="text-end font-bold pb-2 pe-3">{t('nightsDays')}</th>
                      <th className="text-start font-bold pb-2 pe-3">{t('typeSource')}</th>
                      <th className="text-end font-bold pb-2 pe-3">{t('amount')}</th>
                      <th className="text-end font-bold pb-2 pe-3">{t('totalPaidLbl')}</th>
                      <th className="text-start font-bold pb-2">{t('filterPayStatusL')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.stays.map((s) => (
                      <tr key={s.key} className="border-t border-line">
                        <td className="py-2 pe-3">
                          <span className="mono font-bold text-accent">{s.unitCode}</span>
                        </td>
                        <td className="py-2 pe-3">
                          <div className="font-semibold">{s.occupant || '—'}</div>
                          {s.contact && <div className="text-[11px] text-ink3">{s.contact}</div>}
                        </td>
                        <td className="py-2 pe-3" dir="ltr">
                          {fmtDate(s.checkIn)} → {fmtDate(s.checkOut)}
                        </td>
                        <td className="py-2 pe-3 text-end mono">{s.nights}</td>
                        <td className="py-2 pe-3">{s.typeLabel === 'reservation' ? t('resTypeReservation') : s.typeLabel === 'contract' ? t('resTypeContract') : t('resTypeOwner')}</td>
                        <td className="py-2 pe-3 text-end mono">{fmtMoney(s.amount)}</td>
                        <td className="py-2 pe-3 text-end mono !text-green">{fmtMoney(s.paid)}</td>
                        <td className="py-2">{payBadge(s.paymentStatus)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
        )}

        <div className="bg-surface border border-line rounded-xl shadow-card p-4">
          <div className="flex items-center gap-2 mb-3">
            <FileText size={15} className="text-accent" />
            <h2 className="text-[14px] font-extrabold">{t('portalOwnerStmt')}</h2>
          </div>
          {data.statement.rows.length === 0 ? (
            <EmptyState text={t('noMovements')} />
          ) : (
            <>
              <div className="flex flex-col gap-2 md:hidden">
                {data.statement.rows.map((m, i) => (
                  <div key={i} className="border border-line rounded-lg p-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11.5px] text-ink3">{fmtDate(m.date)}</span>
                      <span className={`text-[12.5px] font-extrabold ${m.dr > 0 ? 'text-red' : 'text-green'}`}>
                        {m.dr > 0 ? `DR ${fmtMoney(m.dr)}` : `CR ${fmtMoney(m.cr)}`}
                      </span>
                    </div>
                    <div className="text-[12.5px] font-semibold mt-1">{m.movement}</div>
                    {m.desc && <div className="text-[11.5px] text-ink2 mt-0.5">{m.desc}</div>}
                    <div className="text-[11.5px] text-ink3 mt-0.5">
                      {m.unit}
                      {m.receipt ? ` · ${t('receiptN')} ${m.receipt}` : ''}
                    </div>
                    {m.balance !== null && (
                      <div className="text-[11.5px] mt-1 pt-1 border-t border-line">
                        {t('balanceRunning')}: <b>{fmtMoney(Math.abs(m.balance))}</b>{' '}
                        <span className={`font-extrabold ${m.balanceSide === 'DR' ? 'text-red' : 'text-green'}`}>{m.balanceSide}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <div className="hidden md:block overflow-auto">
                <table className="w-full text-[12px]">
                  <thead>
                    <tr className="text-ink3 text-[11px] uppercase tracking-wide">
                      <th className="text-start font-bold pb-2 pe-3">{t('date')}</th>
                      <th className="text-start font-bold pb-2 pe-3">{t('type')}</th>
                      <th className="text-start font-bold pb-2 pe-3">{t('unit')}</th>
                      <th className="text-start font-bold pb-2 pe-3">{t('movement')}</th>
                      <th className="text-start font-bold pb-2 pe-3">{t('description')}</th>
                      <th className="text-end font-bold pb-2 pe-3">{t('drL')}</th>
                      <th className="text-end font-bold pb-2 pe-3">{t('crL')}</th>
                      <th className="text-end font-bold pb-2">{t('balanceRunning')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.statement.rows.map((m, i) => (
                      <tr key={i} className="border-t border-line">
                        <td className="py-2 pe-3 mono">{fmtDate(m.date)}</td>
                        <td className="py-2 pe-3">{m.type}</td>
                        <td className="py-2 pe-3 mono font-bold text-accent">{m.unit}</td>
                        <td className="py-2 pe-3 font-semibold">{m.movement}</td>
                        <td className="py-2 pe-3">{m.desc || '—'}</td>
                        <td className={`py-2 pe-3 text-end mono ${m.dr > 0 ? 'text-red font-bold' : ''}`}>{m.dr > 0 ? fmtMoney(m.dr) : '—'}</td>
                        <td className={`py-2 pe-3 text-end mono ${m.cr > 0 ? 'text-green font-bold' : ''}`}>{m.cr > 0 ? fmtMoney(m.cr) : '—'}</td>
                        <td className="py-2 text-end mono font-bold">
                          {fmtMoney(Math.abs(m.balance || 0))}{' '}
                          <span className={`text-[10px] font-extrabold ${m.balanceSide === 'DR' ? 'text-red' : 'text-green'}`}>{m.balanceSide}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        <div className="text-center text-[10.5px] text-ink3 pb-4">{t('portalGeneratedNote')}</div>
      </div>
    </div>
  );
}
