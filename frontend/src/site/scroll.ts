/** Smooth scrolling unless the visitor asked the system to reduce motion. */
export function smooth(): ScrollBehavior {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
}
