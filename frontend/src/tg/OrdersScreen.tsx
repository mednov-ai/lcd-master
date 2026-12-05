import { useCallback, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { unwrap } from '../api/client';
import { useQuery, useSubmit } from '../api/hooks';
import type { components } from '../api/schema';
import { t, type MessageKey } from '../i18n';
import { formatDay, formatPhone } from '../track/format';
import { LcdLoader } from '../ui/LcdLogo';
import { useToast } from '../ui/Toast';
import { useMainButton, type MainAction } from './buttons';
import { TG_ROOT, useTelegram } from './context';
import { waitForPhone } from './phone';
import { tgApi } from './tgApi';

type Row = components['schemas']['ClientOrderRow'];

interface Loaded {
  phone: string | null;
  orders: Row[];
}

async function load(signal: AbortSignal): Promise<Loaded> {
  const me = await unwrap(tgApi.GET('/api/v1/tg/me', { signal }));
  const orders = await unwrap(tgApi.GET('/api/v1/tg/orders', { signal }));
  return { phone: me.phone ?? null, orders };
}

function OrderRow({ row }: { row: Row }) {
  return (
    <li>
      <Link className="tg-order cut" to={`${TG_ROOT}/o/${encodeURIComponent(row.code)}`}>
        <span className="tg-order__device">{row.deviceName}</span>
        <span className="tg-order__status" data-status={row.status}>
          {t(`track.status.${row.status}` as MessageKey)}
        </span>
        <span className="tg-order__sub">
          {row.number} · {formatDay(row.createdAt)}
        </span>
      </Link>
    </li>
  );
}

/** Confirmed phone, or why to share it; unlinking keeps orders opened by their codes. */
function PhoneBlock({
  phone,
  onUnlink,
  busy,
}: {
  phone: string | null;
  onUnlink: () => void;
  busy: boolean;
}) {
  if (!phone) return <p className="tg-note">{t('tg.phone.why')}</p>;
  return (
    <p className="tg-note">
      {t('tg.phone.linked', { phone: formatPhone(phone) })}{' '}
      <button type="button" className="tg-link" onClick={onUnlink} disabled={busy}>
        {t('tg.phone.unlink')}
      </button>
    </p>
  );
}

/** "My orders": by the confirmed phone and by receipt codes, unfinished first. */
export function OrdersScreen() {
  const app = useTelegram();
  const navigate = useNavigate();
  const { showError, showMessage } = useToast();
  const query = useQuery(load);
  const submit = useSubmit();
  const [waiting, setWaiting] = useState(false);
  const data = query.data;
  const { reload } = query;

  const share = useCallback(() => {
    if (!app) return;
    app.requestContact((shared) => {
      if (!shared) return;
      setWaiting(true);
      void waitForPhone()
        .then((linked) => {
          if (linked) showMessage(t('tg.phone.done'));
          else showError(t('tg.phone.timeout'));
        })
        .catch(() => showError(t('tg.phone.timeout')))
        .finally(() => {
          setWaiting(false);
          reload();
        });
    });
  }, [app, reload, showError, showMessage]);

  async function unlink() {
    const done = await submit.run(() => unwrap(tgApi.DELETE('/api/v1/tg/me/phone')));
    if (done) reload();
  }

  let main: MainAction | null = null;
  if (data && !data.phone) main = { text: t('tg.phone.share'), onClick: share, busy: waiting };
  if (data && data.phone) main = { text: t('tg.new.open'), onClick: () => void navigate(`${TG_ROOT}/new`) };
  useMainButton(app, main);

  if (!data) return query.showLoader ? <LcdLoader /> : null;
  return (
    <section className="tg-screen">
      <h1 className="disp tg-title">{t('tg.orders.title')}</h1>
      <PhoneBlock phone={data.phone} onUnlink={() => void unlink()} busy={submit.busy} />
      {waiting && <LcdLoader text={t('tg.phone.waiting')} size={48} />}
      {data.orders.length === 0 && <p className="tg-empty">{t('tg.orders.empty')}</p>}
      <ul className="tg-orders">
        {data.orders.map((row) => (
          <OrderRow key={row.code} row={row} />
        ))}
      </ul>
      {!data.phone && (
        <Link className="btn btn--ghost cut tg-new" to={`${TG_ROOT}/new`}>
          {t('tg.new.open')}
        </Link>
      )}
    </section>
  );
}
