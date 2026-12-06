import { useCallback } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { api, unwrap } from '../../api/client';
import { useQuery, useSubmit } from '../../api/hooks';
import { t } from '../../i18n';
import { formatDayTime, formatPhone, formatRub } from '../../track/format';
import { Button } from '../../ui/Button';
import { LcdLoader } from '../../ui/LcdLogo';
import { orderPath, type RequestView } from '../orders/model';
import { DemoBanner } from '../prices/common';

type RequestStatus = RequestView['status'];

const STATUSES: RequestStatus[] = ['NEW', 'IN_PROGRESS', 'DONE', 'CANCELLED'];

function RequestRow({ request, onChanged }: { request: RequestView; onChanged: () => void }) {
  const navigate = useNavigate();
  const submit = useSubmit();

  async function setStatus(status: RequestStatus) {
    const path = { params: { path: { id: request.id } } };
    const body = { status, version: request.version };
    const saved = await submit.run(() => unwrap(api.PATCH('/api/v1/admin/requests/{id}', { ...path, body })));
    if (saved) onChanged();
  }

  const closed = request.status === 'DONE' || request.status === 'CANCELLED';
  return (
    <li className="adm-list__row adm-request">
      <span className="adm-list__main">
        <b>{request.name ?? formatPhone(request.phone)}</b> {request.modelName}
      </span>
      <span className="adm-list__side">
        {request.source === 'TELEGRAM' && (
          <span className="adm-chip adm-chip--dark">{t('admin.requests.telegram')}</span>
        )}
        <span className="adm-chip">{t(`admin.requests.status.${request.status}`)}</span>
      </span>
      <span className="adm-list__sub">
        <a href={`tel:${request.phone}`}>{formatPhone(request.phone)}</a> · {formatDayTime(request.createdAt)}
        {request.items.length > 0 && <> · {formatRub(request.totalRub)}</>}
      </span>
      {request.items.length > 0 && (
        <ul className="adm-request__items">
          {request.items.map((item, index) => (
            <li key={index}>
              {item.serviceName} —{' '}
              {item.priceRub == null ? t('admin.order.priceOnCheck') : formatRub(item.priceRub)}
            </li>
          ))}
        </ul>
      )}
      {request.comment && <p className="adm-request__comment">{request.comment}</p>}
      <div className="adm-actions">
        {request.orderId && (
          <Link className="btn btn--ghost cut" to={orderPath(request.orderId)}>
            {t('admin.requests.openOrder')}
          </Link>
        )}
        {!request.orderId && !closed && (
          <Button onClick={() => void navigate('/admin/orders/new', { state: { request } })}>
            {t('admin.requests.makeOrder')}
          </Button>
        )}
        {request.status === 'NEW' && (
          <Button variant="ghost" busy={submit.busy} onClick={() => void setStatus('IN_PROGRESS')}>
            {t('admin.requests.take')}
          </Button>
        )}
        {!closed && !request.orderId && (
          <Button variant="ghost" busy={submit.busy} onClick={() => void setStatus('CANCELLED')}>
            {t('admin.requests.cancel')}
          </Button>
        )}
      </div>
    </li>
  );
}

/** Requests from the site and Telegram; a request becomes an order in one step. */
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
      <DemoBanner />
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
      {query.showLoader && <LcdLoader />}
      {data && data.items.length === 0 && <p className="muted">{t('admin.requests.empty')}</p>}
      <ul className="adm-list">
        {(data?.items ?? []).map((request) => (
          <RequestRow key={`${request.id}-${request.version}`} request={request} onChanged={query.reload} />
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
