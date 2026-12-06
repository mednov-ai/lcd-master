import { t } from '../i18n';
import { ANCHORS, MAIN_PHONE, POINTS } from './contacts';
import type { BookLinkProps } from './PricePanel';
import { BookLink } from './PricePanel';
import { pointText } from './RepairPoint';
import { Wordmark } from './Wordmark';

const REVIEWS_URL = `https://yandex.ru/maps/org/lcd_master/${POINTS[0].org}/reviews`;

/** "180 days of warranty" line between the prices and the reviews, as in the sketch. */
export function Warranty() {
  return (
    <div className="warranty">
      <div className="warranty__n">{t('site.warranty.days')}</div>
      <div className="warranty__t">
        <b>{t('site.warranty.title')}</b>
        <p>{t('site.warranty.text')}</p>
      </div>
    </div>
  );
}

export function SiteFooter({ telegramBot }: { telegramBot: string | null | undefined }) {
  return (
    <footer className="site-ft">
      <div className="wrap site-ft__row">
        <Wordmark decorative={false} />
        <nav aria-label={t('site.nav.label')}>
          {telegramBot && (
            <a href={`https://t.me/${telegramBot}`} target="_blank" rel="noopener noreferrer">
              {t('site.footer.telegram')}
            </a>
          )}
          <a href={REVIEWS_URL} target="_blank" rel="noopener noreferrer">
            {t('site.footer.reviews')}
          </a>
          <a href={`#${ANCHORS.addresses}`}>{t('site.nav.addresses')}</a>
        </nav>
      </div>
      <div className="wrap site-ft__low">
        <ul className="site-ft__points">
          {POINTS.map((point) => (
            <li key={point.org}>
              <b>{pointText(point.org, 'title')}</b> — {pointText(point.org, 'offer')}
            </li>
          ))}
        </ul>
        {/* Quiet on purpose: visitors do not need it, staff know where to look. */}
        <a className="site-ft__staff" href={`${import.meta.env.BASE_URL}admin`} rel="nofollow">
          {t('site.footer.staff')}
        </a>
      </div>
    </footer>
  );
}

/** "Call / Book" pinned to the bottom of a phone screen. */
export function Dock({ nudge }: Pick<BookLinkProps, 'nudge'>) {
  return (
    <div className="dock" role="group" aria-label={t('site.dock.label')}>
      <a className="btn btn--dark cut" href={`tel:${MAIN_PHONE}`}>
        {t('site.search.call')}
      </a>
      <BookLink nudge={nudge} text={t('site.bookDiscount')} />
    </div>
  );
}
