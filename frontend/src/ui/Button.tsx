import type { ButtonHTMLAttributes } from 'react';
import { LcdLogo } from './LcdLogo';
import { useDelayed } from './useDelayed';
import './controls.css';

export type ButtonVariant = 'primary' | 'dark' | 'ghost';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  /** The action waits for the server: the button is disabled and, after a short delay, shows the logo animation. */
  busy?: boolean;
  block?: boolean;
}

export function Button({
  variant = 'primary',
  busy = false,
  block = false,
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
  if (className) classes.push(className);
  return (
    <button type={type} className={classes.join(' ')} disabled={disabled || busy} aria-busy={busy} {...rest}>
      {showLoader && <LcdLogo play="loop" onDark={variant !== 'ghost'} size={22} />}
      {children}
    </button>
  );
}
