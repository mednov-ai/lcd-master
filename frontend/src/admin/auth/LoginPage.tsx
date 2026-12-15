import { useState, type FormEvent } from 'react';
import { api, refreshCsrf, unwrap } from '../../api/client';
import { useSubmit } from '../../api/hooks';
import { t } from '../../i18n';
import { Button } from '../../ui/Button';
import { Field } from '../../ui/Field';
import { PasswordField } from '../../ui/PasswordField';
import { LcdLogo } from '../../ui/LcdLogo';
import { forgetLater } from '../security/PasskeyOffer';
import { useAuth, type AuthState } from './auth';
import { usePrepared } from './prepared';
import { getAssertion, passkeysSupported } from './webauthn';

type Json = Record<string, unknown>;

const loadRequestOptions = async () =>
  (await unwrap(api.POST('/api/v1/auth/passkey/options'))) as unknown as Json;

async function passkeySignIn(options: Json): Promise<AuthState> {
  const credential = await getAssertion(options);
  const body = { credential } as never;
  return unwrap(api.POST('/api/v1/auth/passkey', { body }));
}

/**
 * Right after the password the passkey window opens by itself (Chrome, Edge). A browser that wants
 * a press for it (Safari) refuses: then the passkey step shows its button, nothing is reported.
 */
async function automaticPasskey(): Promise<AuthState | undefined> {
  try {
    const state = await passkeySignIn(await loadRequestOptions());
    await refreshCsrf();
    return state;
  } catch {
    return undefined;
  }
}

function PasswordStep({ onAutomaticTried }: { onAutomaticTried: () => void }) {
  const { setState } = useAuth();
  const submit = useSubmit();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const state = await submit.run(async () => {
      const answer = await unwrap(api.POST('/api/v1/auth/password', { body: { username, password } }));
      await refreshCsrf();
      if (answer.stage !== 'PASSKEY_REQUIRED' || !passkeysSupported()) return answer;
      onAutomaticTried();
      return (await automaticPasskey()) ?? answer;
    });
    if (!state) return;
    forgetLater();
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

function PasskeyStep({ automaticTried }: { automaticTried: boolean }) {
  const { setState, logout } = useAuth();
  const submit = useSubmit();
  const [cancelled, setCancelled] = useState(false);
  const supported = passkeysSupported();
  const options = usePrepared(loadRequestOptions, supported);

  /** One try with the prepared options; a cancelled window is not an error, just a note. */
  async function attempt(): Promise<AuthState | undefined> {
    try {
      const ready = await options.take();
      let credential;
      try {
        credential = await getAssertion(ready);
      } catch {
        setCancelled(true);
        return undefined;
      }
      return await unwrap(api.POST('/api/v1/auth/passkey', { body: { credential } as never }));
    } finally {
      options.done();
    }
  }

  async function signIn() {
    setCancelled(false);
    const state = await submit.run(attempt);
    if (!state) return;
    await refreshCsrf();
    setState(state);
  }

  let text = t('admin.login.passkeyText');
  if (!supported) text = t('admin.login.passkeyUnsupported');
  else if (automaticTried) text = t('admin.login.passkeyRetry');
  return (
    <div className="adm-login__form">
      <h2 className="disp adm-login__step">{t('admin.login.passkeyTitle')}</h2>
      <p>{text}</p>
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
  const [automaticTried, setAutomaticTried] = useState(false);
  return (
    <main className="adm-login wrap">
      <LcdLogo size={64} />
      <h1 className="disp adm-login__title">{t('admin.login.title')}</h1>
      {state?.stage === 'PASSKEY_REQUIRED' ? (
        <PasskeyStep automaticTried={automaticTried} />
      ) : (
        <PasswordStep onAutomaticTried={() => setAutomaticTried(true)} />
      )}
    </main>
  );
}
