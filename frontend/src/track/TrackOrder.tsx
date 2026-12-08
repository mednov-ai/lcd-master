import type { components } from '../api/schema';
import { t, type MessageKey } from '../i18n';
import { formatDay, formatDayTime, formatPhone, formatPrice, warrantyEnd } from './format';

export type TrackView = components['schemas']['TrackView'];
type Status = TrackView['status'];

const statusKey = (status: Status) => `track.status.${status}` as MessageKey;
const hintKey = (status: Status) => `track.hint.${status}` as MessageKey;

/** One fact of the order: a label and a value, shown only when the value exists. */
function Fact({ label, value }: { label: string; value: string | undefined }) {
  if (!value) return null;
  return (
    <div className="trk-fact">
      <dt className="muted">{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function Facts({ order }: { order: TrackView }) {
  const sum = order.agreedRub ?? order.preliminaryRub;
  // An agreed sum is exact; a preliminary one may hold "from" prices.
  const from = order.agreedRub == null && order.preliminaryFrom;
  const sumLabel = order.agreedRub != null ? t('track.agreed') : t('track.preliminary');
  const warranty =
    order.issuedAt && order.warrantyDays
      ? formatDay(warrantyEnd(order.issuedAt, order.warrantyDays))
      : undefined;
  return (
    <dl className="trk-facts">
      <Fact label={t('track.accepted')} value={formatDay(order.createdAt)} />
      {!order.pickup && !order.issuedAt && (
        <Fact label={t('track.due')} value={order.dueAt ? formatDay(order.dueAt) : undefined} />
      )}
      <Fact label={sumLabel} value={sum != null && sum > 0 ? formatPrice(sum, from) : undefined} />
      <Fact label={t('track.issued')} value={order.issuedAt ? formatDay(order.issuedAt) : undefined} />
      <Fact label={t('track.warranty')} value={warranty} />
    </dl>
  );
}

function Pickup({ point }: { point: NonNullable<TrackView['pickup']> }) {
  return (
    <section className="trk-pickup" aria-labelledby="trk-pickup">
      <h2 id="trk-pickup" className="disp trk-h2">
        {t('track.pickup')}
      </h2>
      <p className="trk-pickup__name">{point.name}</p>
      <p className="muted">{point.address}</p>
      {point.phone && (
        <a className="btn cut trk-pickup__call" href={`tel:${point.phone}`}>
          {t('track.call')} {formatPhone(point.phone)}
        </a>
      )}
    </section>
  );
}

function History({ steps }: { steps: TrackView['history'] }) {
  const latestFirst = [...steps].reverse();
  return (
    <section aria-labelledby="trk-history">
      <h2 id="trk-history" className="disp trk-h2">
        {t('track.history')}
      </h2>
      <ol className="trk-history">
        {latestFirst.map((step, index) => (
          <li
            key={`${step.at}-${step.status}`}
            className={index === 0 ? 'trk-step trk-step--now' : 'trk-step'}
          >
            <span className="trk-step__name">{t(statusKey(step.status))}</span>
            <time className="muted" dateTime={step.at}>
              {formatDayTime(step.at)}
            </time>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Order as the customer sees it: status in plain words, facts, where to pick it up and the history. */
export function TrackOrder({ order, telegramLink }: { order: TrackView; telegramLink?: string }) {
  return (
    <article className="trk">
      <p className="trk-number disp">{order.number}</p>
      <p className="trk-device">{order.deviceName}</p>
      <h1 className="disp trk-status" data-status={order.status}>
        {t(statusKey(order.status))}
      </h1>
      {t(hintKey(order.status)) && <p className="trk-hint">{t(hintKey(order.status))}</p>}
      <Facts order={order} />
      {order.pickup && <Pickup point={order.pickup} />}
      {telegramLink && (
        <a className="btn btn--dark cut trk-tg" href={telegramLink}>
          {t('track.telegram')}
        </a>
      )}
      <History steps={order.history} />
    </article>
  );
}
