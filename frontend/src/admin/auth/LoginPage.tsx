import { useCallback, useState, type FormEvent } from 'react';
import { api, refreshCsrf, unwrap } from '../../api/client';
import { useSubmit } from '../../api/hooks';
import { t } from '../../i18n';
import { Button } from '../../ui/Button';
import { Field } from '../../ui/Field';
import { PasswordField } from '../../ui/PasswordField';
import { LcdLogo } from '../../ui/LcdLogo';
import { forgetLater } from '../security/PasskeyOffer';
import { useAuth, type AuthState } from './auth';
import { PasskeySignIn } from './PasskeySignIn';

/** Username and password: enough on their own, passkeys or not (specs/admin-auth). */
function PasswordForm({ onSignedIn }: { onSignedIn: (state: AuthState) => void }) {
  const submit = useSubmit();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const state = await submit.run(async () => {
      const answer = await unwrap(api.POST('/api/v1/auth/password', { body: { username, password } }));
      await refreshCsrf();
      return answer;
    });
    if (state) onSignedIn(state);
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
      <PasswordField
        label={t('admin.login.password')}
        name="password"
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

/**
 * Sign-in shown in place of any admin page: the address stays, so after sign-in the employee is
 * where the link pointed (specs/admin-workspace). Password or passkey, either one opens the admin.
 */
export function LoginPage() {
  const { setState } = useAuth();
  const onSignedIn = useCallback(
    (state: AuthState) => {
      forgetLater();
      setState(state);
    },
    [setState],
  );
  return (
    <main className="adm-login wrap">
      <LcdLogo size={64} />
      <h1 className="disp adm-login__title">{t('admin.login.title')}</h1>
      <PasswordForm onSignedIn={onSignedIn} />
      <PasskeySignIn onSignedIn={onSignedIn} />
    </main>
  );
}
