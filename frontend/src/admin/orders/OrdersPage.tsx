import { useCallback, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { api, unwrap } from '../../api/client';
import { useQuery } from '../../api/hooks';
import { t } from '../../i18n';
import { formatDay, formatPhone, formatRub } from '../../track/format';
import { Button } from '../../ui/Button';
import { Field } from '../../ui/Field';
import { LcdLoader } from '../../ui/LcdLogo';
import { hasRole, useStaff } from '../auth/auth';
import { loadPoints, orderPath, STATUSES, statusKey, type OrderRow, type OrderStatus } from './model';

/** Filters live in the address, so "Back" from an order returns to the same list. */
interface Filters {
  status?: OrderStatus;
  mine: boolean;
  free: boolean;
  pointId?: string;
  q?: string;
  page: number;
}

function readFilters(params: URLSearchParams): Filters {
  return {
    status: (params.get('status') as OrderStatus | null) ?? undefined,
    mine: params.get('mine') === '1',
    free: params.get('free') === '1',
    pointId: params.get('point') ?? undefined,
    q: params.get('q') ?? undefined,
    page: Number(params.get('page') ?? 0),
  };
}

function writeFilters(filters: Filters): Record<string, string> {
  const out: Record<string, string> = {};
  if (filters.status) out.status = filters.status;
  if (filters.mine) out.mine = '1';
  if (filters.free) out.free = '1';
  if (filters.pointId) out.point = filters.pointId;
  if (filters.q) out.q = filters.q;
  if (filters.page > 0) out.page = String(filters.page);
  return out;
}

function Row({ row }: { row: OrderRow }) {
  return (
    <li className="adm-list__row adm-order-row">
      <Link className="adm-list__main" to={orderPath(row.id)}>
        <b>{row.number}</b> {row.deviceName}
      </Link>
      <span className="adm-list__side">
        <span className="adm-chip">{t(statusKey(row.status))}</span>
      </span>
      <span className="adm-list__sub">
        {row.customerName ?? formatPhone(row.customerPhone)} · {row.pointName} ·{' '}
        {row.masterName ?? t('admin.orders.noMaster')} · {formatRub(row.totalRub)}
        {row.dueAt && <> · {t('admin.orders.due', { date: formatDay(row.dueAt) })}</>}
      </span>
    </li>
  );
}

function FilterBar({ filters, apply }: { filters: Filters; apply: (next: Partial<Filters>) => void }) {
  const staff = useStaff();
  const points = useQuery(loadPoints);
  const [q, setQ] = useState(filters.q ?? '');
  const isMaster = hasRole(staff, 'MASTER');

  function search(event: FormEvent) {
    event.preventDefault();
    apply({ q: q.trim() || undefined });
  }

  return (
    <div className="adm-filters">
      <form className="adm-row" onSubmit={search} role="search">
        <Field
          label={t('admin.orders.search')}
          hint={t('admin.orders.searchHint')}
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <Button type="submit" variant="dark">
          {t('admin.orders.find')}
        </Button>
      </form>
      <div className="adm-row">
        <select
          className="adm-select cut"
          aria-label={t('admin.orders.status')}
          value={filters.status ?? ''}
          onChange={(e) => apply({ status: (e.target.value || undefined) as OrderStatus | undefined })}
        >
          <option value="">{t('admin.orders.allStatuses')}</option>
          {STATUSES.map((status) => (
            <option key={status} value={status}>
              {t(statusKey(status))}
            </option>
          ))}
        </select>
        <select
          className="adm-select cut"
          aria-label={t('admin.order.point')}
          value={filters.pointId ?? ''}
          onChange={(e) => apply({ pointId: e.target.value || undefined })}
        >
          <option value="">{t('admin.orders.allPoints')}</option>
          {(points.data ?? []).map((point) => (
            <option key={point.id} value={point.id}>
              {point.name}
            </option>
          ))}
        </select>
        {isMaster && (
          <label className="adm-check">
            <input
              type="checkbox"
              checked={filters.mine}
              onChange={(e) => apply({ mine: e.target.checked, free: false })}
            />
            {t('admin.orders.mine')}
          </label>
        )}
        <label className="adm-check">
          <input
            type="checkbox"
            checked={filters.free}
            onChange={(e) => apply({ free: e.target.checked, mine: false })}
          />
          {t('admin.orders.free')}
        </label>
      </div>
    </div>
  );
}

/** All orders the employee may see; a master without other roles sees his own and the free ones. */
export function OrdersPage() {
  const staff = useStaff();
  const [params, setParams] = useSearchParams();
  const filters = readFilters(params);
  const key = params.toString();
  const load = useCallback(
    (signal: AbortSignal) => {
      const f = readFilters(new URLSearchParams(key));
      const query = {
        status: f.status,
        masterId: f.mine ? (staff.id ?? undefined) : undefined,
        free: f.free || undefined,
        pointId: f.pointId,
        q: f.q,
        page: f.page,
      };
      return unwrap(api.GET('/api/v1/admin/orders', { params: { query }, signal }));
    },
    [key, staff.id],
  );
  const orders = useQuery(load);

  function apply(next: Partial<Filters>) {
    setParams(writeFilters({ ...filters, page: 0, ...next }));
  }

  const page = orders.data;
  return (
    <section className="adm-page">
      <h1 className="disp adm-title">{t('admin.orders.title')}</h1>
      <FilterBar key={filters.q ?? ''} filters={filters} apply={apply} />
      {orders.showLoader && <LcdLoader />}
      {page && page.items.length === 0 && <p className="muted">{t('admin.orders.empty')}</p>}
      <ul className="adm-list">
        {(page?.items ?? []).map((row) => (
          <Row key={row.id} row={row} />
        ))}
      </ul>
      {page && page.totalPages > 1 && (
        <nav className="adm-pager" aria-label={t('admin.orders.pages')}>
          <Button
            variant="ghost"
            disabled={filters.page === 0}
            onClick={() => apply({ page: filters.page - 1 })}
          >
            {t('admin.orders.prev')}
          </Button>
          <span>{t('admin.orders.page', { page: filters.page + 1, total: page.totalPages })}</span>
          <Button
            variant="ghost"
            disabled={filters.page + 1 >= page.totalPages}
            onClick={() => apply({ page: filters.page + 1 })}
          >
            {t('admin.orders.next')}
          </Button>
        </nav>
      )}
    </section>
  );
}
