import { useEffect, useRef, useState } from 'react';

/** The admin header: the service names of a table stop right under it. */
const ADMIN_HEADER = '.adm-hd';

/**
 * Whether the grid has more columns to the right than its block shows: then a shadow marks the right edge
 * (on a Mac the sideways scroll bar is hidden until the pointer touches it).
 */
export function useMoreRight() {
  const ref = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  useEffect(() => {
    const box = ref.current;
    if (!box) return;
    const check = () => setMore(box.scrollLeft + box.clientWidth < box.scrollWidth - 1);
    check();
    box.addEventListener('scroll', check, { passive: true });
    if (typeof ResizeObserver === 'undefined') return () => box.removeEventListener('scroll', check);
    // The table changes its width when the filter leaves fewer columns.
    const observer = new ResizeObserver(check);
    observer.observe(box);
    if (box.firstElementChild) observer.observe(box.firstElementChild);
    return () => {
      box.removeEventListener('scroll', check);
      observer.disconnect();
    };
  }, []);
  return { ref, more };
}

/** How far the service names have to move down so they stay under the admin header, within the table. */
function headShift(table: HTMLTableElement): number {
  const head = table.tHead;
  if (!head) return 0;
  const menu = document.querySelector(ADMIN_HEADER);
  const top = menu ? menu.getBoundingClientRect().bottom : 0;
  const box = table.getBoundingClientRect();
  // The names never go below the last row: past the table they leave with it.
  const lastRow = table.rows[table.rows.length - 1];
  const room = box.height - head.offsetHeight - (lastRow ? lastRow.offsetHeight : 0);
  const wanted = top - box.top;
  if (wanted <= 0 || room <= 0) return 0;
  return Math.min(wanted, room);
}

/**
 * Keeps the service names of the table in view while the page scrolls past it (specs/catalog-admin).
 * The table scrolls sideways in its own block, so CSS sticky can only hold the names to that block;
 * instead the names are moved down by --head-shift, once per frame.
 */
export function useStickyHead() {
  const ref = useRef<HTMLTableElement>(null);
  useEffect(() => {
    const table = ref.current;
    if (!table) return;
    let frame = 0;
    const place = () => {
      frame = 0;
      table.style.setProperty('--head-shift', `${headShift(table)}px`);
    };
    const schedule = () => {
      if (frame === 0) frame = requestAnimationFrame(place);
    };
    place();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    // Filters change the height of the table without any scroll.
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(schedule);
    observer?.observe(table);
    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      observer?.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);
  return ref;
}
