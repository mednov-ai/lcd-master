import { t } from '../i18n';
import './lcd-logo.css';

/**
 * LCD-Master emblem with the "fill" animation: L, then LC, then LCD light up, then all fade (AGENTS.md "Brand").
 * Paths come from sketches/logo/lcd-master.svg (layers ring, L, C, D); copy them again if the logo changes.
 */
const RING = 'M50 -25 C74 -46 101 -56 132 -56 S190 -46 214 -25 H170 Q132 -38 94 -25 Z';

export type LogoPlay = 'loop' | 'hover' | 'none';

interface LcdLogoProps {
  /** loop: always animated (loading); hover: on mouse over; none: static. */
  play?: LogoPlay;
  onDark?: boolean;
  size?: number | string;
  label?: string;
}

export function LcdLogo({ play = 'none', onDark = false, size = 48, label }: LcdLogoProps) {
  const classes = ['lcd'];
  if (play === 'loop') classes.push('lcd--animate');
  if (play === 'hover') classes.push('lcd--hover');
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
        <path d={RING} />
        <path d={RING} transform="rotate(120 132 82)" />
        <path d={RING} transform="rotate(-120 132 82)" />
      </g>
      <path className="lcd__ltr lcd__ltr--L" d="M0 0 H29 L132 188 L160 137 H188 L132 239 Z" />
      <path className="lcd__ltr lcd__ltr--C" d="M57 0 H113 L127 25 H99 L134 89 H162 L176 114 H120 Z" />
      <path className="lcd__ltr lcd__ltr--D" d="M141 0 H264 L201 114 L168 53 H195 L201 64 L222 25 H155 Z" />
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
