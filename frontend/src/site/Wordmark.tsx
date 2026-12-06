import { t } from '../i18n';

interface WordPath {
  d: string;
  evenOdd: boolean;
}

/** "LCD" in graphite: outlines from sketches/logo/lcd-master.svg. */
const LCD: WordPath[] = [
  { d: 'M0 0 H17 V64 H53 V80 H0 Z', evenOdd: false },
  {
    d: 'M123 25 H106 C105 17 102 15 94 15 H85 C75 15 72 19 72 29 V51 C72 61 75 65 85 65 H94 C102 65 105 63 106 54 H123 C122 73 113 81 95 81 H84 C64 81 55 71 55 52 V28 C55 9 64 -1 84 -1 H95 C113 -1 122 7 123 25 Z',
    evenOdd: false,
  },
  {
    d: 'M134 0 H166 C188 0 200 11 200 32 V48 C200 69 188 80 166 80 H134 Z M151 16 V64 H165 C177 64 183 59 183 47 V33 C183 21 177 16 165 16 Z',
    evenOdd: true,
  },
];

/** "Master" in red. */
const MASTER: WordPath[] = [
  { d: 'M227 80 V0 H245 L267 36 L289 0 H307 V80 H290 V28 L270 60 H264 L244 28 V80 Z', evenOdd: false },
  {
    d: 'M362 21 H377 V80 H362 V74 C357 79 351 81 342 81 C326 81 317 70 317 53 V48 C317 30 326 20 342 20 C351 20 357 23 362 28 Z M333 48 V53 C333 63 337 67 346 67 C355 67 361 63 361 53 V48 C361 39 356 34 347 34 C337 34 333 39 333 48 Z',
    evenOdd: true,
  },
  {
    d: 'M437 36 H409 C405 36 403 37 403 40 C403 43 405 44 410 45 L424 47 C436 49 441 54 441 64 C441 74 434 80 421 80 H387 V66 H419 C423 66 425 65 425 62 C425 60 423 58 418 58 L404 56 C393 54 387 49 387 39 C387 28 395 21 409 21 H437 Z',
    evenOdd: false,
  },
  {
    d: 'M452 12 L460 4 H468 V21 H485 V35 H468 V58 C468 64 470 66 476 66 H486 V80 H472 C458 80 452 73 452 59 Z',
    evenOdd: false,
  },
  {
    d: 'M549 55 H507 C508 63 512 67 521 67 H544 V80 H520 C501 80 491 70 491 52 V48 C491 30 502 20 520 20 C538 20 549 30 549 48 Z M507 44 H533 C532 37 528 33 520 33 C512 33 508 37 507 44 Z',
    evenOdd: true,
  },
  {
    d: 'M559 21 H574 V29 C579 23 586 20 595 20 H604 V36 H594 C582 36 575 42 575 54 V80 H559 Z',
    evenOdd: false,
  },
];

function Part({ parts, className }: { parts: WordPath[]; className: string }) {
  return (
    <g className={className}>
      {parts.map((part) => (
        <path key={part.d.slice(0, 24)} d={part.d} fillRule={part.evenOdd ? 'evenodd' : undefined} />
      ))}
    </g>
  );
}

/** The "LCD Master" wordmark next to the emblem; [decorative] hides it from screen readers when the link has a label. */
export function Wordmark({ height = 21, decorative = true }: { height?: number; decorative?: boolean }) {
  return (
    <svg
      className="wordmark"
      style={{ height, width: 'auto' }}
      viewBox="0 -2 606 84"
      role={decorative ? undefined : 'img'}
      aria-hidden={decorative ? true : undefined}
      aria-label={decorative ? undefined : t('brand.name')}
    >
      <Part parts={LCD} className="wordmark__lcd" />
      <Part parts={MASTER} className="wordmark__master" />
    </svg>
  );
}
