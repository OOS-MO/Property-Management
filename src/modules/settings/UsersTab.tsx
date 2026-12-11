import React, { useState } from 'react';
import { useDataStore } from '../../store/data';
import { useSettingsStore } from '../../store/settings';
import { useAuthStore } from '../../store/auth';
import { useLangStore, t } from '../../lib/i18n';
import { toast } from '../../store/toast';
import { confirmDialog } from '../../components/ui/Confirm';
import { Button, Checkbox, Divider, Field, FormRow, Input, Select } from '../../components/ui/primitives';
import { Badge } from '../../components/ui/feedback';
import { Modal } from '../../components/ui/Modal';
import { PERM_KEYS } from '../../types/models';
import { createUserAsAdmin, deleteUser, updateUser, UserCreationError } from '../../services/users';
import { fetchSettingsOnce } from '../../store/settings';

/* ============================================================
   USERS & PERMISSIONS — max 10, role oos/user, 12 permission keys.
   New-user creation re-authenticates the admin (see services/users).
   ============================================================ */

interface UserDraft {
  id?: string;
  name: string;
  username: string;
  password: string;
  role: 'oos' | 'user';
  perms: Record<string, boolean>;
}

export function UsersTab() {
  const { users, refresh } = useDataStore();
  const currentUser = useAuthStore((s) => s.currentUser);
  const [editing, setEditing] = useState<UserDraft | null>(null);
  const [reauthFor, setReauthFor] = useState<UserDraft | null>(null);

  const permCount = (u: { permissions?: Record<string, boolean> }) =>
    u.permissions ? Object.values(u.permissions).filter(Boolean).length : 0;

  return (
    <div className="bg-surface border border-line rounded-lg shadow-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div className="font-bold text-[14px]">
          {t('usersLimit')} ({users.length}/10)
        </div>
        {users.length < 10 ? (
          <Button
            variant="primary"
            size="sm"
            onClick={() =>
              setEditing({ name: '', username: '', password: '', role: 'user', perms: Object.fromEntries(PERM_KEYS.map((k) => [k, false])) })
            }
          >
            {t('newUser')}
          </Button>
        ) : (
          <span className="text-[12px] text-ink3">{t('maxUsers')}</span>
        )}
      </div>
      <p className="text-[12px] text-ink3 mb-3">{t('selectTabsHint')}</p>

      <div className="overflow-auto border border-line rounded-lg">
        <table className="w-full text-[13px] border-separate border-spacing-0" style={{ minWidth: '640px' }}>
          <thead>
            <tr>
              <th className="sticky top-0 bg-surface2 text-ink2 text-[11.5px] font-bold text-start px-3 h-10 border-b border-line2">{t('name')}</th>
              <th className="sticky top-0 bg-surface2 text-ink2 text-[11.5px] font-bold text-start px-3 h-10 border-b border-line2">{t('usernameL')}</th>
              <th className="sticky top-0 bg-surface2 text-ink2 text-[11.5px] font-bold text-start px-3 h-10 border-b border-line2">{t('roleL')}</th>
              <th className="sticky top-0 bg-surface2 text-ink2 text-[11.5px] font-bold text-center px-3 h-10 border-b border-line2">{t('permissionsL')}</th>
              <th className="sticky top-0 bg-surface2 text-ink2 text-[11.5px] font-bold text-start px-3 h-10 border-b border-line2 w-28">{t('actions')}</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="hover:bg-surface2/60">
                <td className="px-3 py-2.5 border-b border-line">
                  <b>{u.name}</b>
                  {u.id === currentUser?.id && <Badge tone="green" className="ms-2">YOU</Badge>}
                </td>
                <td className="px-3 py-2.5 border-b border-line mono text-[12.5px]">{u.username}</td>
                <td className="px-3 py-2.5 border-b border-line">
                  {u.role === 'oos' ? <Badge tone="indigo">OOS ADMIN</Badge> : <Badge tone="blue">USER</Badge>}
                </td>
                <td className="px-3 py-2.5 border-b border-line text-center">
                  {u.role === 'oos' ? <Badge tone="green">ALL</Badge> : <Badge>{permCount(u)}/{PERM_KEYS.length}</Badge>}
                </td>
                <td className="px-3 py-2.5 border-b border-line">
                  <div className="flex gap-1">
                    <button
                      title={t('edit')}
                      onClick={() =>
                        setEditing({
                          id: u.id,
                          name: u.name || '',
                          username: u.username || '',
                          password: '',
                          role: u.role || 'user',
                          perms: { ...(u.permissions || {}) },
                        })
                      }
                      className="w-7 h-7 rounded-md grid place-items-center text-ink2 hover:text-accent hover:bg-accent-fade"
                    >
                      <span className="text-[13px] font-bold">E</span>
                    </button>
                    {u.id !== currentUser?.id && (
                      <button
                        title={t('del')}
                        onClick={async () => {
                          const ok = await confirmDialog(t('deleteUserQ'), true);
                          if (!ok) return;
                          try {
                            await deleteUser(u.id);
                            toast(t('userDeletedL'), 'success');
                            refresh('users');
                          } catch (e) {
                            toast('Delete failed: ' + (e as Error).message, 'error');
                          }
                        }}
                        className="w-7 h-7 rounded-md grid place-items-center text-red hover:bg-[#FDECEC]"
                      >
                        <span className="text-[13px] font-bold">X</span>
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editing && (
        <UserModal
          key={editing.id || 'new'}
          draft={editing}
          usersCount={users.length}
          onClose={() => setEditing(null)}
          onNeedReauth={(d) => {
            setEditing(null);
            setReauthFor(d);
          }}
          onSaved={() => refresh('users')}
        />
      )}

      {reauthFor && (
        <ReauthModal
          draft={reauthFor}
          onClose={() => setReauthFor(null)}
          onDone={() => {
            setReauthFor(null);
            refresh('users');
          }}
        />
      )}
    </div>
  );
}

function UserModal({
  draft,
  usersCount,
  onClose,
  onNeedReauth,
  onSaved,
}: {
  draft: UserDraft;
  usersCount: number;
  onClose: () => void;
  onNeedReauth: (d: UserDraft) => void;
  onSaved: () => void;
}) {
  const isEdit = !!draft.id;
  const [name, setName] = useState(draft.name);
  const [username, setUsername] = useState(draft.username);
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'oos' | 'user'>(draft.role);
  const [perms, setPerms] = useState<Record<string, boolean>>(
    role === 'oos' ? Object.fromEntries(PERM_KEYS.map((k) => [k, true])) : draft.perms,
  );

  const save = async () => {
    if (!name.trim() || !username.trim()) {
      toast(t('clientNameReq'), 'error');
      return;
    }
    if (!isEdit && (!password || password.length < 6)) {
      toast(t('passwordReq'), 'error');
      return;
    }
    if (isEdit) {
      try {
        await updateUser(draft.id!, { name: name.trim(), role, permissions: role === 'oos' ? Object.fromEntries(PERM_KEYS.map((k) => [k, true])) : perms });
        toast(t('userSavedL'), 'success');
        onSaved();
        onClose();
      } catch (e) {
        toast('Save failed: ' + (e as Error).message, 'error');
      }
    } else {
      if (usersCount >= 10) {
        toast(t('maxUsers'), 'error');
        return;
      }
      // proceed to re-auth modal (creation signs the admin out briefly)
      onNeedReauth({ name: name.trim(), username: username.trim(), password, role, perms: role === 'oos' ? Object.fromEntries(PERM_KEYS.map((k) => [k, true])) : perms });
    }
  };

  const permLabels: Record<string, string> = {
    dashboard: t('permDashboard'), grid: t('permGrid'), units: t('permUnits'), owner_agreements: t('permAgreements'),
    contracts: t('permContracts'), clients: t('permClients'), payments: t('permPayments'), reports: t('permReports'),
    owner_statement: t('permOwnerStatement'), tenant_statement: t('permTenantStatement'), aging: t('permAging'), settings: t('permSettings'),
  };

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={isEdit ? t('editUserL') : t('newUser')}
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button variant="primary" size="sm" onClick={save}>
            {t('save')}
          </Button>
        </>
      }
    >
      <FormRow>
        <Field label={`${t('fullName')} *`}>
          <Input value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label={`${t('usernameL')} *`}>
          <Input dir="ltr" value={username} readOnly={isEdit} onChange={(e) => setUsername(e.target.value)} className={isEdit ? 'bg-surface2' : ''} />
        </Field>
      </FormRow>
      <FormRow>
        <Field label={`${t('passwordL')} ${isEdit ? t('passwordKeep') : '*'}`}>
          <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder={isEdit ? '' : t('passwordReq')} />
        </Field>
        <Field label={t('roleL')}>
          <Select
            value={role}
            onChange={(e) => {
              const r = e.target.value as 'oos' | 'user';
              setRole(r);
              if (r === 'oos') setPerms(Object.fromEntries(PERM_KEYS.map((k) => [k, true])));
            }}
          >
            <option value="user">{t('roleUser')}</option>
            <option value="oos">{t('roleOos')}</option>
          </Select>
        </Field>
      </FormRow>

      <Divider />

      <div className="flex items-center gap-3 mb-2">
        <div className="font-bold text-[13px]">{t('permissionsL')}</div>
        <label className="flex items-center gap-1.5 text-[12px] text-accent cursor-pointer">
          <input
            type="checkbox"
            checked={PERM_KEYS.every((k) => perms[k])}
            onChange={(e) => setPerms(Object.fromEntries(PERM_KEYS.map((k) => [k, e.target.checked])))}
            className="w-4 h-4 accent-[var(--accent)]"
          />
          {t('grantAll')}
        </label>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 bg-surface2 border border-line rounded-lg p-4">
        {PERM_KEYS.map((k) => (
          <Checkbox key={k} label={permLabels[k] || k} checked={role === 'oos' || !!perms[k]} onChange={(v) => setPerms((prev) => ({ ...prev, [k]: v }))} />
        ))}
      </div>
      <p className="text-[11px] text-ink3 mt-2">{t('selectTabsHint')}</p>
    </Modal>
  );
}

