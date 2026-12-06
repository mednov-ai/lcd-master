import type { ReactNode } from 'react';
import './gloss.css';

/**
 * Lacquer and reflection of the gloss logo, copied from sketches/logo/lcd-master-full-gloss.svg:
 * fill gradients, an inner edge ("depth"), specular light ("lacquer") seen through a slanted window,
 * and a soft light spot. The window and the spot slide by --travel on hover (gloss.css).
 * Every id carries [prefix] (useId), so several logos on one page never share masks.
 */

const WINDOW_STOPS: [number, number][] = [
  [0, 0.18],
  [0.24, 0.28],
  [0.35, 0.1],
  [0.55, 0.12],
  [0.602, 0.72],
  [0.672, 1],
  [0.71, 0.94],
  [0.79, 0.1],
  [0.89, 0.06],
  [1, 0.33],
];

const SOFTBOX_STOPS: [number, number][] = [
  [0, 0.48],
  [0.25, 0.4],
  [0.44, 0.11],
  [1, 0],
];

/** One glossy piece of the logo: its box, the reflection window, the light spot and how far they slide. */
export interface GlossPiece {
  name: string;
  w: number;
  h: number;
  window: [number, number, number, number];
  softbox: string;
  travel: number;
}

export const EMBLEM: GlossPiece = {
  name: 'emblem',
  w: 294,
  h: 316,
  window: [-214, 64, 279, 158],
  softbox: 'matrix(64 -6 2 17 102 122)',
  travel: 107,
};

export const LCD: GlossPiece = {
  name: 'lcd',
  w: 324,
  h: 148,
  window: [-150, -10, 250, 84],
  softbox: 'matrix(52 -5 2 13 106 48)',
  travel: 94,
};

export const MASTER: GlossPiece = {
  name: 'master',
  w: 755,
  h: 148,
  window: [-459, 15, 611, 109],
  softbox: 'matrix(139 -13 2 23 226 73)',
  travel: 232,
};

export const fillOf = (prefix: string, name: 'red-arc' | 'red-face' | 'ink') => `url(#${prefix}-${name})`;

/** Gradients and filters shared by all pieces of one logo. */
export function GlossDefs({ prefix }: { prefix: string }) {
  return (
    <>
      <linearGradient id={`${prefix}-red-arc`} x2=".28" y2="1">
        <stop stopColor="#7B2325" />
        <stop offset=".46" stopColor="#611213" />
        <stop offset="1" stopColor="#500E14" />
      </linearGradient>
      <linearGradient
        id={`${prefix}-red-face`}
        gradientUnits="userSpaceOnUse"
        x1="0"
        y1="110"
        x2="730"
        y2="-32"
      >
        <stop stopColor="#61171A" />
        <stop offset=".19" stopColor="#712323" />
        <stop offset=".33" stopColor="#7B3434" />
        <stop offset=".51" stopColor="#661E1E" />
        <stop offset=".75" stopColor="#65191C" />
        <stop offset="1" stopColor="#793639" />
      </linearGradient>
      <linearGradient id={`${prefix}-ink`} x1=".1" y1="0" x2=".65" y2="1">
        <stop stopColor="#201B20" />
        <stop offset=".52" stopColor="#171317" />
        <stop offset="1" stopColor="#100F12" />
      </linearGradient>
      <filter
        id={`${prefix}-depth`}
        x="-4%"
        y="-8%"
        width="108%"
        height="116%"
        colorInterpolationFilters="sRGB"
      >
        <feGaussianBlur in="SourceAlpha" stdDeviation="1.7" result="soft" />
        <feOffset in="soft" dx="-1.1" dy="-2.6" result="inside" />
        <feComposite in="SourceAlpha" in2="inside" operator="out" result="edge" />
        <feFlood floodColor="#260809" floodOpacity=".69" />
        <feComposite in2="edge" operator="in" />
      </filter>
      <LacquerFilter prefix={prefix} />
    </>
  );
}

