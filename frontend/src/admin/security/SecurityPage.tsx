import { useState, type FormEvent } from 'react';
import { api, refreshCsrf, unwrap } from '../../api/client';
import { useQuery, useSubmit } from '../../api/hooks';
import { t } from '../../i18n';
import { formatDay } from '../../track/format';
import { Button } from '../../ui/Button';
import { Field } from '../../ui/Field';
import { PasswordField } from '../../ui/PasswordField';
import { useToast } from '../../ui/Toast';
import { useAuth } from '../auth/auth';
import { PushBlock } from './PushBlock';
import { TelegramLink } from './TelegramLink';
import { useAddPasskey } from './useAddPasskey';

const loadPasskeys = (signal: AbortSignal) => unwrap(api.GET('/api/v1/admin/security/passkeys', { signal }));

function AddPasskey({ onAdded }: { onAdded: () => Promise<void> }) {
  const { supported, add, busy } = useAddPasskey(onAdded);
  if (!supported) return null;
  return (
    <div className="adm-row">
      <Button busy={busy} onClick={() => void add()}>
        {t('admin.security.add')}
      </Button>
      <span className="muted adm-small">{t('admin.security.addHint')}</span>
    </div>
  );
}

interface PasskeyItem {
  id: string;
  label: string;
  lastUsed: string;
}

/** The name the server gave can be changed: the row turns into a field with "Save" and "Cancel". */
function Rename({ item, onDone }: { item: PasskeyItem; onDone: (saved: boolean) => Promise<void> }) {
  const submit = useSubmit();
  const [label, setLabel] = useState(item.label);

  async function save(event: FormEvent) {
    event.preventDefault();
    const done = await submit.run(async () => {
      const params = { path: { id: item.id } };
      await unwrap(api.PATCH('/api/v1/admin/security/passkeys/{id}', { params, body: { label } }));
      return true;
    });
    if (done) await onDone(true);
  }

  return (
    <form className="adm-row adm-list__edit" onSubmit={save}>
      <Field
        label={t('admin.security.label')}
        value={label}
        onChange={(e) => setLabel(e.target.value)}
        error={submit.fieldErrors.label}
        required
        autoFocus
      />
      <Button type="submit" busy={submit.busy}>
        {t('admin.security.save')}
      </Button>
      <Button variant="ghost" onClick={() => void onDone(false)}>
        {t('admin.security.cancel')}
      </Button>
    </form>
  );
}

function Passkeys() {
  const { showMessage } = useToast();
  const { refresh } = useAuth();
  const query = useQuery(loadPasskeys);
  const submit = useSubmit();
  const [password, setPassword] = useState('');
  const [editing, setEditing] = useState<string>();
  const keys = query.data ?? [];
  const last = keys.length === 1;

  async function changed() {
    query.reload();
    await refresh();
  }

  async function renamed(saved: boolean) {
    setEditing(undefined);
    if (!saved) return;
    showMessage(t('admin.security.renamed'));
    query.reload();
  }

  async function remove(id: string) {
    const body = last ? { password } : {};
    const done = await submit.run(async () => {
      await unwrap(api.DELETE('/api/v1/admin/security/passkeys/{id}', { params: { path: { id } }, body }));
      return true;
    });
    if (!done) return;
    setPassword('');
    showMessage(t('admin.security.deleted'));
    await changed();
  }

  return (
    <section className="adm-section">
      <h2 className="disp adm-h2">{t('admin.security.passkeys')}</h2>
      <p className="muted">{t('admin.security.passkeysText')}</p>
      {query.data && keys.length === 0 && <p>{t('admin.security.none')}</p>}
      <ul className="adm-list">
        {keys.map((key) =>
          editing === key.id ? (
            <li key={key.id}>
              <Rename item={key} onDone={renamed} />
            </li>
          ) : (
            <li key={key.id} className="adm-list__row">
              <span className="adm-list__main">{key.label}</span>
              <span className="adm-list__side">
                <Button variant="ghost" onClick={() => setEditing(key.id)}>
                  {t('admin.security.rename')}
                </Button>
                <Button variant="ghost" busy={submit.busy} onClick={() => void remove(key.id)}>
                  {t('admin.security.delete')}
                </Button>
              </span>
              <span className="adm-list__sub">
                {t('admin.security.lastUsed', { date: formatDay(key.lastUsed) })}
              </span>
            </li>
          ),
        )}
      </ul>
      {last && (
        <PasswordField
          label={t('admin.security.passwordForLast')}
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={submit.fieldErrors.password}
        />
      )}
      <AddPasskey onAdded={changed} />
    </section>
  );
}

function PasswordForm() {
  const { showMessage } = useToast();
  const submit = useSubmit();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const done = await submit.run(async () => {
      await unwrap(api.POST('/api/v1/admin/security/password', { body: { current, next } }));
      return true;
    });
    if (!done) return;
    await refreshCsrf();
    setCurrent('');
    setNext('');
    showMessage(t('admin.security.changed'));
  }

  return (
    <form className="adm-section adm-form" onSubmit={onSubmit}>
      <h2 className="disp adm-h2">{t('admin.security.passwordTitle')}</h2>
      <PasswordField
        label={t('admin.security.current')}
        autoComplete="current-password"
        value={current}
        onChange={(e) => setCurrent(e.target.value)}
        error={submit.fieldErrors.current}
        required
      />
      <PasswordField
        label={t('admin.security.next')}
        autoComplete="new-password"
        value={next}
        onChange={(e) => setNext(e.target.value)}
        error={submit.fieldErrors.next}
        required
      />
      <div>
        <Button type="submit" busy={submit.busy}>
          {t('admin.staff.save')}
        </Button>
      </div>
    </form>
  );
}

export function SecurityPage() {
  return (
    <section className="adm-page">
      <h1 className="disp adm-title">{t('admin.security.title')}</h1>
      <Passkeys />
      <PushBlock />
      <TelegramLink />
      <PasswordForm />
    </section>
  );
}
