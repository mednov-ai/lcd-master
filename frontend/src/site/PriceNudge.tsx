import { useEffect, useState, type RefObject } from 'react';
import { t } from '../i18n';
import { formatPrice } from '../track/format';
import type { Choice } from './BookingSection';
import { BookLink } from './BookLink';
import { ANCHORS } from './contacts';
import { pickedFrom, pickedTotal } from './prices';

/**
 * True while none of the watched elements crosses the screen (an observer, not a scroll handler):
 * the search, the prices and the request form, which the reminder would otherwise cover.
 */
function useAllAway(first: RefObject<HTMLElement | null>, second: RefObject<HTMLElement | null>): boolean {
  const [away, setAway] = useState(false);
  useEffect(() => {
    const seen = new Map<Element, boolean>();
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) seen.set(entry.target, entry.isIntersecting);
      let onScreen = false;
      for (const visible of seen.values()) if (visible) onScreen = true;
      setAway(!onScreen);
    });
    for (const ref of [first, second]) {
      if (ref.current) observer.observe(ref.current);
    }
    const form = document.getElementById(ANCHORS.book);
    if (form) observer.observe(form);
    return () => observer.disconnect();
  }, [first, second]);
  return away;
}

interface PriceNudgeProps {
  /** The search of the first screen and the price block: the reminder shows while both are off screen. */
  search: RefObject<HTMLElement | null>;
  prices: RefObject<HTMLElement | null>;
  choice: Choice | undefined;
  onAsk: () => void;
  onBack: () => void;
  nudge: number;
}

/**
 * Floating reminder at the bottom: "price in 1 tap" leads to the search; with ticked services it shows
 * the model, the total and "Book". Hidden, it is transparent, inert and takes no presses.
 */
export function PriceNudge({ search, prices, choice, onAsk, onBack, nudge }: PriceNudgeProps) {
  const away = useAllAway(search, prices);
  const services = choice?.services ?? [];
  const ids = services.map((s) => s.serviceId);
  return (
    <div
      className={away ? 'nudge is-shown' : 'nudge'}
      role="region"
      aria-label={t('site.nudge.label')}
      inert={!away}
    >
      {choice && services.length > 0 ? (
        <div className="nudge__sum cut">
          <button type="button" className="nudge__back" onClick={onBack}>
            <span>{choice.name}</span>
            <b>{formatPrice(pickedTotal(services, ids), pickedFrom(services, ids))}</b>
          </button>
          <BookLink nudge={nudge} className="btn--sm" text={t('site.nudge.book')} />
        </div>
      ) : (
        <button type="button" className="nudge__ask cut" onClick={onAsk}>
          <span className="top__dot" aria-hidden="true" />
          <span className="nudge__text">
            <span className="nudge__q">{t('site.nudge.ask')} </span>
            <b>{t('site.nudge.go')}</b>
          </span>
          <span className="nudge__arrow" aria-hidden="true">
            ↑
          </span>
        </button>
      )}
    </div>
  );
}
