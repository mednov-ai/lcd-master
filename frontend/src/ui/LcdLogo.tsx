import { useId } from 'react';
import { t } from '../i18n';
import { EMBLEM, fillOf, GlossDefs, Glossy } from './gloss';
import './lcd-logo.css';

/**
 * LCD-Master emblem. Paths come from sketches/logo/emblem-gloss.svg (layers ring, L, C, D);
 * copy them again if the logo changes.
 * - loop: flat emblem with the "fill" animation (L, LC, LCD, then all fade): the loading indicator only;
 * - hover: gloss emblem whose reflection slides once on hover or press;
 * - none: gloss emblem at rest.
 */
const RING = 'M50 -25 C74 -46 101 -56 132 -56 S190 -46 214 -25 H170 Q132 -38 94 -25 Z';
export const LETTERS = {
  L: 'M0 0 H29 L132 188 L160 137 H188 L132 239 Z',
  C: 'M57 0 H113 L127 25 H99 L134 89 H162 L176 114 H120 Z',
  D: 'M141 0 H264 L201 114 L168 53 H195 L201 64 L222 25 H155 Z',
};

export type LogoPlay = 'loop' | 'hover' | 'none';

interface LcdLogoProps {
  play?: LogoPlay;
  /** Light letters for the loader on a filled button. */
  onDark?: boolean;
  size?: number | string;
  label?: string;
}

/** The three arcs of the broken ring around the letters. */
export function Ring() {
  return (
    <>
      <path d={RING} />
      <path d={RING} transform="rotate(120 132 82)" />
      <path d={RING} transform="rotate(-120 132 82)" />
    </>
  );
}

export function LcdLogo({ play = 'none', onDark = false, size = 48, label }: LcdLogoProps) {
  if (play !== 'loop') return <GlossEmblem hover={play === 'hover'} size={size} label={label} />;
  const classes = ['lcd', 'lcd--animate'];
  if (onDark) classes.push('lcd--on-dark');
  return (
    <svg
      className={classes.join(' ')}
      style={{ width: size, height: 'auto' }}
      viewBox="-12 -62 288 306"
      role="img"
      aria-label={label ?? t('brand.name')}
    >
      <g className="lcd__ring">
        <Ring />
      </g>
      <path className="lcd__ltr lcd__ltr--L" d={LETTERS.L} />
      <path className="lcd__ltr lcd__ltr--C" d={LETTERS.C} />
      <path className="lcd__ltr lcd__ltr--D" d={LETTERS.D} />
    </svg>
  );
}

/** The emblem art in the coordinates of emblem-gloss.svg (box 294 x 316). */
export function EmblemArt({ prefix }: { prefix: string }) {
  return (
    <g transform="translate(15 64)">
      <g fill={fillOf(prefix, 'red-arc')}>
        <Ring />
      </g>
      <g fill={fillOf(prefix, 'ink')}>
        <path d={LETTERS.L} />
        <path d={LETTERS.C} />
        <path d={LETTERS.D} />
      </g>
    </g>
  );
}

function GlossEmblem({ hover, size, label }: { hover: boolean; size: number | string; label?: string }) {
  const prefix = `lcd${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <svg
      className={hover ? 'gloss gloss--hover' : 'gloss'}
      style={{ width: size, height: 'auto' }}
      viewBox="0 0 294 316"
      role="img"
      aria-label={label ?? t('brand.name')}
    >
      <defs>
        <GlossDefs prefix={prefix} />
      </defs>
      <Glossy prefix={prefix} piece={EMBLEM}>
        <EmblemArt prefix={prefix} />
      </Glossy>
    </svg>
  );
}

interface LcdLoaderProps {
  text?: string;
  size?: number;
  fullscreen?: boolean;
}

/** Loading indicator used instead of a spinner. Show it only for real waiting (see useDelayed). */
export function LcdLoader({ text = t('common.loading'), size = 72, fullscreen = false }: LcdLoaderProps) {
  return (
    <div
      className={fullscreen ? 'lcd-loader lcd-loader--fullscreen' : 'lcd-loader'}
      role="status"
      aria-live="polite"
    >
      <LcdLogo play="loop" size={size} label={text} />
      {text && <span className="lcd-loader__text">{text}</span>}
    </div>
  );
}
