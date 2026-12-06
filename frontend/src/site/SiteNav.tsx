import { useEffect, useRef, useState } from 'react';
import { t } from '../i18n';
import { ANCHORS } from './contacts';

const SECTIONS = [
  { id: ANCHORS.prices, label: 'site.nav.prices' },
  { id: ANCHORS.reviews, label: 'site.nav.reviews' },
  { id: ANCHORS.addresses, label: 'site.nav.addresses' },
] as const;

/** A section is the current one once its top passes this share of the screen height. */
const READING_LINE = 0.45;

/** The section the visitor is reading, or null above the first one. */
function currentSection(): string | null {
  const line = window.innerHeight * READING_LINE;
  let found: string | null = null;
  for (const section of SECTIONS) {
    const el = document.getElementById(section.id);
    if (el && el.getBoundingClientRect().top <= line) found = section.id;
  }
  return found;
}

/**
 * Id of the section in the middle of the screen. Checked on scroll, not by observing elements:
 * reviews and addresses render after their data arrive, later than the header.
 */
function useCurrentSection(): string | null {
  const [current, setCurrent] = useState<string | null>(null);
  useEffect(() => {
    let frame = 0;
    const check = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setCurrent(currentSection()));
    };
    check();
    window.addEventListener('scroll', check, { passive: true });
    window.addEventListener('resize', check);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', check);
      window.removeEventListener('resize', check);
    };
  }, []);
  return current;
}

/** Puts the slanted bar under a link, or hides it. */
function moveBar(bar: HTMLElement | null, link: HTMLElement | null | undefined) {
  if (!bar) return;
  if (!link) {
    bar.style.opacity = '0';
    return;
  }
  bar.style.opacity = '1';
  bar.style.width = `${link.offsetWidth}px`;
  bar.style.transform = `translateX(${link.offsetLeft}px) skewX(-30deg)`;
}

/**
 * Header menu. A slanted burgundy bar follows the pointer from link to link and, at rest,
 * stands under the section in the middle of the screen; that link is also marked as current.
 */
export function SiteNav() {
  const current = useCurrentSection();
  const bar = useRef<HTMLSpanElement>(null);
  const links = useRef(new Map<string, HTMLAnchorElement>());

  const rest = () => moveBar(bar.current, current ? links.current.get(current) : null);
  useEffect(rest);

  return (
    <nav className="site-hd__nav" aria-label={t('site.nav.label')} onPointerLeave={rest}>
      {SECTIONS.map((section) => (
        <a
          key={section.id}
          ref={(el) => {
            if (el) links.current.set(section.id, el);
          }}
          href={`#${section.id}`}
          className={section.id === current ? 'is-current' : undefined}
          aria-current={section.id === current ? 'location' : undefined}
          onPointerEnter={(e) => moveBar(bar.current, e.currentTarget)}
          onFocus={(e) => moveBar(bar.current, e.currentTarget)}
          onBlur={rest}
        >
          {t(section.label)}
        </a>
      ))}
      <span ref={bar} className="site-hd__bar" aria-hidden="true" />
    </nav>
  );
}
