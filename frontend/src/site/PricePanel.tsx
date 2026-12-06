import { useLayoutEffect, useRef, type CSSProperties } from 'react';
import type { Query } from '../api/hooks';
import { t } from '../i18n';
import { formatRub } from '../track/format';
import { Button } from '../ui/Button';
import { LcdLoader, LcdLogo } from '../ui/LcdLogo';
import { ANCHORS, MAIN_PHONE } from './contacts';
import { plural } from './plural';
import { hasDemo, pickedTotal, type ModelPrices, type PublicPrice } from './prices';
import { RepairPoint } from './RepairPoint';
import { shimmerRef } from '../ui/shimmer';
import { useCountUp } from './useCountUp';

interface PricePanelProps {
  slug: string | undefined;
  /** The prices are an example the visitor did not choose: no loader, no error, a "for example" label. */
  example: boolean;
  /** No entrance motion: the example appears unasked, and taking it over must not replay it. */
  quiet: boolean;
  prices: Query<ModelPrices | null>;
  picked: string[];
  onToggle: (serviceId: string) => void;
  onOtherModel: () => void;
  /** Grows each time a service is ticked: the "Book" buttons glint once (the next step is there). */
  nudge: number;
}

export interface BookLinkProps {
  nudge: number;
  className?: string;
  text: string;
}

/**
 * "Book" link: the main button, it shimmers by itself and glints once after a service is ticked;
 * the key restarts the glint.
 */
export function BookLink({ nudge, className, text }: BookLinkProps) {
  const classes = ['btn', 'cut', 'btn--shimmer'];
  if (nudge > 0) classes.push('btn--glint');
  if (className) classes.push(className);
  return (
    <a key={nudge} ref={shimmerRef} className={classes.join(' ')} href={`#${ANCHORS.book}`}>
      {text}
    </a>
  );
}

function Empty() {
  return (
    <div className="panel__empty">
      <LcdLogo size={64} />
      <b>{t('site.panel.emptyTitle')}</b>
      <span>{t('site.panel.emptyText')}</span>
    </div>
  );
}

function priceText(service: PublicPrice): string {
  if (service.priceRub == null) return t('site.panel.onRequest');
  if (service.priceRub === 0) return t('site.panel.free');
  return formatRub(service.priceRub);
}

function ServiceRow({
  service,
  index,
  on,
  onToggle,
}: {
  service: PublicPrice;
  index: number;
  on: boolean;
  onToggle: () => void;
}) {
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
      {service.duration && <small>{service.duration}</small>}
    </button>
  );
}

function Total({ services, picked }: { services: PublicPrice[]; picked: string[] }) {
  const shown = useCountUp(pickedTotal(services, picked));
  if (picked.length === 0) return null;
  return (
    <div className="total cut" aria-live="polite">
      <span>{plural('site.panel.services', picked.length)}</span>
      <b>{formatRub(shown)}</b>
    </div>
  );
}

function Prices({
  data,
  picked,
  onToggle,
  onOtherModel,
  nudge,
  example,
}: Omit<PricePanelProps, 'slug' | 'prices' | 'quiet'> & { data: ModelPrices }) {
  return (
    <>
      <div className="panel__head" key={data.slug}>
        <div>
          {example && <span className="panel__eyebrow">{t('site.panel.exampleLabel')}</span>}
          <h2 className="panel__model">{data.name}</h2>
          <small>
            {data.brand} · {example ? t('site.panel.exampleHint') : t('site.panel.pick')}
          </small>
        </div>
        {hasDemo(data) && <span className="demo-mark">{t('site.panel.demo')}</span>}
      </div>
      <button type="button" className="panel__change" onClick={onOtherModel}>
        {t('site.panel.change')}
      </button>
      <div className="panel__list" key={`list-${data.slug}`}>
        {data.services.map((service, i) => (
          <ServiceRow
            key={service.serviceId}
            service={service}
            index={i}
            on={picked.includes(service.serviceId)}
            onToggle={() => onToggle(service.serviceId)}
          />
        ))}
      </div>
      <Total services={data.services} picked={picked} />
      <p className="panel__note">{t('site.panel.note')}</p>
      <div className="panel__act">
        <a className="btn btn--dark cut" href={`tel:${MAIN_PHONE}`}>
          {t('site.panel.call')}
        </a>
        <BookLink nudge={nudge} text={t('site.panel.book')} />
      </div>
      <RepairPoint className="panel__where" />
    </>
  );
}

/**
 * While the next model's prices load, the panel keeps the height it had with the previous prices,
 * so the page below it does not jump up and back down. Returns the ref for the panel.
 */
function useHeldHeight(showing: boolean, waiting: boolean) {
  const box = useRef<HTMLElement>(null);
  const height = useRef(0);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    if (waiting && height.current > 0) {
      el.style.minHeight = `${height.current}px`;
      return;
    }
    el.style.minHeight = '';
    height.current = 0;
    if (!showing) return;
    // The panel grows after a tick (the total line), so its height is followed, not read once.
    const observer = new ResizeObserver(() => {
      height.current = el.offsetHeight;
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [showing, waiting]);
  return box;
}

/** Prices of the chosen model right under the search; the logo animation only while really waiting. */
export function PricePanel({ slug, prices, quiet, ...rest }: PricePanelProps) {
  const current = prices.data && prices.data.slug === slug ? prices.data : undefined;
  const waiting = Boolean(slug) && !current && !prices.error && !rest.example;
  const box = useHeldHeight(current !== undefined, waiting);
  let body;
  if (!slug) body = <Empty />;
  else if (current) body = <Prices data={current} {...rest} />;
  else if (rest.example) body = <Empty />;
  else if (prices.error)
    body = (
      <div className="panel__empty">
        <span>{t('site.panel.failed')}</span>
        <Button variant="dark" onClick={prices.reload}>
          {t('site.panel.retry')}
        </Button>
      </div>
    );
  else if (prices.showLoader) body = <LcdLoader text={t('site.panel.loading')} size={60} />;
  return (
    <aside
      ref={box}
      className={quiet ? 'panel panel--quiet cut' : 'panel cut'}
      id={ANCHORS.prices}
      aria-live="polite"
    >
      <div className="panel__in">{body}</div>
    </aside>
  );
}
