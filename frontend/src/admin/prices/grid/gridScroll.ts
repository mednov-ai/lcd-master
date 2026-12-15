import { useEffect, useRef, useState, type RefObject } from 'react';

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

/**
 * The names block follows the sideways scroll of the rows block, and a sideways wheel over the names
 * scrolls the rows (specs/catalog-admin). Down the page the names are held by CSS sticky, without script.
 */
export function useSideSync(rows: RefObject<HTMLDivElement | null>) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const head = ref.current;
    const body = rows.current;
    if (!head || !body) return;
    const fromRows = () => {
      head.scrollLeft = body.scrollLeft;
    };
    const fromHead = () => {
      if (body.scrollLeft !== head.scrollLeft) body.scrollLeft = head.scrollLeft;
    };
    fromRows();
    body.addEventListener('scroll', fromRows, { passive: true });
    head.addEventListener('scroll', fromHead, { passive: true });
    return () => {
      body.removeEventListener('scroll', fromRows);
      head.removeEventListener('scroll', fromHead);
    };
  }, [rows]);
  return ref;
}
