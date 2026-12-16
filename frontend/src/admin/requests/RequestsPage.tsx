import { useCallback } from 'react';
import { Link, useSearchParams } from 'react-router';
import { api, unwrap } from '../../api/client';
import { useQuery } from '../../api/hooks';
import { t } from '../../i18n';
import { Button } from '../../ui/Button';
import { LcdLoader } from '../../ui/LcdLogo';
import type { RequestView } from '../orders/model';
import { hasRole, useStaff } from '../auth/auth';
import { SpeedWidget } from '../speed/SpeedPage';
import { useReloadOnReturn } from '../contact/useReloadOnReturn';
import { RequestCard } from './RequestCard';
import { reminderCount, useReminders } from './reminders';
import { WaitingWidget } from './WaitingWidget';

type RequestStatus = RequestView['status'];

const STATUSES: RequestStatus[] = ['NEW', 'IN_PROGRESS', 'WAITING', 'DONE', 'CANCELLED'];

/** What needs an answer now: new requests waiting, customers to remind, the week for the administrator. */
function RequestsHead() {
  const staff = useStaff();
  const reminders = useReminders().data;
  const count = reminderCount(reminders);
  return (
    <div className="adm-row adm-requests__head">
      <WaitingWidget />
      {count > 0 && (
        <Link className="adm-waiting cut" to="/admin/requests/reminders">
          {t('admin.requests.remindersCount', { count })}
        </Link>
      )}
      {hasRole(staff, 'ADMIN') && <SpeedWidget />}
      <Link className="btn cut" to="/admin/requests/new">
        {t('admin.requests.add')}
      </Link>
    </div>
  );
}

/** Requests from the site and Telegram: the call, the visit or the refusal, then the order (specs/repair-requests). */
export function RequestsPage() {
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

  function apply(next: { status?: RequestStatus; page?: number }) {
    const out: Record<string, string> = {};
    if (next.status) out.status = next.status;
    if (next.page) out.page = String(next.page);
    setParams(out);
  }

  return (
    <section className="adm-page">
      <h1 className="disp adm-title">{t('admin.requests.title')}</h1>
      <RequestsHead />
      <div className="adm-row">
        <select
          className="adm-select cut"
          aria-label={t('admin.orders.status')}
          value={status ?? ''}
          onChange={(e) => apply({ status: (e.target.value || undefined) as RequestStatus | undefined })}
        >
          <option value="">{t('admin.orders.allStatuses')}</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {t(`admin.requests.status.${s}`)}
            </option>
          ))}
        </select>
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
          <RequestCard key={`${request.id}-${request.version}`} request={request} onChanged={query.reload} />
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
