import { useId } from 'react';
import { t } from '../i18n';
import { FLAT, Sheen } from './Sheen';
import './lcd-logo.css';

/**
 * LCD-Master emblem. Paths come from sketches/logo/lcd-master-full-flat.svg (layer emblem: ring, L, C, D);
 * copy them again if the logo changes.
 * - loop: the "fill" animation (L, LC, LCD, then all fade): the loading indicator only;
 * - hover: flat emblem with a light band crossing it once on hover or press;
 * - none: flat emblem at rest.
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
  if (play !== 'loop') return <FlatEmblem hover={play === 'hover'} size={size} label={label} />;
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

const EMBLEM_W = 294;
const EMBLEM_H = 316;

function FlatEmblem({ hover, size, label }: { hover: boolean; size: number | string; label?: string }) {
  const id = `lcd${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <svg
      className={hover ? 'gloss gloss--hover' : 'gloss'}
      style={{ width: size, height: 'auto' }}
      viewBox={`0 0 ${EMBLEM_W} ${EMBLEM_H}`}
      role="img"
      aria-label={label ?? t('brand.name')}
    >
      <Sheen id={id} width={EMBLEM_W} height={EMBLEM_H}>
        <g transform="translate(15 64)">
          <g className="gloss__ring" fill={FLAT.ring}>
            <Ring />
          </g>
          <g className="gloss__ink" fill={FLAT.ink}>
            <path d={LETTERS.L} />
            <path d={LETTERS.C} />
            <path d={LETTERS.D} />
          </g>
        </g>
      </Sheen>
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
