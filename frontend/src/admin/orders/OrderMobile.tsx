import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { t } from '../../i18n';
import { formatRub } from '../../track/format';
import { hasRole, useStaff } from '../auth/auth';
import type { PanelProps } from './actions';
import { HistoryPanel } from './HistoryPanel';
import { canIssue, isClosed, orderPath, statusKey } from './model';
import { OrderContact } from './OrderContact';
import { STAGES, stageIndex } from './stages';
import { StatusPanel } from './StatusPanel';
import { WorksPanel } from './WorksPanel';

interface Props extends PanelProps {
  /** Customer, problem, point and dates of the order. */
  facts: ReactNode;
  /** Receipt sizes and, for an administrator, a new tracking link. */
  receipt: ReactNode;
}

function Stages({ status }: { status: PanelProps['order']['status'] }) {
  const at = stageIndex(status);
  return (
    <ol className="adm-stages" aria-label={t('admin.order.stages')}>
      {STAGES.map((stage, index) => {
        let state = 'next';
        if (index < at) state = 'done';
        if (index === at) state = 'now';
        return (
          <li key={stage} data-state={state} aria-current={index === at ? 'step' : undefined}>
            {t(`admin.order.stage.${stage}`)}
          </li>
        );
      })}
    </ol>
  );
}

/** The order on a phone (specs/admin-mobile): status and the next step first, the rest folds away. */
export function OrderMobile({ facts, receipt, ...props }: Props) {
  const staff = useStaff();
  const { order } = props;
  const issues = hasRole(staff, 'ADMIN', 'SELLER') && canIssue(order.status);
  return (
    <section className="adm-page adm-order adm-order--phone">
      <header className="adm-order__head">
        <h1 className="disp adm-title">{order.number}</h1>
        <Link className="adm-order__receipt" to={`${orderPath(order.id)}/receipt?size=a4`}>
          {t('admin.order.receipt')}
        </Link>
        <p className="adm-order__device">{order.deviceName}</p>
      </header>
      <div className="adm-order__status">
        <span className={isClosed(order.status) ? 'adm-chip adm-chip--dark' : 'adm-chip adm-chip--red'}>
          {t(statusKey(order.status))}
        </span>
        <Stages status={order.status} />
        <StatusPanel {...props} narrow />
      </div>
      <details className="adm-fold" open>
        <summary>{t('admin.order.customer')}</summary>
        {facts}
        <OrderContact {...props} />
      </details>
      <details className="adm-fold">
        <summary>{t('admin.order.worksTitle')}</summary>
        <WorksPanel {...props} />
      </details>
      <details className="adm-fold">
        <summary>{t('admin.order.historyTitle')}</summary>
        <HistoryPanel {...props} />
      </details>
      <details className="adm-fold">
        <summary>{t('admin.order.receipt')}</summary>
        {receipt}
      </details>
      <div className="adm-order__foot">
        <span>
          {t('admin.order.totalNow')} <b>{formatRub(order.totalRub)}</b>
        </span>
        {issues && (
          <a className="btn cut" href="#adm-issue">
            {t('admin.order.issueGo')}
          </a>
        )}
      </div>
    </section>
  );
}
