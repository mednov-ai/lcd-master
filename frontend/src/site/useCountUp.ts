import { useEffect, useRef, useState } from 'react';

/** Run of the total to its new value (AGENTS.md "Motion": 0.2-0.4 s, only after the visitor's action). */
export const COUNT_UP_MS = 260;

function reducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** The shown number moves from the last shown value to [target]; at once when motion is reduced. */
export function useCountUp(target: number): number {
  const [shown, setShown] = useState(target);
  const shownRef = useRef(target);

  useEffect(() => {
    const from = shownRef.current;
    if (from === target) return;
    const instant = reducedMotion();
    const start = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const progress = instant ? 1 : Math.min(1, (now - start) / COUNT_UP_MS);
      const eased = 1 - Math.pow(1 - progress, 3);
      const value = Math.round(from + (target - from) * eased);
      shownRef.current = value;
      setShown(value);
      if (progress < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target]);

  return shown;
}
