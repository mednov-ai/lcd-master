import { useState } from 'react';
import { t } from '../../i18n';
import type { OrderRow, OrderStatus } from './model';
import { statusKey } from './model';
import { groupByStatus, readFolded, saveFolded } from './orderFilters';
import { Row } from './OrderListRow';
import type { OrderCounts } from './QuickPills';

interface Props {
  rows: OrderRow[];
  counts?: OrderCounts;
  /** Opens every order of the status: the page shows only part of a big group. */
  onAll: (status: OrderStatus) => void;
}

/** Orders of the phone view by status; a group folds by its title and stays folded on this device. */
export function OrderGroups({ rows, counts, onAll }: Props) {
  const [folded, setFolded] = useState(readFolded);

  function toggle(status: OrderStatus) {
    const next = folded.includes(status) ? folded.filter((each) => each !== status) : [...folded, status];
    setFolded(next);
    saveFolded(next);
  }

  return (
    <div className="adm-groups">
      {groupByStatus(rows, counts?.byStatus ?? {}).map((group) => {
        const open = !folded.includes(group.status);
        return (
          <section key={group.status} className="adm-group">
            <button
              type="button"
              className="adm-group__head"
              aria-expanded={open}
              title={t('admin.orders.collapse')}
              onClick={() => toggle(group.status)}
            >
              {t('admin.orders.group', { status: t(statusKey(group.status)), count: group.count })}
            </button>
            {open && (
              <ul className="adm-list">
                {group.rows.map((row) => (
                  <Row key={row.id} row={row} />
                ))}
              </ul>
            )}
            {open && group.rows.length < group.count && (
              <button type="button" className="adm-group__all" onClick={() => onAll(group.status)}>
                {t('admin.orders.groupAll', { count: group.count })}
              </button>
            )}
          </section>
        );
      })}
    </div>
  );
}
