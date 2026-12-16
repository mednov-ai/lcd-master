import { useCallback, useState } from 'react';
import { Link, useParams } from 'react-router';
import { api, unwrap } from '../../api/client';
import { useQuery, useSubmit } from '../../api/hooks';
import { t } from '../../i18n';
import { formatDay, formatDayTime, formatPhone, formatRub } from '../../track/format';
import { Button } from '../../ui/Button';
import { LcdLoader } from '../../ui/LcdLogo';
import { hasRole, useStaff } from '../auth/auth';
import { HistoryPanel } from './HistoryPanel';
import { isClosed, orderPath, statusKey, type OrderView } from './model';
import { OrderContact } from './OrderContact';
import { OrderMobile } from './OrderMobile';
import { useNarrow } from '../shell/useNarrow';
import { StatusPanel } from './StatusPanel';
import { WorksPanel } from './WorksPanel';

function Facts({ order }: { order: OrderView }) {
  const customer = order.customer;
  return (
    <dl className="adm-kv">
      <dt>{t('admin.order.customer')}</dt>
      <dd>
        {customer.name && <>{customer.name}, </>}
        {formatPhone(customer.phone)}
      </dd>
      <dt>{t('admin.order.problem')}</dt>
      <dd>{order.problem}</dd>
      {order.imei && (
        <>
          <dt>{t('admin.order.imei')}</dt>
          <dd>{order.imei}</dd>
        </>
      )}
      {order.appearance && (
        <>
          <dt>{t('admin.order.appearance')}</dt>
          <dd>{order.appearance}</dd>
        </>
      )}
      {order.kit && (
        <>
          <dt>{t('admin.order.kit')}</dt>
          <dd>{order.kit}</dd>
        </>
      )}
      <dt>{t('admin.order.point')}</dt>
      <dd>{order.point.name}</dd>
      <dt>{t('admin.order.accepted')}</dt>
      <dd>
        {t('admin.order.acceptedBy', { date: formatDayTime(order.createdAt), name: order.createdByName })}
      </dd>
      {order.dueAt && (
        <>
          <dt>{t('admin.order.due')}</dt>
          <dd>{formatDay(order.dueAt)}</dd>
        </>
      )}
      {order.comment && (
        <>
          <dt>{t('admin.order.comment')}</dt>
          <dd>{order.comment}</dd>
        </>
      )}
      {order.issuedAt && (
        <>
          <dt>{t('admin.order.issuedAt')}</dt>
          <dd>
            {formatDay(order.issuedAt)} · {formatRub(order.paidRub ?? 0)}
            {order.warrantyDays != null && (
              <> · {t('admin.order.warrantyDays', { days: order.warrantyDays })}</>
            )}
          </dd>
        </>
      )}
    </dl>
  );
}

/** Links to the receipt and, for administrators, a new tracking code when the old link went to a stranger. */
function Receipt({ order, onSaved }: { order: OrderView; onSaved: (order: OrderView) => void }) {
  const staff = useStaff();
  const submit = useSubmit();
  const print = `${orderPath(order.id)}/receipt`;

  async function reissue() {
    if (!window.confirm(t('admin.order.reissueConfirm'))) return;
    const path = { params: { path: { id: order.id } } };
    const saved = await submit.run(() => unwrap(api.POST('/api/v1/admin/orders/{id}/tracking-code', path)));
    if (saved) onSaved(saved);
  }

  return (
    <div className="adm-actions adm-noprint">
      <Link className="btn btn--ghost cut" to={`${print}?size=a4`}>
        {t('admin.receipt.a4')}
      </Link>
      <Link className="btn btn--ghost cut" to={`${print}?size=80`}>
        {t('admin.receipt.slip')}
      </Link>
      {hasRole(staff, 'ADMIN') && (
        <Button variant="ghost" busy={submit.busy} onClick={() => void reissue()}>
          {t('admin.order.reissue')}
        </Button>
      )}
    </div>
  );
}

function OrderCard({ initial, onRefresh }: { initial: OrderView; onRefresh: () => void }) {
  const narrow = useNarrow();
  const [order, setOrder] = useState(initial);
  const [seen, setSeen] = useState(initial);
  // A fresh load from the server replaces what the panels saved before it.
  if (initial !== seen) {
    setSeen(initial);
    setOrder(initial);
  }
  const props = { order, onSaved: setOrder, onRefresh };
  if (narrow) {
    const facts = <Facts order={order} />;
    const receipt = <Receipt order={order} onSaved={setOrder} />;
    return <OrderMobile {...props} facts={facts} receipt={receipt} />;
  }
  return (
    <section className="adm-page adm-order">
      <header className="adm-order__head">
        <h1 className="disp adm-title">{order.number}</h1>
        <span className={isClosed(order.status) ? 'adm-chip adm-chip--dark' : 'adm-chip adm-chip--red'}>
          {t(statusKey(order.status))}
        </span>
        <p className="adm-order__device">{order.deviceName}</p>
      </header>
      <Receipt order={order} onSaved={setOrder} />
      <div className="adm-order__cols">
        <div>
          <Facts order={order} />
          <OrderContact {...props} />
          <StatusPanel {...props} />
          <WorksPanel {...props} />
        </div>
        <HistoryPanel {...props} />
      </div>
    </section>
  );
}

export function OrderPage() {
  const { id = '' } = useParams();
  const load = useCallback(
    (signal: AbortSignal) =>
      unwrap(api.GET('/api/v1/admin/orders/{id}', { params: { path: { id } }, signal })),
    [id],
  );
  const query = useQuery(load);
  // Keep the card on screen while it reloads: the panels hold what the employee typed.
  if (!query.data) {
    if (query.showLoader) return <LcdLoader />;
    if (query.error) return <p className="adm-page muted">{query.error.message}</p>;
    return null;
  }
  return <OrderCard key={id} initial={query.data} onRefresh={query.reload} />;
}
