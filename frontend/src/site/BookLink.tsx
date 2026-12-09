import { shimmerRef } from '../ui/shimmer';
import { ANCHORS } from './contacts';

export interface BookLinkProps {
  nudge: number;
  className?: string;
  text: string;
}

/**
 * "Book" link: the main button, it shimmers by itself and glints once after a service is ticked;
 * the key restarts the glint.
 */
export function BookLink({ nudge, className, text }: BookLinkProps) {
  const classes = ['btn', 'cut', 'btn--shimmer'];
  if (nudge > 0) classes.push('btn--glint');
  if (className) classes.push(className);
  return (
    <a key={nudge} ref={shimmerRef} className={classes.join(' ')} href={`#${ANCHORS.book}`}>
      {text}
    </a>
  );
}
