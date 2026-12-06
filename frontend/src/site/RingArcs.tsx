import { Ring } from '../ui/LcdLogo';

/** Box around the three ring segments of the emblem (they surround the point 132, 82). */
const VIEW = '-12 -62 288 288';

/**
 * Segments of the emblem ring, large and still, behind the white sheets of the page (backdrop.css).
 * Decoration only: hidden from screen readers and from the pointer.
 */
export function RingArcs({ place }: { place: 'hero' | 'contact' }) {
  return (
    <svg className={`arcs arcs--${place}`} viewBox={VIEW} aria-hidden="true" focusable="false">
      <Ring />
    </svg>
  );
}
