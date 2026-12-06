import type { ButtonHTMLAttributes } from 'react';
import { LcdLogo } from './LcdLogo';
import { shimmerRef } from './shimmer';
import { useDelayed } from './useDelayed';
import './controls.css';

export type ButtonVariant = 'primary' | 'dark' | 'ghost';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  /** The action waits for the server: the button is disabled and, after a short delay, shows the logo animation. */
  busy?: boolean;
  block?: boolean;
  /** The main button of the screen: it shimmers by itself (one such button on screen at a time). */
  shimmer?: boolean;
}

export function Button({
  variant = 'primary',
  busy = false,
  block = false,
  shimmer = false,
  className,
  disabled,
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  const showLoader = useDelayed(busy);
  const classes = ['btn', 'cut'];
  if (variant !== 'primary') classes.push(`btn--${variant}`);
  if (block) classes.push('btn--block');
  if (busy) classes.push('btn--busy');
  if (shimmer) classes.push('btn--shimmer');
  if (className) classes.push(className);
  return (
    <button
      type={type}
      ref={shimmer ? shimmerRef : undefined}
      className={classes.join(' ')}
      disabled={disabled || busy}
      aria-busy={busy}
      {...rest}
    >
      {showLoader && <LcdLogo play="loop" onDark={variant !== 'ghost'} size={22} />}
      {children}
    </button>
  );
}
