/**
 * Main buttons that shimmer by themselves (class `btn--shimmer`). Only one shimmers at a time:
 * the first one on screen in page order; the others, and any button scrolled away, rest
 * (attribute `data-rest`, which CSS turns into no shimmer). An attribute, not a class,
 * so React re-rendering the class name does not wake a resting button.
 */
const REST = 'data-rest';

const buttons = new Set<HTMLElement>();
const visible = new Set<HTMLElement>();
let observer: IntersectionObserver | null = null;

function inPageOrder(a: HTMLElement, b: HTMLElement): number {
  return a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
}

function update() {
  let running = false;
  for (const button of [...buttons].sort(inPageOrder)) {
    const runs = !running && visible.has(button);
    if (runs) {
      running = true;
      button.removeAttribute(REST);
    } else {
      button.setAttribute(REST, '');
    }
  }
}

function onSeen(entries: IntersectionObserverEntry[]) {
  for (const entry of entries) {
    const button = entry.target as HTMLElement;
    if (entry.isIntersecting) visible.add(button);
    else visible.delete(button);
  }
  update();
}

/** Starts watching a shimmering button; returns the function that stops it. */
export function watchShimmer(button: HTMLElement): () => void {
  buttons.add(button);
  if (typeof IntersectionObserver === 'undefined') {
    // Without the observer (old browser, tests) every button counts as on screen.
    visible.add(button);
  } else {
    observer ??= new IntersectionObserver(onSeen);
    observer.observe(button);
  }
  update();
  return () => {
    buttons.delete(button);
    visible.delete(button);
    observer?.unobserve(button);
    update();
  };
}

/** Ref callback for a shimmering button (React 19 runs the returned cleanup on unmount). */
export function shimmerRef(button: HTMLElement | null): (() => void) | undefined {
  if (!button) return undefined;
  return watchShimmer(button);
}
