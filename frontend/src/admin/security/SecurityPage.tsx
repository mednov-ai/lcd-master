import { useState, type FormEvent } from 'react';
import { api, refreshCsrf, unwrap } from '../../api/client';
import { useQuery, useSubmit } from '../../api/hooks';
import { t } from '../../i18n';
import { formatDay } from '../../track/format';
import { Button } from '../../ui/Button';
import { Field } from '../../ui/Field';
import { useToast } from '../../ui/Toast';
import { useAuth } from '../auth/auth';
import { createCredential, passkeysSupported } from '../auth/webauthn';

const loadPasskeys = (signal: AbortSignal) => unwrap(api.GET('/api/v1/admin/security/passkeys', { signal }));

function AddPasskey({ onAdded }: { onAdded: () => Promise<void> }) {
  const { showMessage } = useToast();
  const submit = useSubmit();
  const [label, setLabel] = useState('');

  async function add(event: FormEvent) {
    event.preventDefault();
    const done = await submit.run(async () => {
      const options = await unwrap(api.POST('/api/v1/admin/security/passkeys/options'));
      const credential = await createCredential(options as unknown as Record<string, unknown>);
      const body = { credential, label } as never;
      await unwrap(api.POST('/api/v1/admin/security/passkeys', { body }));
      return true;
    });
    if (!done) return;
    setLabel('');
    showMessage(t('admin.security.added'));
    await onAdded();
  }

  if (!passkeysSupported()) return null;
  return (
    <form className="adm-row" onSubmit={add}>
      <Field
        label={t('admin.security.label')}
        hint={t('admin.security.labelHint')}
        value={label}
        onChange={(e) => setLabel(e.target.value)}
        error={submit.fieldErrors.label}
        required
      />
      <Button type="submit" busy={submit.busy}>
        {t('admin.security.add')}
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
  const keys = query.data ?? [];
  const last = keys.length === 1;

  async function changed() {
    query.reload();
    await refresh();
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
        {keys.map((key) => (
          <li key={key.id} className="adm-list__row">
            <span className="adm-list__main">{key.label}</span>
            <Button variant="ghost" busy={submit.busy} onClick={() => void remove(key.id)}>
              {t('admin.security.delete')}
            </Button>
            <span className="adm-list__sub">
              {t('admin.security.lastUsed', { date: formatDay(key.lastUsed) })}
            </span>
          </li>
        ))}
      </ul>
      {last && (
        <Field
          label={t('admin.security.passwordForLast')}
          type="password"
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
      <Field
        label={t('admin.security.current')}
        type="password"
        autoComplete="current-password"
        value={current}
        onChange={(e) => setCurrent(e.target.value)}
        error={submit.fieldErrors.current}
        required
      />
      <Field
        label={t('admin.security.next')}
        type="password"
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
      <PasswordForm />
    </section>
  );
}
