import { useCallback } from 'react';
import { api, unwrap } from '../../api/client';
import { useSubmit } from '../../api/hooks';
import { t } from '../../i18n';
import { useToast } from '../../ui/Toast';
import { usePrepared } from '../auth/prepared';
import { createCredential, passkeysSupported } from '../auth/webauthn';

type Json = Record<string, unknown>;

const loadOptions = async () =>
  (await unwrap(api.POST('/api/v1/admin/security/passkeys/options'))) as unknown as Json;

/**
 * "Add a passkey" in one press: options are ready beforehand, the server names the key
 * (provider or device and browser, and the date); the employee may rename it later.
 */
export function useAddPasskey(onAdded: () => Promise<void>) {
  const supported = passkeysSupported();
  const options = usePrepared(loadOptions, supported);
  const { showMessage } = useToast();
  const submit = useSubmit();

  const add = useCallback(async () => {
    const done = await submit.run(async () => {
      try {
        const credential = await createCredential(await options.take());
        const body = { credential } as never;
        await unwrap(api.POST('/api/v1/admin/security/passkeys', { body }));
        return true;
      } finally {
        options.done();
      }
    });
    if (!done) return;
    showMessage(t('admin.security.added'));
    await onAdded();
  }, [submit, options, showMessage, onAdded]);

  return { supported, add, busy: submit.busy };
}
