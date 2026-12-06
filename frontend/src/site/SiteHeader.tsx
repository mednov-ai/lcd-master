import { t } from '../i18n';
import { formatPhone } from '../track/format';
import { LcdLogo } from '../ui/LcdLogo';
import { ANCHORS, MAIN_PHONE } from './contacts';
import { Wordmark } from './Wordmark';

export function SiteHeader() {
  return (
    <header className="site-hd">
      <div className="wrap site-hd__row">
        <a className="site-hd__brand" href={import.meta.env.BASE_URL} aria-label={t('brand.name')}>
          <LcdLogo play="hover" size={38} />
          <Wordmark />
        </a>
        <nav className="site-hd__nav" aria-label={t('site.nav.label')}>
          <a href={`#${ANCHORS.prices}`}>{t('site.nav.prices')}</a>
          <a href={`#${ANCHORS.reviews}`}>{t('site.nav.reviews')}</a>
          <a href={`#${ANCHORS.addresses}`}>{t('site.nav.addresses')}</a>
        </nav>
        <div className="site-hd__end">
          <a className="site-hd__phone" href={`tel:${MAIN_PHONE}`}>
            {formatPhone(MAIN_PHONE)}
          </a>
          <a className="btn cut site-hd__book" href={`#${ANCHORS.book}`}>
            {t('site.bookDiscount')}
          </a>
        </div>
      </div>
    </header>
  );
}
