import { useState, type FormEvent } from 'react';
import { api, unwrap } from '../../api/client';
import { useQuery, useSubmit } from '../../api/hooks';
import type { components } from '../../api/schema';
import { t } from '../../i18n';
import { Button } from '../../ui/Button';
import { Field } from '../../ui/Field';
import { LcdLoader } from '../../ui/LcdLogo';
import { useToast } from '../../ui/Toast';
import type { Role } from '../auth/auth';

type StaffView = components['schemas']['StaffView'];

const ROLES: Role[] = ['ADMIN', 'MASTER', 'SELLER'];

const loadStaff = (signal: AbortSignal) => unwrap(api.GET('/api/v1/admin/staff', { signal }));
const loadTelegram = (signal: AbortSignal) => unwrap(api.GET('/api/v1/admin/telegram/staff', { signal }));

interface RoleChecksProps {
  value: Role[];
  onChange: (roles: Role[]) => void;
  error?: string;
}

/** Roles combine freely: a seller can also be a master (specs/staff-roles). */
function RoleChecks({ value, onChange, error }: RoleChecksProps) {
  function toggle(role: Role) {
    if (value.includes(role)) onChange(value.filter((r) => r !== role));
    else onChange([...value, role]);
  }
  return (
    <fieldset className="adm-checks">
      <legend className="field__label">{t('admin.staff.roles')}</legend>
      {ROLES.map((role) => (
        <label key={role} className="adm-check">
          <input type="checkbox" checked={value.includes(role)} onChange={() => toggle(role)} />
          {t(`admin.roles.${role}`)}
        </label>
      ))}
      {error && (
        <span className="field__error" role="alert">
          {error}
        </span>
      )}
    </fieldset>
  );
}

function CreateForm({ onDone }: { onDone: () => void }) {
  const { showMessage } = useToast();
  const submit = useSubmit();
  const [username, setUsername] = useState('');
  const [name, setName] = useState('');
  const [roles, setRoles] = useState<Role[]>([]);
  const [password, setPassword] = useState('');

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const body = { username, name, roles, temporaryPassword: password };
    const created = await submit.run(() => unwrap(api.POST('/api/v1/admin/staff', { body })));
    if (!created) return;
    setUsername('');
    setName('');
    setRoles([]);
    setPassword('');
    showMessage(t('admin.staff.created'));
    onDone();
  }

  const errors = submit.fieldErrors;
  return (
    <form className="adm-section adm-form" onSubmit={onSubmit}>
      <h2 className="disp adm-h2">{t('admin.staff.create')}</h2>
      <div className="adm-grid2">
        <Field
          label={t('admin.staff.username')}
          value={username}
          autoComplete="off"
          onChange={(e) => setUsername(e.target.value)}
          error={errors.username}
          required
        />
        <Field
          label={t('admin.staff.name')}
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={errors.name}
          required
        />
      </div>
      <RoleChecks value={roles} onChange={setRoles} error={errors.roles} />
      <Field
        label={t('admin.staff.tempPassword')}
        hint={t('admin.staff.tempHint')}
        value={password}
        autoComplete="new-password"
        onChange={(e) => setPassword(e.target.value)}
        error={errors.temporaryPassword}
        required
      />
      <div>
        <Button type="submit" busy={submit.busy}>
          {t('admin.staff.create')}
        </Button>
      </div>
    </form>
  );
}

/** The administrator drops the Telegram of an employee: requests stop coming to it. */
function UnlinkTelegram({ accountId, onDone }: { accountId: string; onDone: () => void }) {
  const { showMessage } = useToast();
  const submit = useSubmit();
  async function unlink() {
    const params = { path: { accountId } };
    const done = await submit.run(async () => {
      await unwrap(api.DELETE('/api/v1/admin/telegram/staff/{accountId}', { params }));
      return true;
    });
    if (!done) return;
    showMessage(t('admin.staff.telegramUnlinked'));
    onDone();
  }
  return (
    <Button variant="ghost" busy={submit.busy} onClick={() => void unlink()}>
      {t('admin.staff.unlinkTelegram')}
    </Button>
  );
}

interface EditProps {
  member: StaffView;
  telegram: boolean;
  onDone: () => void;
  onCancel: () => void;
}

