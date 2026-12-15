import { api, unwrap } from '../../api/client';
import { useQuery, useSubmit } from '../../api/hooks';
import type { components } from '../../api/schema';
import { t, type MessageKey } from '../../i18n';
import { formatDay } from '../../track/format';
import { Button } from '../../ui/Button';
import { useToast } from '../../ui/Toast';
import { hasRole, useStaff } from '../auth/auth';
import type { PushSupport } from './push';
import { usePushDevice } from './usePushDevice';

const loadStatus = (signal: AbortSignal) => unwrap(api.GET('/api/v1/admin/push', { signal }));

const NOTES: Partial<Record<PushSupport, MessageKey>> = {
  'ios-browser': 'admin.push.ios',
  denied: 'admin.push.denied',
  unsupported: 'admin.push.unsupported',
};

/**
 * Notifications about new requests in this browser (specs/staff-web-push): for sellers and administrators,
 * hidden while the server has no keys. Each device is turned on by itself; the list shows all of them.
 */
export function PushBlock() {
  const staff = useStaff();
  if (!hasRole(staff, 'ADMIN', 'SELLER')) return null;
  return <PushSection />;
}

type Device = components['schemas']['PushDevice'];

interface ListProps {
  devices: Device[];
  own: string | null;
  busy: boolean;
  onRemove: (id: string) => void;
}

function DeviceList({ devices, own, busy, onRemove }: ListProps) {
  return (
    <ul className="adm-list">
      {devices.map((d) => (
        <li key={d.id} className="adm-list__row">
          <span className="adm-list__main">
            {d.name}
            {d.id === own && <span className="muted"> · {t('admin.push.thisDevice')}</span>}
            <span className="muted adm-small"> {t('admin.push.since', { date: formatDay(d.createdAt) })}</span>
          </span>
          <span className="adm-list__side">
            <Button variant="ghost" busy={busy} onClick={() => onRemove(d.id)}>
              {t('admin.push.remove')}
            </Button>
          </span>
        </li>
      ))}
    </ul>
  );
}

function PushSection() {
  const { showMessage } = useToast();
  const query = useQuery(loadStatus);
  const submit = useSubmit();
  const device = usePushDevice(query.data, query.reload);
  const status = query.data;
  if (!status?.available) return null;
  const note = NOTES[device.support];

  async function act(action: () => Promise<unknown>, done: MessageKey) {
    const ok = await submit.run(async () => {
      await action();
      return true;
    });
    if (!ok) return;
    showMessage(t(done));
    query.reload();
  }

  async function enable() {
    const ok = await submit.run(device.enable);
    if (!ok) return;
    showMessage(t('admin.push.on'));
    query.reload();
  }

  async function test() {
    const result = await submit.run(() => unwrap(api.POST('/api/v1/admin/push/test')));
    if (!result) return;
    showMessage(result.sent > 0 ? t('admin.push.testSent', { count: result.sent }) : t('admin.push.testNone'));
    query.reload();
  }

  return (
    <section className="adm-section">
      <h2 className="disp adm-h2">{t('admin.push.title')}</h2>
      <p className="muted">{t('admin.push.text')}</p>
      {note && <p>{t(note)}</p>}
      {!note && device.own && (
        <div className="adm-row">
          <span>{t('admin.push.enabled')}</span>
          <Button variant="ghost" busy={submit.busy} onClick={() => void act(device.disable, 'admin.push.off')}>
            {t('admin.push.disable')}
          </Button>
        </div>
      )}
      {!note && !device.own && (
        <div className="adm-row">
          <Button busy={submit.busy} onClick={() => void enable()}>
            {t('admin.push.enable')}
          </Button>
        </div>
      )}
      <h3 className="adm-h3">{t('admin.push.devices')}</h3>
      {status.devices.length === 0 && <p className="muted">{t('admin.push.none')}</p>}
      <DeviceList
        devices={status.devices}
        own={device.own}
        busy={submit.busy}
        onRemove={(id) => void act(() => device.remove(id), 'admin.push.removed')}
      />
      {status.devices.length > 0 && (
        <div className="adm-row">
          <Button variant="ghost" busy={submit.busy} onClick={() => void test()}>
            {t('admin.push.test')}
          </Button>
        </div>
      )}
    </section>
  );
}
