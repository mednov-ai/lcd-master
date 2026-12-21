import { useCallback } from 'react';
import { Link, useSearchParams } from 'react-router';
import { api, unwrap } from '../../api/client';
import { useQuery } from '../../api/hooks';
import { t } from '../../i18n';
import { Button } from '../../ui/Button';
import { LcdLoader } from '../../ui/LcdLogo';
import { hasRole, useStaff } from '../auth/auth';
import { SpeedWidget } from '../speed/SpeedPage';
import { BarIcon } from '../shell/BarIcon';
import { useNarrow } from '../shell/useNarrow';
import { useReloadOnReturn } from '../contact/useReloadOnReturn';
import { RequestCard } from './RequestCard';
import { RequestStatusFilter, type RequestStatus } from './RequestStatusFilter';
import { reminderCount, useReminders } from './reminders';
import { useWaitClock, useWaiting, WaitingWidget, type Shown } from './WaitingWidget';

const NEW_REQUEST = '/admin/requests/new';

/** The title; on a phone "New request" is a square plus beside it (specs/admin-mobile). */
function RequestsTitle({ narrow }: { narrow: boolean }) {
  const title = <h1 className="disp adm-title">{t('admin.requests.title')}</h1>;
  if (!narrow) return title;
  return (
    <div className="adm-requests__title">
      {title}
      <Link className="btn cut adm-requests__add" to={NEW_REQUEST} aria-label={t('admin.requests.add')}>
        <BarIcon name="accept" />
      </Link>
    </div>
  );
}

/**
 * What needs an answer now: new requests waiting, customers to remind, the week for the administrator. On a
 * phone one compact line: the week lives in "More", the new request is the plus by the title.
 */
function RequestsHead({ narrow, waiting }: { narrow: boolean; waiting: Shown | undefined }) {
  const staff = useStaff();
  const reminders = useReminders().data;
  const count = reminderCount(reminders);
  return (
    <div className="adm-row adm-requests__head">
      <WaitingWidget shown={waiting} />
      {count > 0 && (
        <Link className="adm-waiting cut" to="/admin/requests/reminders">
          {t('admin.requests.remindersCount', { count })}
        </Link>
      )}
      {!narrow && hasRole(staff, 'ADMIN') && <SpeedWidget />}
      {!narrow && (
        <Link className="btn cut" to={NEW_REQUEST}>
          {t('admin.requests.add')}
        </Link>
      )}
    </div>
  );
}

/** Requests from the site and Telegram: the call, the visit or the refusal, then the order (specs/repair-requests). */
export function RequestsPage() {
  const narrow = useNarrow();
  const [params, setParams] = useSearchParams();
  const status = (params.get('status') as RequestStatus | null) ?? undefined;
  const page = Number(params.get('page') ?? 0);
  const load = useCallback(
    (signal: AbortSignal) =>
      unwrap(api.GET('/api/v1/admin/requests', { params: { query: { status, page } }, signal })),
    [status, page],
  );
  const query = useQuery(load);
  useReloadOnReturn(query.reload);
  const data = query.data;
  const waiting = useWaiting();
  const clock = useWaitClock(waiting);

  function apply(next: { status?: RequestStatus; page?: number }) {
    const out: Record<string, string> = {};
    if (next.status) out.status = next.status;
    if (next.page) out.page = String(next.page);
    setParams(out);
  }

  return (
    <section className="adm-page">
      <RequestsTitle narrow={narrow} />
      <RequestsHead narrow={narrow} waiting={waiting} />
      <div className="adm-row">
        <RequestStatusFilter status={status} version={data} onChange={(next) => apply({ status: next })} />
        {data && data.visitsToday > 0 && (
          <Button variant="ghost" onClick={() => apply({ status: 'WAITING' })}>
            {t('admin.requests.today', { count: data.visitsToday })}
          </Button>
        )}
      </div>
      {query.showLoader && <LcdLoader />}
      {data && data.items.length === 0 && <p className="muted">{t('admin.requests.empty')}</p>}
      <ul className="adm-list">
        {(data?.items ?? []).map((request) => (
          <RequestCard
            key={`${request.id}-${request.version}`}
            request={request}
            clock={clock}
            onChanged={query.reload}
          />
        ))}
      </ul>
      {data && data.totalPages > 1 && (
        <nav className="adm-pager" aria-label={t('admin.orders.pages')}>
          <Button variant="ghost" disabled={page === 0} onClick={() => apply({ status, page: page - 1 })}>
            {t('admin.orders.prev')}
          </Button>
          <span>{t('admin.orders.page', { page: page + 1, total: data.totalPages })}</span>
          <Button
            variant="ghost"
            disabled={page + 1 >= data.totalPages}
            onClick={() => apply({ status, page: page + 1 })}
          >
            {t('admin.orders.next')}
          </Button>
        </nav>
      )}
    </section>
  );
}
