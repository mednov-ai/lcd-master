import { useCallback, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router';
import { api, unwrap } from '../../api/client';
import { useQuery } from '../../api/hooks';
import { t } from '../../i18n';
import { Button } from '../../ui/Button';
import { Field } from '../../ui/Field';
import { LcdLoader } from '../../ui/LcdLogo';
import { useStaff } from '../auth/auth';
import { useNarrow } from '../shell/useNarrow';
import { OrderGroups } from './OrderGroups';
import { Row } from './OrderListRow';
import { QuickPills, useOrderCounts } from './QuickPills';
import { readFilters, writeFilters, type Filters } from './orderFilters';
import { loadPoints, STATUSES, statusKey, type OrderStatus } from './model';

function FilterBar({ filters, apply }: { filters: Filters; apply: (next: Partial<Filters>) => void }) {
  const points = useQuery(loadPoints);
  const [q, setQ] = useState(filters.q ?? '');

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
        masterId: f.quick === 'mine' ? (staff.id ?? undefined) : undefined,
        free: f.quick === 'free' || undefined,
        overdue: f.quick === 'overdue' || undefined,
        pointId: f.pointId,
        q: f.q,
        page: f.page,
      };
      return unwrap(api.GET('/api/v1/admin/orders', { params: { query }, signal }));
    },
    [key, staff.id],
  );
  const orders = useQuery(load);
  const counts = useOrderCounts(filters.pointId, filters.q);
  const narrow = useNarrow();
  const grouped = narrow && !filters.status;

  function apply(next: Partial<Filters>) {
    setParams(writeFilters({ ...filters, page: 0, ...next }));
  }

  const page = orders.data;
  return (
    <section className="adm-page">
      <h1 className="disp adm-title">{t('admin.orders.title')}</h1>
      <FilterBar key={filters.q ?? ''} filters={filters} apply={apply} />
      <QuickPills filters={filters} counts={counts} apply={apply} />
      {orders.showLoader && <LcdLoader />}
      {page && page.items.length === 0 && <p className="muted">{t('admin.orders.empty')}</p>}
      {grouped && page && (
        <OrderGroups rows={page.items} counts={counts} onAll={(status) => apply({ status })} />
      )}
      {!grouped && (
        <ul className="adm-list">
          {(page?.items ?? []).map((row) => (
            <Row key={row.id} row={row} />
          ))}
        </ul>
      )}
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