function EditForm({ member, telegram, onDone, onCancel }: EditProps) {
  const { showMessage } = useToast();
  const submit = useSubmit();
  const [name, setName] = useState(member.name);
  const [roles, setRoles] = useState<Role[]>(member.roles);
  const [password, setPassword] = useState('');
  const path = { params: { path: { id: member.id } } };

  async function save(enabled: boolean) {
    const body = { name, roles, enabled, version: member.version };
    const saved = await submit.run(() => unwrap(api.PUT('/api/v1/admin/staff/{id}', { ...path, body })));
    if (!saved) return;
    showMessage(t('admin.staff.saved'));
    onDone();
  }

  async function reset() {
    const body = { temporaryPassword: password };
    const done = await submit.run(async () => {
      await unwrap(api.POST('/api/v1/admin/staff/{id}/password', { ...path, body }));
      return true;
    });
    if (!done) return;
    showMessage(t('admin.staff.resetDone'));
    onDone();
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void save(member.enabled);
  }

  const errors = submit.fieldErrors;
  return (
    <form className="adm-form adm-edit" onSubmit={onSubmit}>
      <Field
        label={t('admin.staff.name')}
        value={name}
        onChange={(e) => setName(e.target.value)}
        error={errors.name}
        required
      />
      <RoleChecks value={roles} onChange={setRoles} error={errors.roles} />
      <div className="adm-actions">
        <Button type="submit" busy={submit.busy}>
          {t('admin.staff.save')}
        </Button>
        <Button variant="ghost" busy={submit.busy} onClick={() => void save(!member.enabled)}>
          {member.enabled ? t('admin.staff.disable') : t('admin.staff.enable')}
        </Button>
        {telegram && <UnlinkTelegram accountId={member.id} onDone={onDone} />}
        <Button variant="ghost" onClick={onCancel}>
          {t('admin.staff.cancel')}
        </Button>
      </div>
      {submit.stale && <p className="adm-note">{t('error.stale')}</p>}
      <div className="adm-row">
        <Field
          label={t('admin.staff.tempPassword')}
          hint={t('admin.staff.tempHint')}
          value={password}
          autoComplete="new-password"
          onChange={(e) => setPassword(e.target.value)}
          error={errors.temporaryPassword}
        />
        <Button variant="dark" busy={submit.busy} disabled={!password} onClick={() => void reset()}>
          {t('admin.staff.reset')}
        </Button>
      </div>
    </form>
  );
}

interface RowProps {
  member: StaffView;
  telegram: boolean;
  onChanged: () => void;
}

function MemberRow({ member, telegram, onChanged }: RowProps) {
  const [editing, setEditing] = useState(false);
  function done() {
    setEditing(false);
    onChanged();
  }
  return (
    <li className="adm-list__row">
      <span className="adm-list__main">
        {member.name} <span className="muted">{member.username}</span>
      </span>
      {!editing && (
        <Button variant="ghost" onClick={() => setEditing(true)}>
          {t('admin.staff.edit')}
        </Button>
      )}
      <span className="adm-list__sub">
        {member.roles.map((role) => (
          <span key={role} className="adm-chip">
            {t(`admin.roles.${role}`)}
          </span>
        ))}
        {!member.enabled && <span className="adm-chip adm-chip--dark">{t('admin.staff.disabled')}</span>}
        {member.mustChangePassword && <span className="adm-chip">{t('admin.staff.mustChange')}</span>}
        {telegram && <span className="adm-chip">{t('admin.staff.telegram')}</span>}
      </span>
      {editing && (
        <EditForm member={member} telegram={telegram} onDone={done} onCancel={() => setEditing(false)} />
      )}
    </li>
  );
}

/** Administrators only: accounts, roles, switching off, temporary passwords. */
export function StaffPage() {
  const query = useQuery(loadStaff);
  const telegram = useQuery(loadTelegram);
  const linked = telegram.data?.accountIds ?? [];
  function changed() {
    query.reload();
    telegram.reload();
  }
  return (
    <section className="adm-page">
      <h1 className="disp adm-title">{t('admin.staff.title')}</h1>
      {query.showLoader && <LcdLoader />}
      <ul className="adm-list">
        {(query.data ?? []).map((member) => (
          <MemberRow
            key={`${member.id}-${member.version}`}
            member={member}
            telegram={linked.includes(member.id)}
            onChanged={changed}
          />
        ))}
      </ul>
      <CreateForm onDone={query.reload} />
    </section>
  );
}
