import { useEffect, useRef, useState } from 'react';
import { t } from '../i18n';
import { ANCHORS } from './contacts';

const SECTIONS = [
  { id: ANCHORS.prices, label: 'site.nav.prices' },
  { id: ANCHORS.reviews, label: 'site.nav.reviews' },
  { id: ANCHORS.visit, label: 'site.nav.workshop' },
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

/** Puts the plate behind a link (hovered: a filled button, at rest: a pale one), or hides it. */
function movePlate(plate: HTMLElement | null, link: HTMLElement | null | undefined, hovered: boolean) {
  if (!plate) return;
  if (!link) {
    plate.style.opacity = '0';
    return;
  }
  plate.dataset.mode = hovered ? 'hover' : 'rest';
  plate.style.opacity = '1';
  plate.style.width = `${link.offsetWidth}px`;
  plate.style.transform = `translateX(${link.offsetLeft}px)`;
}

/**
 * Header menu. Under the pointer (or keyboard focus) a link turns into a filled button: the plate
 * behind it slides from link to link. At rest a pale plate stands behind the section in the middle
 * of the screen; that link is also marked as current.
 */
export function SiteNav() {
  const current = useCurrentSection();
  const [hovered, setHovered] = useState<string | null>(null);
  const plate = useRef<HTMLSpanElement>(null);
  const links = useRef(new Map<string, HTMLAnchorElement>());

  const target = hovered ?? current;
  useEffect(() => {
    movePlate(plate.current, target ? links.current.get(target) : null, hovered !== null);
  });

  const classOf = (id: string) => {
    if (id === hovered) return 'is-hover';
    if (id === current) return 'is-current';
    return undefined;
  };

  return (
    <nav className="site-hd__nav" aria-label={t('site.nav.label')} onPointerLeave={() => setHovered(null)}>
      <span ref={plate} className="site-hd__plate" aria-hidden="true" />
      {SECTIONS.map((section) => (
        <a
          key={section.id}
          ref={(el) => {
            if (el) links.current.set(section.id, el);
          }}
          href={`#${section.id}`}
          className={classOf(section.id)}
          aria-current={section.id === current ? 'location' : undefined}
          onPointerEnter={() => setHovered(section.id)}
          onFocus={() => setHovered(section.id)}
          onBlur={() => setHovered(null)}
        >
          {t(section.label)}
        </a>
      ))}
    </nav>
  );
}
