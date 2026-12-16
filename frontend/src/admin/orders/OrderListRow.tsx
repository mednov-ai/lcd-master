import { Link } from 'react-router';
import { t } from '../../i18n';
import { formatDay, formatPhone, formatRub } from '../../track/format';
import { orderPath, statusKey, type OrderRow } from './model';

/** One order in the list: number and device, then customer, point, master, total and due date. */
export function Row({ row }: { row: OrderRow }) {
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
