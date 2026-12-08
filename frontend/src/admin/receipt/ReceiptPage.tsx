import { useCallback, useEffect } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { api, unwrap } from '../../api/client';
import { useQuery } from '../../api/hooks';
import { t } from '../../i18n';
import { formatDay, formatDayTime, formatPhone, formatPrice } from '../../track/format';
import { Button } from '../../ui/Button';
import { LcdLoader, LcdLogo } from '../../ui/LcdLogo';
import { orderPath, type OrderView } from '../orders/model';
import { QrCode } from './qr';
import './receipt.css';

type Size = 'a4' | '80';

/** Page size for the browser print: a sheet, or a till roll as long as the receipt. */
const PAGE: Record<Size, string> = {
  a4: '@page { size: A4; margin: 12mm; }',
  '80': '@page { size: 80mm auto; margin: 3mm; }',
};

interface Loaded {
  order: OrderView;
  trackUrl: string;
  appUrl: string | null;
}

/** Links on paper lead outside the admin: the configured site address, else the address of this page. */
function siteBase(publicUrl: string | null | undefined): string {
  if (publicUrl) return publicUrl.replace(/\/$/, '');
  return new URL(import.meta.env.BASE_URL, window.location.origin).href.replace(/\/$/, '');
}

async function loadReceipt(id: string, signal: AbortSignal): Promise<Loaded> {
  const config = unwrap(api.GET('/api/v1/site-config', { signal })).catch(() => null);
  const order = await unwrap(api.GET('/api/v1/admin/orders/{id}', { params: { path: { id } }, signal }));
  const site = await config;
  const trackUrl = `${siteBase(site?.publicUrl)}/o/${order.trackingCode}`;
  const bot = site?.telegramBot;
  const appUrl = bot ? `https://t.me/${bot}?startapp=${order.trackingCode}` : null;
  return { order, trackUrl, appUrl };
}

function Line({ label, value }: { label: string; value: string | null | undefined }) {
  if (!value) return null;
  return (
    <>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </>
  );
}

function Receipt({ order, trackUrl, appUrl }: Loaded) {
  const point = order.point;
  return (
    <article className="rc">
      <header className="rc-head">
        <LcdLogo size={48} />
        <div>
          <h1 className="disp rc-title">{t('admin.receipt.title', { number: order.number })}</h1>
          <p>{t('admin.receipt.accepted', { date: formatDayTime(order.createdAt) })}</p>
        </div>
      </header>
      <p className="rc-point">
        {point.name}, {point.address} ·{' '}
        {point.phone ? (
          formatPhone(point.phone)
        ) : (
          <span className="stub">{t('admin.receipt.phoneStub')}</span>
        )}
      </p>
      <dl className="rc-kv">
        <Line
          label={t('admin.order.customer')}
          value={[order.customer.name, formatPhone(order.customer.phone)].filter(Boolean).join(', ')}
        />
        <Line label={t('admin.order.device')} value={order.deviceName} />
        <Line label={t('admin.order.imei')} value={order.imei} />
        <Line label={t('admin.order.appearance')} value={order.appearance} />
        <Line label={t('admin.order.kit')} value={order.kit} />
        <Line label={t('admin.order.problem')} value={order.problem} />
        <Line label={t('admin.order.due')} value={order.dueAt ? formatDay(order.dueAt) : null} />
      </dl>
      {order.items.length > 0 && (
        <table className="rc-items">
          <tbody>
            {order.items.map((item) => (
              <tr key={item.id}>
                <td>{item.serviceName}</td>
                <td>{item.priceRub == null ? t('admin.order.priceOnCheck') : formatPrice(item.priceRub, item.fromPrice)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td>{t('admin.receipt.preliminary')}</td>
              <td>{formatPrice(order.preliminaryRub ?? order.totalRub, order.totalFrom)}</td>
            </tr>
          </tfoot>
        </table>
      )}
      <div className="rc-codes">
        <figure>
          <QrCode text={trackUrl} label={t('admin.receipt.trackQr')} />
          <figcaption>
            {t('admin.receipt.track')}
            <br />
            <span className="rc-link">{trackUrl}</span>
          </figcaption>
        </figure>
        {appUrl && (
          <figure>
            <QrCode text={appUrl} label={t('admin.receipt.appQr')} />
            <figcaption>{t('admin.receipt.app')}</figcaption>
          </figure>
        )}
      </div>
      <p className="stub rc-terms">{t('admin.receipt.termsStub')}</p>
      <p className="rc-sign">
        <span className="stub">{t('admin.receipt.signStub')}</span>
        <span className="rc-sign__line" />
      </p>
    </article>
  );
}

/** Receipt without the admin menu; the browser print opens as soon as it is ready. */
export function ReceiptPage() {
  const { id = '' } = useParams();
  const [params] = useSearchParams();
  const size: Size = params.get('size') === '80' ? '80' : 'a4';
  const query = useQuery(useCallback((signal: AbortSignal) => loadReceipt(id, signal), [id]));
  const data = query.data;

  useEffect(() => {
    if (data) window.print();
  }, [data]);

  if (!data) return query.showLoader ? <LcdLoader fullscreen /> : null;
  return (
    <div className={`rc-page rc-page--${size}`}>
      <style>{PAGE[size]}</style>
      <nav className="adm-actions rc-noprint">
        <Link className="btn btn--ghost cut" to={orderPath(id)}>
          {t('admin.receipt.back')}
        </Link>
        <Button onClick={() => window.print()}>{t('admin.receipt.print')}</Button>
      </nav>
      <Receipt {...data} />
    </div>
  );
}
