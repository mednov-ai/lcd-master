import type { CSSProperties } from 'react';
import { t } from '../i18n';
import { formatPrice } from '../track/format';
import { MAIN_PHONE } from './contacts';
import { formatDuration } from './duration';
import { plural } from './plural';
import {
  oneOfGroups,
  pickedFrom,
  pickedTotal,
  splitRows,
  type ModelPrices,
  type PublicPrice,
} from './prices';
import { BookLink } from './BookLink';
import { useCountUp } from './useCountUp';

function priceText(service: PublicPrice): string {
  if (service.priceRub == null) return t('site.panel.onRequest');
  if (service.priceRub === 0 && !service.fromPrice) return t('site.panel.free');
  return formatPrice(service.priceRub, service.fromPrice);
}

interface RowProps {
  service: PublicPrice;
  /** Place in the entrance order: rows slide in one after another. */
  index: number;
  on: boolean;
  onToggle: () => void;
}

function ServiceRow({ service, index, on, onToggle }: RowProps) {
  const classes = ['svc'];
  if (on) classes.push('is-on');
  if (service.priceRub == null) classes.push('svc--ask');
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={on}
      aria-label={`${service.name}, ${priceText(service)}`}
      className={classes.join(' ')}
      style={{ '--i': index } as CSSProperties}
      onClick={onToggle}
    >
      <span className="svc__chk" aria-hidden="true" />
      <b>{service.name}</b>
      <span className={service.priceRub === 0 ? 'svc__price svc__price--free' : 'svc__price'}>
        {priceText(service)}
      </span>
      {service.durationMinutes != null && <small>{formatDuration(service.durationMinutes)}</small>}
    </button>
  );
}

/** "One of the repairs is needed: A or B": why the other tick of the group went away. */
function oneOfText(names: string[]): string {
  const quoted = names.map((name) => t('site.panel.oneOfName', { name }));
  return t('site.panel.oneOf', { names: quoted.join(t('site.panel.oneOfOr')) });
}

function Total({ services, picked }: { services: PublicPrice[]; picked: string[] }) {
  const shown = useCountUp(pickedTotal(services, picked));
  if (picked.length === 0) return null;
  // Only "price on request" ticked: there is no sum to show, not "0 rub".
  const priced = services.some((s) => picked.includes(s.serviceId) && s.priceRub != null);
  return (
    <div className="total-box" aria-live="polite">
      <div className="total cut">
        <span>{plural('site.panel.services', picked.length)}</span>
        <b>{priced ? formatPrice(shown, pickedFrom(services, picked)) : t('site.panel.onRequest')}</b>
      </div>
      {oneOfGroups(services, picked).map((names) => (
        <p className="total__one-of" key={names.join()}>
          {oneOfText(names)}
        </p>
      ))}
    </div>
  );
}

export interface PanelListProps {
  data: ModelPrices;
  picked: string[];
  onToggle: (serviceId: string) => void;
  /** "All repairs" is open: by the visitor or by a symptom of a service under it. */
  moreOpen: boolean;
  onMoreToggle: (open: boolean) => void;
  nudge: number;
}

/** Six frequent repairs on view, the rest under "All repairs: N more", the total and the next step. */
export function PanelList({ data, picked, onToggle, moreOpen, onMoreToggle, nudge }: PanelListProps) {
  const rows = splitRows(data.services);
  const row = (service: PublicPrice, index: number) => (
    <ServiceRow
      key={service.serviceId}
      service={service}
      index={index}
      on={picked.includes(service.serviceId)}
      onToggle={() => onToggle(service.serviceId)}
    />
  );
  return (
    <div className="panel__main">
      <div className="panel__list" key={`list-${data.slug}`}>
        {rows.shown.map(row)}
      </div>
      {rows.more.length > 0 && (
        <details className="more" open={moreOpen} onToggle={(e) => onMoreToggle(e.currentTarget.open)}>
          <summary className="more__sum">{t('site.panel.more', { n: rows.more.length })}</summary>
          {/* The rest come up together when the list opens: a long queue would outlast 0.45 s. */}
          <div className="panel__list panel__list--more">{rows.more.map((service) => row(service, 0))}</div>
        </details>
      )}
      <Total services={data.services} picked={picked} />
      <div className="panel__act">
        <a className="btn btn--dark cut" href={`tel:${MAIN_PHONE}`}>
          {t('site.panel.call')}
        </a>
        <BookLink nudge={nudge} text={t('site.book')} />
      </div>
    </div>
  );
}
