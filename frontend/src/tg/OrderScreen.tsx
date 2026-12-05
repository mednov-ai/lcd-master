import { useCallback } from 'react';
import { useParams } from 'react-router';
import { ApiError, unwrap } from '../api/client';
import { useQuery } from '../api/hooks';
import { t } from '../i18n';
import { TrackOrder } from '../track/TrackOrder';
import '../track/track.css';
import { LcdLoader } from '../ui/LcdLogo';
import { tgApi } from './tgApi';

/** Card of one order: exactly what the tracking page shows (specs/telegram-mini-app). */
export function OrderScreen() {
  const { code = '' } = useParams();
  const load = useCallback(
    (signal: AbortSignal) =>
      unwrap(tgApi.GET('/api/v1/tg/orders/{code}', { params: { path: { code } }, signal })),
    [code],
  );
  const query = useQuery(load);
  if (query.data) return <TrackOrder order={query.data} />;
  if (query.showLoader) return <LcdLoader />;
  if (query.error instanceof ApiError && query.error.status === 404) {
    return <p className="tg-empty">{t('tg.order.notFound')}</p>;
  }
  return null;
}
