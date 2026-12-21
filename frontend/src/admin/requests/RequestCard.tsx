import { useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { api, unwrap } from '../../api/client';
import { useSubmit } from '../../api/hooks';
import { t } from '../../i18n';
import { formatDayTime, formatPhone, formatPrice } from '../../track/format';
import { Button } from '../../ui/Button';
import { orderPath, type RequestView } from '../orders/model';
import { CancelForm } from './CancelForm';
import { useNarrow } from '../shell/useNarrow';
import { RequestChannel, RequestContact } from './RequestContact';
import { RequestHistory } from './RequestHistory';
import { isOpen, mainStep } from './requestSteps';
import { isLate, waitOf } from './requestTime';
import type { WaitClock } from './WaitingWidget';
import { VisitForm } from './VisitForm';

type Open = 'visit' | 'cancel' | undefined;

/** "Taken: Marat · WhatsApp" — who leads the request and how the customer was last contacted. */
function takenLine(request: RequestView, name: string): string {
  const channel = request.lastContactChannel;
  if (!channel) return t('admin.requests.takenBy', { name });
  return t('admin.requests.takenByVia', { name, channel: t(`admin.contact.channels.${channel}`) });
}

/** The outcome of the call in one line: the visit, the refusal or the order. */
function Outcome({ request }: { request: RequestView }) {
  const parts: string[] = [];
  if (request.status === 'WAITING' && request.visitAt) {
    parts.push(
      t('admin.requests.visitLine', {
        time: formatDayTime(request.visitAt),
        point: request.visitPointName ?? '',
      }),
    );
  }
  if (request.status === 'CANCELLED' && request.cancelReason) {
    const reason = t(`admin.requests.reasons.${request.cancelReason}`);
    parts.push(request.cancelComment ? `${reason}: ${request.cancelComment}` : reason);
  }
  if (request.takenByName) parts.push(takenLine(request, request.takenByName));
  if (parts.length === 0) return null;
  return <span className="adm-list__sub">{parts.join(' · ')}</span>;
}

/** Items the customer chose on the site, with the prices of that moment. */
function Items({ request }: { request: RequestView }) {
  if (request.items.length === 0) return null;
  return (
    <ul className="adm-request__items">
      {request.items.map((item, index) => (
        <li key={index}>
          {item.serviceName} —{' '}
          {item.priceRub == null ? t('admin.order.priceOnCheck') : formatPrice(item.priceRub, item.fromPrice)}
        </li>
      ))}
    </ul>
  );
}

interface ActionsProps {
  request: RequestView;
  /** "main": only the main step; "rest": everything but it; omitted: all, as on a wide screen. */
  part?: 'main' | 'rest';
  onOpen: (open: Open) => void;
  onChanged: () => void;
  /** Goes after the steps in the same line: "More" on a phone. */
  extra?: ReactNode;
}

/** Steps open to the status (specs/repair-requests); the server checks every transition again. */
function Actions({ request, part, onOpen, onChanged, extra }: ActionsProps) {
  const navigate = useNavigate();
  const submit = useSubmit();
  const status = request.status;
  const open = isOpen(request);
  const main = mainStep(request);
  const showMain = part !== 'rest';
  const showRest = part !== 'main';

  async function step(action: 'take' | 'reopen') {
    const path = { params: { path: { id: request.id } } };
    const body = { version: request.version };
    const call =
      action === 'take'
        ? api.POST('/api/v1/admin/requests/{id}/take', { ...path, body })
        : api.POST('/api/v1/admin/requests/{id}/reopen', { ...path, body });
    const saved = await submit.run(() => unwrap(call));
    if (saved) onChanged();
  }

  return (
    <div className="adm-actions">
      {showMain && main === 'openOrder' && request.orderId && (
        <Link className="btn btn--ghost cut" to={orderPath(request.orderId)}>
          {t('admin.requests.openOrder')}
        </Link>
      )}
      {showMain && main === 'makeOrder' && (
        // At a new request the filled button is the contact (specs/client-contact), the order steps aside.
        <Button
          variant={status === 'NEW' ? 'ghost' : 'primary'}
          onClick={() => void navigate('/admin/orders/new', { state: { request } })}
        >
          {t('admin.requests.makeOrder')}
        </Button>
      )}
      {showRest && status === 'NEW' && (
        <Button variant="ghost" busy={submit.busy} onClick={() => void step('take')}>
          {t('admin.requests.take')}
        </Button>
      )}
      {showRest && open && (
        <Button variant="ghost" onClick={() => onOpen('visit')}>
          {status === 'WAITING' ? t('admin.requests.moveVisit') : t('admin.requests.visit')}
        </Button>
      )}
      {showRest && open && (
        <Button variant="ghost" onClick={() => onOpen('cancel')}>
          {t('admin.requests.cancel')}
        </Button>
      )}
      {showMain && main === 'reopen' && (
        <Button variant="ghost" busy={submit.busy} onClick={() => void step('reopen')}>
          {t('admin.requests.reopen')}
        </Button>
      )}
      {extra}
    </div>
  );
}

interface StepsProps {
  request: RequestView;
  onChanged: () => void;
}

/**
 * Everything after the contact buttons. A wide screen shows all the steps; a phone shows the main step and
 * "More", which opens the other steps, the preferred way and the history in the card (specs/admin-mobile).
 */
function Steps({ request, onChanged }: StepsProps) {
  const narrow = useNarrow();
  const [open, setOpen] = useState<Open>();
  const [more, setMore] = useState(false);
  const [history, setHistory] = useState(false);
  function done() {
    setOpen(undefined);
    setMore(false);
    onChanged();
  }
  function close() {
    setOpen(undefined);
    setMore(false);
  }
  const historyButton = (
    <Button variant="ghost" onClick={() => setHistory(!history)} aria-expanded={history}>
      {history ? t('admin.requests.hideHistory') : t('admin.requests.history')}
    </Button>
  );
  const forms = (
    <>
      {open === 'visit' && <VisitForm request={request} onDone={done} onCancel={close} />}
      {open === 'cancel' && <CancelForm request={request} onDone={done} onCancel={close} />}
    </>
  );
  if (!narrow) {
    return (
      <>
        <Actions request={request} onOpen={setOpen} onChanged={onChanged} />
        {forms}
        {historyButton}
        {history && <RequestHistory requestId={request.id} />}
      </>
    );
  }
  const moreButton = (
    <Button variant="ghost" onClick={() => setMore(!more)} aria-expanded={more}>
      {t('admin.requests.more')}
    </Button>
  );
  return (
    <>
      <Actions request={request} part="main" onOpen={setOpen} onChanged={onChanged} extra={moreButton} />
      {more && (
        <div className="adm-request__more">
          <Actions
            request={request}
            part="rest"
            onOpen={setOpen}
            onChanged={onChanged}
            extra={historyButton}
          />
          {request.status !== 'DONE' && <RequestChannel request={request} onChanged={onChanged} />}
        </div>
      )}
      {forms}
      {history && <RequestHistory requestId={request.id} />}
    </>
  );
}

/** A request with its outcome, the steps after the call and the history (specs/repair-requests). */
/** "waits 7 min" at a new request nobody took, red after the norm; the day and time at any other. */
function Since({ request, clock }: { request: RequestView; clock?: WaitClock }) {
  if (request.status !== 'NEW' || !clock) return <>{formatDayTime(request.createdAt)}</>;
  const wait = waitOf(request.createdAt, clock.now, clock.normMinutes);
  return <span className={wait.late ? 'adm-wait adm-wait--late' : 'adm-wait'}>{wait.text}</span>;
}

interface CardProps {
  request: RequestView;
  /** The clock of the list: with it a new request shows how long it waits. */
  clock?: WaitClock;
  onChanged: () => void;
}

export function RequestCard({ request: initial, clock, onChanged }: CardProps) {
  const narrow = useNarrow();
  // A contact answers with the changed request; it is shown here until the list loads again.
  const [request, setRequest] = useState(initial);
  const [seen, setSeen] = useState(initial);
  if (initial !== seen) {
    setSeen(initial);
    setRequest(initial);
  }
  const late = request.status === 'WAITING' && isLate(request.visitAt);
  return (
    <li className="adm-list__row adm-request">
      <span className="adm-list__main">
        <b>{request.name ?? formatPhone(request.phone)}</b> {request.modelName}
      </span>
      <span className="adm-list__side">
        {request.source !== 'SITE' && (
          <span className="adm-chip adm-chip--dark">{t(`admin.requests.source.${request.source}`)}</span>
        )}
        {late && <span className="adm-chip adm-chip--red">{t('admin.requests.noShow')}</span>}
        <span className={request.status === 'NEW' ? 'adm-chip adm-chip--dark' : 'adm-chip'}>
          {t(`admin.requests.status.${request.status}`)}
        </span>
      </span>
      <span className="adm-list__sub">
        {formatPhone(request.phone)} · <Since request={request} clock={clock} />
        {request.items.length > 0 && <> · {formatPrice(request.totalRub, request.totalFrom)}</>}
        {request.orderNumber && <> · {t('admin.requests.order', { number: request.orderNumber })}</>}
      </span>
      <Outcome request={request} />
      <Items request={request} />
      {request.comment && <p className="adm-request__comment">{request.comment}</p>}
      <RequestContact request={request} onChanged={onChanged} onContacted={setRequest} withPicker={!narrow} />
      <Steps request={request} onChanged={onChanged} />
    </li>
  );
}
