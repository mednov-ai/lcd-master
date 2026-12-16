import { useEffect, useState } from 'react';

/** Width up to which the admin shows its phone view (specs/admin-mobile); the same number as in admin.css. */
export const NARROW_PX = 640;
const QUERY = `(max-width: ${NARROW_PX}px)`;

function matches(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia(QUERY).matches;
}

/** True on a phone-wide screen; follows rotation and window resizing. */
export function useNarrow(): boolean {
  const [narrow, setNarrow] = useState(matches);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia(QUERY);
    const change = () => setNarrow(media.matches);
    change();
    media.addEventListener('change', change);
    return () => media.removeEventListener('change', change);
  }, []);
  return narrow;
}
