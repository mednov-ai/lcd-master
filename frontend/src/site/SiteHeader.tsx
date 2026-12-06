import { useEffect, useState } from 'react';
import { t } from '../i18n';
import { formatPhone } from '../track/format';
import { ANCHORS, MAIN_PHONE } from './contacts';
import { SiteNav } from './SiteNav';
import { Wordmark } from './Wordmark';

/** Past this many pixels the header gets more compact and casts a shadow over the page. */
const SCROLLED_AT = 8;

function useScrolled(): boolean {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const check = () => setScrolled(window.scrollY > SCROLLED_AT);
    check();
    window.addEventListener('scroll', check, { passive: true });
    return () => window.removeEventListener('scroll', check);
  }, []);
  return scrolled;
}

export function SiteHeader() {
  const scrolled = useScrolled();
  return (
    <header className={scrolled ? 'site-hd is-scrolled' : 'site-hd'}>
      <div className="wrap site-hd__row">
        <a className="site-hd__brand" href={import.meta.env.BASE_URL} aria-label={t('brand.name')}>
          <Wordmark height={36} />
        </a>
        <SiteNav />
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
