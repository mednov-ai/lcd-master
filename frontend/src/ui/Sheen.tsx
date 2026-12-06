import type { ReactNode } from 'react';
import './gloss.css';

/**
 * Colours of the flat logo, from sketches/logo/lcd-master-full-flat.svg.
 * Copy them again if that file changes.
 */
export const FLAT = {
  ring: '#611213',
  ink: '#211B1E',
  master: '#661E1E',
};

/** Length of the gradient that draws the light band; the band is about a sixth of it. */
const BAND = 600;

interface SheenProps {
  /** Unique prefix of the ids (useId), so several logos on one page never share a mask. */
  id: string;
  width: number;
  height: number;
  children: ReactNode;
}

/**
 * Flat artwork with a light band, slanted like the LCD triangle, that waits left of it and crosses
 * it once when the logo (or the link around it) is hovered or pressed (gloss.css moves
 * .gloss__reflection by --travel). The band is masked by the artwork, so it lights only the shapes.
 */
export function Sheen({ id, width, height, children }: SheenProps) {
  // At rest the band lies where x + y/2 < 0, left of every shape; it travels past the far corner.
  const travel = width + height / 2 + BAND * 0.7;
  return (
    <>
      <defs>
        <linearGradient
          id={`${id}-sheen`}
          gradientUnits="userSpaceOnUse"
          x1={-BAND}
          y1="0"
          x2="0"
          y2={BAND / 2}
        >
          <stop offset=".3" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset=".5" stopColor="#FFFFFF" stopOpacity=".42" />
          <stop offset=".56" stopColor="#FFFFFF" stopOpacity=".7" />
          <stop offset=".64" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
        <mask
          id={`${id}-face`}
          maskUnits="userSpaceOnUse"
          x="0"
          y="0"
          width={width}
          height={height}
          style={{ maskType: 'alpha' }}
        >
          <use href={`#${id}-art`} />
        </mask>
      </defs>
      <g id={`${id}-art`}>{children}</g>
      <g mask={`url(#${id}-face)`} aria-hidden="true" pointerEvents="none">
        <rect
          className="gloss__reflection"
          x={-travel}
          width={2 * travel + width}
          height={height}
          fill={`url(#${id}-sheen)`}
          style={{ ['--travel' as string]: `${travel}px` }}
        />
      </g>
    </>
  );
}
