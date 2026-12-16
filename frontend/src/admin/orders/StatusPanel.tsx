import { useCallback, useState, type FormEvent } from 'react';
import { api, unwrap } from '../../api/client';
import { useQuery } from '../../api/hooks';
import { t } from '../../i18n';
import { Button } from '../../ui/Button';
import { Field } from '../../ui/Field';
import { hasRole, useStaff } from '../auth/auth';
import { StaleNote, useOrderAction, type PanelProps } from './actions';
import { canIssue, isClosed, nextStatuses, statusKey, type OrderStatus } from './model';
import { primaryNext } from './stages';

const loadMasters = (signal: AbortSignal) => unwrap(api.GET('/api/v1/admin/masters', { signal }));

interface StatusProps extends PanelProps {
  /** Phone view: the usual next step first, the rest under "Another status" (specs/admin-mobile). */
  narrow?: boolean;
}

/** Buttons of the statuses this employee may set now, with an optional comment for the customer history. */
function StatusButtons({ order, onSaved, onRefresh, narrow }: StatusProps) {
  const staff = useStaff();
  const action = useOrderAction(onSaved);
  const [comment, setComment] = useState('');
  const next = nextStatuses(order.status, staff.roles);
  if (next.length === 0) return null;
  const primary = narrow ? primaryNext(order.status, staff.roles) : undefined;
  const others = next.filter((status) => status !== primary);
  const path = { params: { path: { id: order.id } } };

  async function move(status: OrderStatus) {
    const body = { status, comment: comment.trim() || null, version: order.version };
    const done = await action.act(() =>
      unwrap(api.POST('/api/v1/admin/orders/{id}/status', { ...path, body })),
    );
    if (done) setComment('');
  }

  return (
    <div className="adm-form">
      {primary && (
        <Button className="adm-order__next" busy={action.busy} onClick={() => void move(primary)}>
          {t(statusKey(primary))}
        </Button>
      )}
      <MoveButtons
        statuses={others}
        busy={action.busy}
        folded={Boolean(primary)}
        onMove={(status) => void move(status)}
      />
      <Field
        label={t('admin.order.statusComment')}
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        error={action.fieldErrors.comment}
      />
      <StaleNote action={action} onRefresh={onRefresh} />
    </div>
  );
}

interface MoveProps {
  statuses: OrderStatus[];
  busy: boolean;
  /** Under "Another status" when the usual step is already shown as the main button. */
  folded: boolean;
  onMove: (status: OrderStatus) => void;
}

function MoveButtons({ statuses, busy, folded, onMove }: MoveProps) {
  if (statuses.length === 0) return null;
  const buttons = (
    <div className="adm-actions" role="group" aria-label={t('admin.order.moveTo')}>
      {statuses.map((status) => (
        <Button
          key={status}
          variant={status === 'READY' ? 'primary' : 'ghost'}
          busy={busy}
          onClick={() => onMove(status)}
        >
          {t(statusKey(status))}
        </Button>
      ))}
    </div>
  );
  if (!folded) return buttons;
  return (
    <details className="adm-more-status">
      <summary>{t('admin.order.otherStatus')}</summary>
      {buttons}
    </details>
  );
}

/** The master of the order: a master takes it himself, a seller or administrator assigns anyone. */
function MasterControl({ order, onSaved, onRefresh }: PanelProps) {
  const staff = useStaff();
  const action = useOrderAction(onSaved);
  const assigns = hasRole(staff, 'ADMIN', 'SELLER');
  const load = useCallback(
    (signal: AbortSignal) => (assigns ? loadMasters(signal) : Promise.resolve([])),
    [assigns],
  );
  const masters = useQuery(load);
  const path = { params: { path: { id: order.id } } };
  const canTake = hasRole(staff, 'MASTER') && order.master?.id !== staff.id && !isClosed(order.status);

  function take() {
    const body = { version: order.version };
    void action.act(() => unwrap(api.POST('/api/v1/admin/orders/{id}/take', { ...path, body })));
  }

  function assign(masterId: string) {
    const body = { masterId: masterId || null, version: order.version };
    void action.act(() => unwrap(api.PUT('/api/v1/admin/orders/{id}/master', { ...path, body })));
  }

  return (
    <div className="adm-row adm-master">
      <span>
        {t('admin.order.master')}: <b>{order.master?.name ?? t('admin.orders.noMaster')}</b>
      </span>
      {canTake && (
        <Button variant="dark" busy={action.busy} onClick={take}>
          {t('admin.order.take')}
        </Button>
      )}
      {assigns && !isClosed(order.status) && (
        <select
          className="adm-select cut"
          aria-label={t('admin.order.assign')}
          value={order.master?.id ?? ''}
          onChange={(e) => assign(e.target.value)}
        >
          <option value="">{t('admin.orders.noMaster')}</option>
          {(masters.data ?? []).map((master) => (
            <option key={master.id} value={master.id}>
              {master.name}
            </option>
          ))}
        </select>
      )}
      {action.fieldErrors.masterId && <span className="field__error">{action.fieldErrors.masterId}</span>}
      <StaleNote action={action} onRefresh={onRefresh} />
    </div>
  );
}

/** Handing the device back: the sum paid and the warranty, filled with what the order already knows. */
function IssueForm({ order, onSaved, onRefresh }: PanelProps) {
  const action = useOrderAction(onSaved);
  const repaired = order.status === 'READY';
  const [paid, setPaid] = useState(String(repaired ? (order.agreedRub ?? order.totalRub) : 0));
  const [warranty, setWarranty] = useState('');
  const [comment, setComment] = useState('');

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const body = {
      paidRub: paid === '' ? null : Number(paid),
      warrantyDays: warranty === '' ? null : Number(warranty),
      comment: comment.trim() || null,
      version: order.version,
    };
    const path = { params: { path: { id: order.id } } };
    void action.act(() => unwrap(api.POST('/api/v1/admin/orders/{id}/issue', { ...path, body })));
  }

  return (
    <form id="adm-issue" className="adm-form adm-issue" onSubmit={onSubmit}>
      <h3 className="adm-h3">{repaired ? t('admin.order.issue') : t('admin.order.issueUnrepaired')}</h3>
      <div className="adm-grid2">
        <Field
          label={t('admin.order.paid')}
          type="number"
          min={0}
          inputMode="numeric"
          value={paid}
          onChange={(e) => setPaid(e.target.value)}
          error={action.fieldErrors.paidRub}
        />
        {repaired && (
          <Field
            label={t('admin.order.warranty')}
            hint={t('admin.order.warrantyHint')}
            type="number"
            min={0}
            inputMode="numeric"
            value={warranty}
            onChange={(e) => setWarranty(e.target.value)}
            error={action.fieldErrors.warrantyDays}
          />
        )}
      </div>
      <Field
        label={t('admin.order.issueComment')}
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        error={action.fieldErrors.comment}
      />
      <div>
        <Button type="submit" busy={action.busy}>
          {t('admin.order.issueButton')}
        </Button>
      </div>
      <StaleNote action={action} onRefresh={onRefresh} />
    </form>
  );
}

export function StatusPanel(props: StatusProps) {
  const staff = useStaff();
  const { order } = props;
  const issues = hasRole(staff, 'ADMIN', 'SELLER') && canIssue(order.status);
  return (
    <section className="adm-section">
      <h2 className="disp adm-h2">{t('admin.order.statusTitle')}</h2>
      <MasterControl {...props} />
      <StatusButtons {...props} />
      {issues && <IssueForm {...props} />}
    </section>
  );
}
