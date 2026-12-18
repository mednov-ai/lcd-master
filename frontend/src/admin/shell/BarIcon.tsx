export type IconName = 'orders' | 'requests' | 'accept' | 'mine' | 'prices' | 'more';

/** Straight lines and bevels on a 24 px grid, like the emblem; stroke follows the text colour. */
const PATHS: Record<IconName, string[]> = {
  orders: ['M6 3h12v18l-3-2-3 2-3-2-3 2z', 'M9 8h6', 'M9 12h6', 'M9 16h3'],
  requests: ['M4 4h16v12h-9l-5 4v-4H4z', 'M8 8h8', 'M8 12h5'],
  accept: ['M12 5v14', 'M5 12h14'],
  mine: ['M15 3a5 5 0 0 0-4.6 7L4 16.4 7.6 20l6.4-6.4A5 5 0 0 0 21 9l-3 3-3-3 3-3a5 5 0 0 0-3-3z'],
  prices: ['M3 3h8l10 10-8 8L3 11z', 'M7.5 7.5h.01'],
  more: ['M5 12h.01', 'M12 12h.01', 'M19 12h.01'],
};

/** Icons of the bottom bar (specs/admin-mobile): decorative, the label next to them names the item. */
export function BarIcon({ name }: { name: IconName }) {
  const dots = name === 'more' || name === 'prices';
  return (
    <svg
      className="adm-icon"
      viewBox="0 0 24 24"
      width="24"
      height="24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinejoin="miter"
      strokeLinecap={dots ? 'round' : 'square'}
      aria-hidden="true"
      focusable="false"
    >
      {PATHS[name].map((d) => (
        <path key={d} d={d} strokeWidth={d.endsWith('h.01') ? 3.5 : 2} />
      ))}
    </svg>
  );
}
