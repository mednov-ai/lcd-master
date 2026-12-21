import { useEffect, useState } from 'react';
import { t } from '../i18n';
import { isStaffMarked } from '../staffMark';
import { formatPhone } from '../track/format';
import { ANCHORS, MAIN_PHONE } from './contacts';
import { SiteNav } from './SiteNav';
import { SkipLink } from './SkipLink';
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

interface SiteHeaderProps {
  /** Home page: "To the model search" is the first Tab stop, before the header. */
  onSkip?: () => void;
}

export function SiteHeader({ onSkip }: SiteHeaderProps) {
  const scrolled = useScrolled();
  // Read once before the first paint: the link is there from the start, the header does not shift.
  const [staff] = useState(isStaffMarked);
  return (
    <>
      {onSkip && <SkipLink onGo={onSkip} />}
      <header className={scrolled ? 'site-hd is-scrolled' : 'site-hd'}>
        <div className="wrap site-hd__row">
          <a className="site-hd__brand" href={import.meta.env.BASE_URL} aria-label={t('brand.name')}>
            <Wordmark height={36} />
          </a>
          <SiteNav />
          <div className="site-hd__end">
            {staff && (
              <a className="site-hd__admin" href={`${import.meta.env.BASE_URL}admin`} rel="nofollow">
                {t('site.header.admin')}
              </a>
            )}
            <a className="site-hd__phone" href={`tel:${MAIN_PHONE}`}>
              {formatPhone(MAIN_PHONE)}
            </a>
            <a className="btn cut site-hd__book" href={`#${ANCHORS.book}`}>
              {t('site.book')}
            </a>
          </div>
        </div>
      </header>
    </>
  );
}
