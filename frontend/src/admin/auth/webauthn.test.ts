import { afterEach, describe, expect, it, vi } from 'vitest';
import { conditionalAvailable, getAssertion } from './webauthn';

const buffer = (...bytes: number[]) => new Uint8Array(bytes).buffer;

function stubCredential() {
  return {
    id: 'AQ',
    rawId: buffer(1),
    type: 'public-key',
    response: {
      authenticatorData: buffer(2),
      clientDataJSON: buffer(3),
      signature: buffer(4),
      userHandle: buffer(5),
    },
    getClientExtensionResults: () => ({}),
    authenticatorAttachment: 'platform',
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('webauthn', () => {
  it('passes the autofill mode and the abort signal to the browser', async () => {
    const get = vi.fn().mockResolvedValue(stubCredential());
    vi.stubGlobal('navigator', { credentials: { get } });
    const signal = new AbortController().signal;
    const answer = await getAssertion({ challenge: 'AQID' }, { mediation: 'conditional', signal });
    const request = get.mock.calls[0][0] as CredentialRequestOptions;
    expect(request.mediation).toBe('conditional');
    expect(request.signal).toBe(signal);
    expect(request.publicKey?.allowCredentials).toBeUndefined();
    expect(answer.id).toBe('AQ');
  });

  it('opens a plain window when no mode is given', async () => {
    const get = vi.fn().mockResolvedValue(stubCredential());
    vi.stubGlobal('navigator', { credentials: { get } });
    await getAssertion({ challenge: 'AQID' });
    expect((get.mock.calls[0][0] as CredentialRequestOptions).mediation).toBeUndefined();
  });

  it('knows whether the browser offers passkeys in the username autofill', async () => {
    vi.stubGlobal(
      'PublicKeyCredential',
      Object.assign(() => undefined, {}),
    );
    expect(await conditionalAvailable()).toBe(false);
    const available = vi.fn().mockResolvedValue(true);
    vi.stubGlobal(
      'PublicKeyCredential',
      Object.assign(() => undefined, { isConditionalMediationAvailable: available }),
    );
    expect(await conditionalAvailable()).toBe(true);
    vi.stubGlobal('PublicKeyCredential', undefined);
    expect(await conditionalAvailable()).toBe(false);
  });
});
