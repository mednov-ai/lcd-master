import { useId, useLayoutEffect, useRef, useState, type InputHTMLAttributes } from 'react';
import { t } from '../i18n';
import { describedBy, FieldShell } from './Field';
import './controls.css';

interface Props extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: string;
  error?: string;
  hint?: string;
}

interface Caret {
  start: number | null;
  end: number | null;
  direction: 'forward' | 'backward' | 'none' | null;
  focused: boolean;
}

/** An eye: open shows the password, crossed hides it. */
function EyeIcon({ crossed }: { crossed: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
      {crossed && <path d="M4 20 20 4" />}
    </svg>
  );
}

/**
 * Password field with a button that shows the typed password and hides it again (specs/admin-auth).
 * The caret and selection survive the switch: Safari moves the caret to the start when the type changes.
 */
export function PasswordField({ label, error, hint, id, className, ...rest }: Props) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const input = useRef<HTMLInputElement>(null);
  const caret = useRef<Caret | null>(null);
  const [visible, setVisible] = useState(false);

  useLayoutEffect(() => {
    const field = input.current;
    const saved = caret.current;
    caret.current = null;
    if (!field || !saved) return;
    if (saved.focused) field.focus({ preventScroll: true });
    field.setSelectionRange(saved.start, saved.end, saved.direction ?? undefined);
  }, [visible]);

  useLayoutEffect(() => {
    const form = input.current?.form;
    if (!form) return;
    const hide = () => setVisible(false);
    form.addEventListener('submit', hide);
    form.addEventListener('reset', hide);
    return () => {
      form.removeEventListener('submit', hide);
      form.removeEventListener('reset', hide);
    };
  }, []);

  function toggle() {
    const field = input.current;
    if (field) {
      caret.current = {
        start: field.selectionStart,
        end: field.selectionEnd,
        direction: field.selectionDirection,
        focused: document.activeElement === field,
      };
    }
    setVisible(!visible);
  }

  const action = visible ? t('ui.password.hide') : t('ui.password.show');
  return (
    <FieldShell id={inputId} label={label} error={error} hint={hint}>
      <div className="field__pass">
        <input
          ref={input}
          id={inputId}
          type={visible ? 'text' : 'password'}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          className={className ? `field__input cut ${className}` : 'field__input cut'}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(inputId, error, hint)}
          {...rest}
        />
        <button
          type="button"
          className="field__eye"
          aria-label={action}
          title={action}
          aria-pressed={visible}
          aria-controls={inputId}
          // The press must not take focus from the field: the caret stays where the employee left it.
          onMouseDown={(e) => e.preventDefault()}
          onClick={toggle}
        >
          <EyeIcon crossed={visible} />
        </button>
      </div>
    </FieldShell>
  );
}
