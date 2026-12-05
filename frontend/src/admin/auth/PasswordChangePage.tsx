import { useState, type FormEvent } from 'react';
import { api, refreshCsrf, unwrap } from '../../api/client';
import { useSubmit } from '../../api/hooks';
import { t } from '../../i18n';
import { Button } from '../../ui/Button';
import { Field } from '../../ui/Field';
import { LcdLogo } from '../../ui/LcdLogo';
import { useAuth } from './auth';

/** Until a temporary password is changed nothing else is open (specs/staff-roles). */
export function PasswordChangePage() {
  const { refresh, logout } = useAuth();
  const submit = useSubmit();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [repeat, setRepeat] = useState('');
  const mismatch = repeat.length > 0 && repeat !== next;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (mismatch) return;
    const done = await submit.run(async () => {
      await unwrap(api.POST('/api/v1/admin/security/password', { body: { current, next } }));
      return true;
    });
    if (!done) return;
    await refreshCsrf();
    await refresh();
  }

  return (
    <main className="adm-login wrap">
      <LcdLogo size={64} />
      <h1 className="disp adm-login__title">{t('admin.password.title')}</h1>
      <p className="adm-login__text">{t('admin.password.text')}</p>
      <form className="adm-login__form" onSubmit={onSubmit}>
        <Field
          label={t('admin.password.current')}
          type="password"
          autoComplete="current-password"
          value={current}
          onChange={(e) => setCurrent(e.target.value)}
          error={submit.fieldErrors.current}
          required
        />
        <Field
          label={t('admin.password.next')}
          type="password"
          autoComplete="new-password"
          value={next}
          onChange={(e) => setNext(e.target.value)}
          error={submit.fieldErrors.next}
          required
        />
        <Field
          label={t('admin.password.repeat')}
          type="password"
          autoComplete="new-password"
          value={repeat}
          onChange={(e) => setRepeat(e.target.value)}
          error={mismatch ? t('admin.password.mismatch') : undefined}
          required
        />
        <Button type="submit" busy={submit.busy} block disabled={mismatch}>
          {t('admin.password.submit')}
        </Button>
        <Button variant="ghost" block onClick={() => void logout()}>
          {t('admin.menu.logout')}
        </Button>
      </form>
    </main>
  );
}
