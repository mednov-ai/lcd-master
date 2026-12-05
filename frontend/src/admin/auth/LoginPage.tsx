import { useState, type FormEvent } from 'react';
import { api, refreshCsrf, unwrap } from '../../api/client';
import { useSubmit } from '../../api/hooks';
import { t } from '../../i18n';
import { Button } from '../../ui/Button';
import { Field } from '../../ui/Field';
import { LcdLogo } from '../../ui/LcdLogo';
import { useAuth } from './auth';
import { getAssertion, passkeysSupported } from './webauthn';

function PasswordStep() {
  const { setState } = useAuth();
  const submit = useSubmit();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const state = await submit.run(() =>
      unwrap(api.POST('/api/v1/auth/password', { body: { username, password } })),
    );
    if (!state) return;
    await refreshCsrf();
    setState(state);
  }

  return (
    <form className="adm-login__form" onSubmit={onSubmit}>
      <Field
        label={t('admin.login.username')}
        name="username"
        autoComplete="username webauthn"
        autoCapitalize="none"
        value={username}
        onChange={(e) => setUsername(e.target.value)}
        error={submit.fieldErrors.username}
        required
      />
      <Field
        label={t('admin.login.password')}
        name="password"
        type="password"
        autoComplete="current-password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        error={submit.fieldErrors.password}
        required
      />
      <Button type="submit" busy={submit.busy} block>
        {t('admin.login.submit')}
      </Button>
    </form>
  );
}

function PasskeyStep() {
  const { setState, logout } = useAuth();
  const submit = useSubmit();
  const [cancelled, setCancelled] = useState(false);
  const supported = passkeysSupported();

  async function signIn() {
    setCancelled(false);
    const state = await submit.run(async () => {
      const options = await unwrap(api.POST('/api/v1/auth/passkey/options'));
      let credential;
      try {
        credential = await getAssertion(options as unknown as Record<string, unknown>);
      } catch {
        setCancelled(true);
        return undefined;
      }
      const body = { credential } as never;
      return unwrap(api.POST('/api/v1/auth/passkey', { body }));
    });
    if (!state) return;
    await refreshCsrf();
    setState(state);
  }

  return (
    <div className="adm-login__form">
      <h2 className="disp adm-login__step">{t('admin.login.passkeyTitle')}</h2>
      {supported ? <p>{t('admin.login.passkeyText')}</p> : <p>{t('admin.login.passkeyUnsupported')}</p>}
      {cancelled && <p className="muted">{t('admin.login.passkeyCancelled')}</p>}
      <Button busy={submit.busy} block disabled={!supported} onClick={() => void signIn()}>
        {t('admin.login.passkeyButton')}
      </Button>
      <Button variant="ghost" block onClick={() => void logout()}>
        {t('admin.login.otherUser')}
      </Button>
    </div>
  );
}

/**
 * Sign-in shown in place of any admin page: the address stays, so after sign-in the employee is
 * where the link pointed (specs/admin-workspace).
 */
export function LoginPage() {
  const { state } = useAuth();
  return (
    <main className="adm-login wrap">
      <LcdLogo size={64} />
      <h1 className="disp adm-login__title">{t('admin.login.title')}</h1>
      {state?.stage === 'PASSKEY_REQUIRED' ? <PasskeyStep /> : <PasswordStep />}
    </main>
  );
}