/** Specular light of the lacquer with a bright catchlight along the upper edge. */
function LacquerFilter({ prefix }: { prefix: string }) {
  return (
    <filter
      id={`${prefix}-lacquer`}
      x="-4%"
      y="-8%"
      width="108%"
      height="116%"
      colorInterpolationFilters="sRGB"
    >
      <feGaussianBlur in="SourceAlpha" stdDeviation="2.1" result="rounded" />
      <feSpecularLighting
        in="rounded"
        surfaceScale="6.8"
        specularConstant="1.23"
        specularExponent="26"
        lightingColor="#FFF8F4"
        result="wide"
      >
        <feDistantLight azimuth="235" elevation="43" />
      </feSpecularLighting>
      <feGaussianBlur in="SourceAlpha" stdDeviation=".85" result="lip" />
      <feSpecularLighting
        in="lip"
        surfaceScale="2.7"
        specularConstant=".88"
        specularExponent="22"
        lightingColor="#FFFFFF"
        result="fine"
      >
        <feDistantLight azimuth="278" elevation="39" />
      </feSpecularLighting>
      <feBlend in="wide" in2="fine" mode="screen" result="gloss" />
      <feMorphology in="SourceAlpha" operator="erode" radius="2.8" result="inset" />
      <feOffset in="inset" dx="1.1" dy="1.45" result="shifted" />
      <feComposite in="inset" in2="shifted" operator="out" result="lip-edge" />
      <feFlood floodColor="#FFFAF5" floodOpacity=".95" />
      <feComposite in2="lip-edge" operator="in" result="catchlight" />
      <feBlend in="catchlight" in2="gloss" mode="screen" />
      <feComposite in2="SourceAlpha" operator="in" />
    </filter>
  );
}

function PieceDefs({ prefix, piece }: { prefix: string; piece: GlossPiece }) {
  const id = `${prefix}-${piece.name}`;
  const [x1, y1, x2, y2] = piece.window;
  const box = {
    maskUnits: 'userSpaceOnUse',
    x: 0,
    y: 0,
    width: piece.w,
    height: piece.h,
    style: { maskType: 'alpha' },
  } as const;
  return (
    <>
      <linearGradient id={`${id}-window`} gradientUnits="userSpaceOnUse" x1={x1} y1={y1} x2={x2} y2={y2}>
        {WINDOW_STOPS.map(([offset, opacity]) => (
          <stop key={offset} offset={offset} stopColor="#FFFFFF" stopOpacity={opacity} />
        ))}
      </linearGradient>
      <radialGradient
        id={`${id}-softbox`}
        gradientUnits="userSpaceOnUse"
        cx="0"
        cy="0"
        r="1"
        gradientTransform={piece.softbox}
      >
        {SOFTBOX_STOPS.map(([offset, opacity]) => (
          <stop key={offset} offset={offset} stopColor="#FFF8F4" stopOpacity={opacity} />
        ))}
      </radialGradient>
      <mask id={`${id}-face`} {...box}>
        <use href={`#${id}-art`} />
      </mask>
      <mask id={`${id}-reflections`} {...box}>
        <Sliding piece={piece} fill={`url(#${id}-window)`} />
      </mask>
    </>
  );
}

function Sliding({ piece, fill }: { piece: GlossPiece; fill: string }) {
  return (
    <rect
      className="gloss__reflection"
      x={-piece.w}
      width={piece.w * 3}
      height={piece.h}
      fill={fill}
      style={{ ['--travel' as string]: `${piece.travel}px` }}
    />
  );
}

/** A piece of the logo: its artwork, then the light spot, the inner edge and the lacquer over it. */
export function Glossy({
  prefix,
  piece,
  transform,
  children,
}: {
  prefix: string;
  piece: GlossPiece;
  transform?: string;
  children: ReactNode;
}) {
  const id = `${prefix}-${piece.name}`;
  return (
    <g transform={transform}>
      <defs>
        <PieceDefs prefix={prefix} piece={piece} />
      </defs>
      <g id={`${id}-art`}>{children}</g>
      <g aria-hidden="true" pointerEvents="none">
        <g mask={`url(#${id}-face)`}>
          <Sliding piece={piece} fill={`url(#${id}-softbox)`} />
        </g>
        <use filter={`url(#${prefix}-depth)`} href={`#${id}-art`} />
        <use filter={`url(#${prefix}-lacquer)`} mask={`url(#${id}-reflections)`} href={`#${id}-art`} />
      </g>
    </g>
  );
}
