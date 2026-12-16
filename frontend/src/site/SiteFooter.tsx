import { t } from '../i18n';
import { ANCHORS, MAIN_PHONE, POINTS, PRIVACY_PATH } from './contacts';
import { BookLink, type BookLinkProps } from './BookLink';
import { pointText } from './RepairPoint';
import { Wordmark } from './Wordmark';

const REVIEWS_URL = `https://yandex.ru/maps/org/lcd_master/${POINTS[0].org}/reviews`;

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
              <b>{pointText(point.org, 'address')}</b> — {pointText(point.org, 'offer')}
            </li>
          ))}
        </ul>
        {/* The quiet links: the policy and, for staff only, the sign-in. */}
        <div className="site-ft__quiet">
          <a href={`${import.meta.env.BASE_URL}${PRIVACY_PATH}`}>{t('site.footer.privacy')}</a>
          <a href={`${import.meta.env.BASE_URL}admin`} rel="nofollow">
            {t('site.footer.staff')}
          </a>
        </div>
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
      <BookLink nudge={nudge} text={t('site.book')} />
    </div>
  );
}
