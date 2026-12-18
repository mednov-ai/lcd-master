import { useCallback, useEffect, useRef } from 'react';
import { api, refreshCsrf, unwrap } from '../../api/client';
import { useSubmit } from '../../api/hooks';
import { t } from '../../i18n';
import { Button } from '../../ui/Button';
import type { AuthState } from './auth';
import { conditionalAvailable, getAssertion, passkeysSupported } from './webauthn';

type Json = Record<string, unknown>;

/** Server options live 5 minutes; fresh ones are fetched a minute earlier. */
const FRESH_MS = 4 * 60 * 1000;

const loadOptions = async () => (await unwrap(api.POST('/api/v1/auth/passkey/options'))) as unknown as Json;

async function sendAssertion(credential: Json): Promise<AuthState> {
  const state = await unwrap(api.POST('/api/v1/auth/passkey', { body: { credential } as never }));
  await refreshCsrf();
  return state;
}

/**
 * The server keeps one set of options per session, the last one it issued. Requests for options go one
 * after another, so the last one started is the one the server keeps and the page answers.
 */
function useOptionsQueue() {
  const tail = useRef<Promise<unknown>>(Promise.resolve());
  return useCallback(() => {
    const next = tail.current.catch(() => undefined).then(loadOptions);
    tail.current = next;
    return next;
  }, []);
}

/**
 * The quiet autofill request. [stop] aborts it and returns a new generation: a preparation still waiting
 * for options goes on only while its generation is [current].
 */
function useQuietRequest() {
  const controller = useRef<AbortController | undefined>(undefined);
  const generation = useRef(0);
  const stop = useCallback(() => {
    generation.current += 1;
    controller.current?.abort();
    controller.current = undefined;
    return generation.current;
  }, []);
  const current = useCallback((mine: number) => mine === generation.current, []);
  const begin = useCallback(() => {
    const next = new AbortController();
    controller.current = next;
    return next.signal;
  }, []);
  return { stop, current, begin };
}

/**
 * Sign-in with a passkey alone (specs/admin-auth). One set of server options serves both ways: the quiet
 * request behind the username autofill and the button. The button stops the quiet request and opens the
 * window at once with the same options, so Safari, which wants a press, opens it too. After any ceremony
 * the server forgets the options, so new ones are fetched. After a failed attempt the quiet request waits
 * for the next refresh, so a passkey the server refuses is never sent again and again.
 */
function usePasskeySignIn(onSignedIn: (state: AuthState) => void) {
  const { busy, run } = useSubmit();
  const nextOptions = useOptionsQueue();
  const ready = useRef<{ value: Json; at: number } | undefined>(undefined);
  const { stop: stopQuiet, current, begin } = useQuietRequest();
  const send = useCallback(
    async (credential: Json) => {
      const state = await run(() => sendAssertion(credential));
      if (state) onSignedIn(state);
      return state;
    },
    [run, onSignedIn],
  );

  /** Fresh options for the button and, with [listen], a quiet request behind the username autofill. */
  const prepare = useCallback(
    async (listen: boolean): Promise<void> => {
      const mine = stopQuiet();
      ready.current = undefined;
      let options: Json;
      try {
        options = await nextOptions();
      } catch {
        return;
      }
      if (!current(mine)) return;
      ready.current = { value: options, at: Date.now() };
      if (!listen || !(await conditionalAvailable()) || !current(mine)) return;
      let credential: Json;
      try {
        credential = await getAssertion(options, { mediation: 'conditional', signal: begin() });
      } catch {
        return;
      }
      ready.current = undefined;
      if (await send(credential)) return;
      // The server forgot the options: new ones for the button, the quiet request waits for the refresh.
      try {
        ready.current = { value: await nextOptions(), at: Date.now() };
      } catch {
        ready.current = undefined;
      }
    },
    [stopQuiet, current, begin, nextOptions, send],
  );

  useEffect(() => {
    if (!passkeysSupported()) return;
    void prepare(true);
    const timer = window.setInterval(() => void prepare(true), FRESH_MS);
    return () => {
      window.clearInterval(timer);
      stopQuiet();
    };
  }, [prepare, stopQuiet]);

  const press = useCallback(async () => {
    const prepared = ready.current;
    ready.current = undefined;
    stopQuiet();
    let options: Json;
    if (prepared && Date.now() - prepared.at < FRESH_MS) options = prepared.value;
    else {
      const loaded = await run(nextOptions);
      if (!loaded) return;
      options = loaded;
    }
    // A closed window is not an error: the form stays, the employee may press again or use the password.
    let credential: Json | undefined;
    try {
      credential = await getAssertion(options);
    } catch {
      credential = undefined;
    }
    if (!credential) {
      void prepare(true);
      return;
    }
    if (!(await send(credential))) void prepare(false);
  }, [stopQuiet, run, nextOptions, send, prepare]);

  return { busy, press };
}

/** "Sign in with a passkey" under the password form; absent where the browser has no passkeys. */
export function PasskeySignIn({ onSignedIn }: { onSignedIn: (state: AuthState) => void }) {
  const { busy, press } = usePasskeySignIn(onSignedIn);
  if (!passkeysSupported()) return null;
  return (
    <div className="adm-login__form">
      <p className="adm-login__or muted">{t('admin.login.or')}</p>
      <Button variant="ghost" busy={busy} block onClick={() => void press()}>
        {t('admin.login.passkeyButton')}
      </Button>
    </div>
  );
}
