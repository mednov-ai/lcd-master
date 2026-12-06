import { useId } from 'react';
import { t } from '../i18n';
import { EmblemArt } from '../ui/LcdLogo';
import { EMBLEM, fillOf, GlossDefs, Glossy, LCD, MASTER } from '../ui/gloss';

/** "LCD": outlines from sketches/logo/lcd-master-full-gloss.svg (layer LCD). */
const LCD_PATHS: { d: string; evenOdd?: boolean }[] = [
  { d: 'M0 0 H17 V64 H53 V80 H0 Z' },
  {
    d: 'M123 25 H106 C105 17 102 15 94 15 H85 C75 15 72 19 72 29 V51 C72 61 75 65 85 65 H94 C102 65 105 63 106 54 H123 C122 73 113 81 95 81 H84 C64 81 55 71 55 52 V28 C55 9 64 -1 84 -1 H95 C113 -1 122 7 123 25 Z',
  },
  {
    d: 'M134 0 H166 C188 0 200 11 200 32 V48 C200 69 188 80 166 80 H134 Z M151 16 V64 H165 C177 64 183 59 183 47 V33 C183 21 177 16 165 16 Z',
    evenOdd: true,
  },
];

/** "Master" in the cut letters of the gloss logo (layer Master, paths word-M ... word-r). */
const MASTER_PATHS = [
  'M0 0 H37 L55 38 V54 H37 V120 H0 Z M65 38 L86 0 H120 V120 H84 V54 H65 Z',
  'M129 69 L145 53 H242 V120 H207 V74 H178 L164 88 V100 H195 V120 H145 L129 104 Z',
  'M253 69 L269 53 H366 V74 H304 L292 86 H253 Z M253 99 H318 L330 87 H366 V104 L350 120 H253 Z',
  'M376 23 L395 4 H413 V53 H458 V74 H413 V87 L426 100 H488 V120 H392 L376 104 Z',
  'M498 69 L514 53 H609 V73 L591 93 H558 L574 74 H546 L532 88 V100 H595 V120 H514 L498 104 Z',
  'M620 69 L636 53 H715 L731 69 V90 H696 V74 H669 L656 87 V120 H636 L620 104 Z',
];

/**
 * The whole "LCD Master" logo: gloss emblem, LCD and Master in one picture (box 1364 x 280).
 * The reflection crosses all three at once when the link around it is hovered or pressed.
 * [decorative] hides it from screen readers when the link has its own label.
 */
export function Wordmark({ height = 40, decorative = true }: { height?: number; decorative?: boolean }) {
  const prefix = `wm${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <svg
      className="gloss gloss--hover wordmark"
      style={{ height, width: 'auto' }}
      viewBox="0 0 1364 280"
      role={decorative ? undefined : 'img'}
      aria-hidden={decorative ? true : undefined}
      aria-label={decorative ? undefined : t('brand.name')}
    >
      <defs>
        <GlossDefs prefix={prefix} />
      </defs>
      <Glossy prefix={prefix} piece={EMBLEM} transform="translate(7 13) scale(.8)">
        <EmblemArt prefix={prefix} />
      </Glossy>
      <Glossy prefix={prefix} piece={LCD} transform="translate(269 66)">
        <g fill={fillOf(prefix, 'ink')} transform="translate(12 14) scale(1.5)">
          {LCD_PATHS.map((part) => (
            <path key={part.d.slice(0, 16)} d={part.d} fillRule={part.evenOdd ? 'evenodd' : undefined} />
          ))}
        </g>
      </Glossy>
      <Glossy prefix={prefix} piece={MASTER} transform="translate(607 66)">
        <g fill={fillOf(prefix, 'red-face')} transform="translate(12 14)">
          {MASTER_PATHS.map((d) => (
            <path key={d.slice(0, 16)} d={d} />
          ))}
        </g>
      </Glossy>
    </svg>
  );
}
