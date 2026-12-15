import { useCallback, useEffect, useRef, useState } from 'react';
import type { components } from '../api/schema';
import { t, type MessageKey } from '../i18n';
import { ANCHORS, POINTS } from './contacts';
import { plural } from './plural';
import { useTicker } from './useTicker';
import { revealRef } from './reveal';

export type ReviewsData = components['schemas']['ReviewsView'];

const date = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
const rating = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
/** Space between cards in the strip, as in reviews.css. */
const GAP_PX = 12;
/** A few pixels of rounding still count as "at the edge". */
const EDGE_PX = 8;

export function pointTitle(org: string): string {
  if (!POINTS.some((p) => p.org === org)) return '';
  return t(`site.points.${org}.title` as MessageKey);
}

function formatDate(day: string): string {
  return date.format(new Date(`${day}T12:00:00`)).replace(' \u0433.', '');
}

function Sources({ data }: { data: ReviewsData }) {
  return (
    <div className="rv-src">
      {data.sources
        .filter((s) => s.rating != null)
        .map((s) => (
          <a key={s.orgId} href={s.url} target="_blank" rel="noopener noreferrer">
            <b>{rating.format(s.rating ?? 0)}</b>
            <span>
              {pointTitle(s.orgId)}
              {s.reviewsCount != null && (
                <>
                  {' · '}
                  <em>{plural('site.reviews.count', s.reviewsCount)}</em>
                </>
              )}
            </span>
          </a>
        ))}
      <span className="rv-src__award">{t('site.reviews.award')}</span>
    </div>
  );
}

function Arrow({ back }: { back: boolean }) {
  return (
    <svg width="18" height="14" viewBox="0 0 18 14" aria-hidden="true">
      <path
        d={back ? 'M7 1 1 7l6 6M1 7h16' : 'm11 1 6 6-6 6M17 7H1'}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      />
    </svg>
  );
}

type Review = ReviewsData['reviews'][number];

/** One review; [copy] is the second, hidden set that lets the moving strip go round. */
function ReviewCard({
  review,
  url,
  copy = false,
}: {
  review: Review;
  url: string | undefined;
  copy?: boolean;
}) {
  return (
    <article className={copy ? 'rv rv--copy cut' : 'rv cut'} aria-hidden={copy || undefined} inert={copy}>
      <div className="rv__top">
        <span className="rv__stars" role="img" aria-label={t('site.reviews.stars')}>
          <i />
          <i />
          <i />
          <i />
          <i />
        </span>
        <time dateTime={review.date}>{formatDate(review.date)}</time>
      </div>
      <p>{review.text}</p>
      <footer>
        <span>
          <b>{review.author}</b>
          <small>{pointTitle(review.orgId)}</small>
        </span>
        <a href={url} target="_blank" rel="noopener noreferrer">
          {t('site.reviews.onMaps')}
        </a>
      </footer>
    </article>
  );
}

/** Five-star reviews from Yandex Maps (updated by the server once a day) with the rating of each point. */
export function Reviews({ data }: { data: ReviewsData | undefined }) {
  const track = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });
  // The strip moves by itself only when the cards do not all fit (and motion is allowed).
  const [loop, setLoop] = useState(false);
  const view = useRef<HTMLDivElement>(null);
  const ticker = useTicker(view, track, loop);
  const sourceUrl = new Map((data?.sources ?? []).map((s) => [s.orgId, s.url]));

  const measure = useCallback(() => {
    const el = track.current;
    if (!el) return;
    const overflows = el.scrollWidth > el.clientWidth + EDGE_PX;
    if (overflows && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) setLoop(true);
    setEdges({
      start: el.scrollLeft < EDGE_PX,
      end: el.scrollLeft + el.clientWidth >= el.scrollWidth - EDGE_PX,
    });
  }, []);

  useEffect(() => {
    const frame = requestAnimationFrame(measure);
    return () => cancelAnimationFrame(frame);
  }, [measure, data]);

  if (!data || data.reviews.length === 0) return null;

  function step(direction: number) {
    const el = track.current;
    const card = el?.querySelector<HTMLElement>('.rv');
    if (!el || !card) return;
    if (loop) {
      ticker.nudge(direction);
      return;
    }
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollBy({ left: direction * (card.offsetWidth + GAP_PX), behavior: smooth ? 'smooth' : 'auto' });
  }

  return (
    <section className="reviews" id={ANCHORS.reviews} ref={revealRef}>
      <div className="rv-head">
        <h2 className="big">{t('site.reviews.title')}</h2>
        <div className="rv-nav">
          <button
            type="button"
            className="cut"
            aria-label={t('site.reviews.prev')}
            disabled={!loop && edges.start}
            onClick={() => step(-1)}
          >
            <Arrow back />
          </button>
          <button
            type="button"
            className="cut"
            aria-label={t('site.reviews.next')}
            disabled={!loop && edges.end}
            onClick={() => step(1)}
          >
            <Arrow back={false} />
          </button>
        </div>
        <Sources data={data} />
      </div>
      <div className={loop ? 'rv-view rv-view--ticker' : 'rv-view'} ref={view}>
        <div className={loop ? 'rv-track rv-track--ticker' : 'rv-track'} ref={track} onScroll={measure}>
          {data.reviews.map((review) => (
            <ReviewCard key={review.id} review={review} url={sourceUrl.get(review.orgId)} />
          ))}
          {loop &&
            data.reviews.map((review) => (
              <ReviewCard key={`copy-${review.id}`} review={review} url={sourceUrl.get(review.orgId)} copy />
            ))}
        </div>
      </div>
    </section>
  );
}
