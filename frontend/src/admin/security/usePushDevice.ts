import { useCallback, useEffect, useState } from 'react';
import { ApiError, api, unwrap } from '../../api/client';
import type { components } from '../../api/schema';
import { t } from '../../i18n';
import {
  currentSubscription,
  forgetDevice,
  keyChanged,
  ownDevice,
  pushSupport,
  rememberDevice,
  subscribe,
  unsubscribe,
  type PushSupport,
} from './push';

type PushStatus = components['schemas']['PushStatus'];

async function register(publicKey: string): Promise<string> {
  const json = await subscribe(publicKey);
  const body = { endpoint: json.endpoint ?? '', keys: { p256dh: json.keys?.p256dh ?? '', auth: json.keys?.auth ?? '' } };
  const device = await unwrap(api.POST('/api/v1/admin/push/devices', { body }));
  rememberDevice(device.id);
  return device.id;
}

async function removeDevice(id: string): Promise<void> {
  await unwrap(api.DELETE('/api/v1/admin/push/devices/{id}', { params: { path: { id } } }));
}

/**
 * This browser and the server list of devices: whether notifications are on here, enabling and disabling.
 * When the server key was changed, a device that was on is subscribed again without a question.
 */
export function usePushDevice(status: PushStatus | undefined, reload: () => void) {
  const [support, setSupport] = useState<PushSupport>(pushSupport);
  const [own, setOwn] = useState<string | null>(null);
  const publicKey = status?.publicKey ?? undefined;
  const devices = status?.devices;

  useEffect(() => {
    if (!publicKey || !devices) return;
    let cancelled = false;
    async function check(key: string, listed: string[]) {
      const id = ownDevice();
      const subscription = await currentSubscription();
      const on = subscription !== null && id !== null && listed.includes(id);
      if (on && keyChanged(subscription, key) && id) {
        await removeDevice(id);
        await register(key);
        reload();
        return;
      }
      if (!cancelled) setOwn(on ? id : null);
    }
    void check(publicKey, devices.map((d) => d.id)).catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [publicKey, devices, reload]);

  const enable = useCallback(async () => {
    if (!publicKey) return false;
    try {
      const id = await register(publicKey);
      setOwn(id);
      return true;
    } catch (e) {
      // A refused permission or a browser without a push service: not an API error, so a plain text.
      if (e instanceof ApiError) throw e;
      throw new ApiError(0, 'push.browser', t('admin.push.failed'));
    } finally {
      setSupport(pushSupport());
    }
  }, [publicKey]);

  const disable = useCallback(async () => {
    if (own) await removeDevice(own);
    await unsubscribe();
    setOwn(null);
  }, [own]);

  /** Removing this browser from the list also turns its subscription off. */
  const remove = useCallback(
    async (id: string) => {
      await removeDevice(id);
      if (id === own) {
        await unsubscribe();
        setOwn(null);
      } else if (id === ownDevice()) {
        forgetDevice();
      }
    },
    [own],
  );

  return { support, own, enable, disable, remove };
}
