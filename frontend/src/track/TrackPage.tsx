import { useCallback } from 'react';
import { useParams } from 'react-router';
import { api, ApiError, unwrap } from '../api/client';
import { useQuery } from '../api/hooks';
import { t } from '../i18n';
import { LcdLoader, LcdLogo } from '../ui/LcdLogo';
import { TrackOrder, type TrackView } from './TrackOrder';
import './track.css';

interface Loaded {
  order: TrackView | null;
  telegramBot?: string | null;
}

const NOT_FOUND = 404;

/** "Not found" is an answer, not an error: the page explains it instead of a toast. */
async function load(code: string, signal: AbortSignal): Promise<Loaded> {
  const config = unwrap(api.GET('/api/v1/site-config', { signal }));
  try {
    const order = await unwrap(api.GET('/api/v1/track/{code}', { params: { path: { code } }, signal }));
    const bot = await config.then((c) => c.telegramBot).catch(() => null);
    return { order, telegramBot: bot };
  } catch (e) {
    if (e instanceof ApiError && e.status === NOT_FOUND) return { order: null };
    throw e;
  }
}

function Header() {
  return (
    <header className="trk-hd">
      <div className="wrap trk-hd__row">
        <a className="trk-hd__brand" href={import.meta.env.BASE_URL}>
          <LcdLogo play="hover" size={36} />
          <span className="disp">{t('brand.name')}</span>
        </a>
        <a className="trk-hd__phone" href={t('site.phoneHref')}>
          {t('site.phone')}
        </a>
      </div>
    </header>
  );
}

function NotFoundOrder() {
  return (
    <section className="trk">
      <h1 className="disp trk-status">{t('track.notFoundTitle')}</h1>
      <p className="trk-hint">{t('track.notFoundText')}</p>
      <a className="btn cut" href={t('site.phoneHref')}>
        {t('track.call')} {t('site.phone')}
      </a>
    </section>
  );
}

/** Public order page opened from the receipt QR code (specs/order-tracking). */
export function TrackPage() {
  const { code = '' } = useParams();
  const query = useQuery(useCallback((signal: AbortSignal) => load(code, signal), [code]));
  const loaded = query.data;
  let body = null;
  if (query.showLoader) body = <LcdLoader />;
  if (loaded && loaded.order === null) body = <NotFoundOrder />;
  if (loaded?.order) {
    const bot = loaded.telegramBot;
    const link = bot ? `https://t.me/${bot}?startapp=${encodeURIComponent(code)}` : undefined;
    body = <TrackOrder order={loaded.order} telegramLink={link} />;
  }
  if (query.error && !loaded) {
    body = (
      <button className="btn btn--ghost cut" type="button" onClick={query.reload}>
        {t('common.retry')}
      </button>
    );
  }
  return (
    <>
      <Header />
      <main className="wrap trk-main">{body}</main>
    </>
  );
}