function ReauthModal({ draft, onClose, onDone }: { draft: UserDraft; onClose: () => void; onDone: () => void }) {
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const currentUser = useAuthStore((s) => s.currentUser);
  const loadUsers = useDataStore((s) => s.loadUsers);
  void useLangStore((s) => s.lang);

  const create = async () => {
    if (!pw) {
      toast(t('passwordReq'), 'error');
      return;
    }
    if (!currentUser?.email) return;
    setBusy(true);
    try {
      await createUserAsAdmin(
        { name: draft.name, username: draft.username, password: draft.password, role: draft.role, perms: draft.perms },
        currentUser.email,
        pw,
      );
      await fetchSettingsOnce();
      await loadUsers();
      toast(`"${draft.name}" ${t('userCreatedL')}`, 'success');
      onDone();
    } catch (err) {
      if (err instanceof UserCreationError) {
        toast(t(err.i18nKey) !== err.i18nKey ? t(err.i18nKey) : err.i18nKey === 'userNameTakenL' ? t('userNameTakenL') : t('loginError'), 'error');
      } else {
        toast('Save failed: ' + (err as Error).message, 'error');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={t('reauthTitle')}
      size="sm"
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button variant="primary" size="sm" disabled={busy} onClick={create}>
            {t('confirmCreate')}
          </Button>
        </>
      }
    >
      <p className="text-[13px] text-ink2 mb-4 leading-relaxed">{t('reauthHint')}</p>
      <Field label={t('yourAdminPw')}>
        <Input type="password" value={pw} autoFocus onChange={(e) => setPw(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && create()} />
      </Field>
    </Modal>
  );
}
