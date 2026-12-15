import { useEffect, useId, useLayoutEffect, useRef, useState, type FocusEvent } from 'react';
import { t } from '../i18n';
import { describedBy, FieldShell } from './Field';
import {
  caretAfter,
  digitsBefore,
  formatNational,
  insertDigits,
  NATIONAL_DIGITS,
  parsePhone,
  removeDigits,
  templateRest,
  type PhoneEdit,
} from './phone';
import './controls.css';

interface Props {
  label: string;
  /** The 10 digits after +7, possibly fewer while typing. */
  value: string;
  onChange: (digits: string) => void;
  onBlur?: (event: FocusEvent<HTMLInputElement>) => void;
  error?: string;
  hint?: string;
  required?: boolean;
  autoComplete?: string;
  name?: string;
}

interface Editor {
  digits: () => string;
  /** Applies an edit, or shows the "only a number" note when there is none. */
  apply: (edit: PhoneEdit | null, warn: boolean) => void;
  undo: (forward: boolean) => void;
}

/** The selection of the field, counted in digits. */
function selected(field: HTMLInputElement): [number, number] {
  const shown = field.value;
  return [digitsBefore(field.selectionStart ?? 0, shown), digitsBefore(field.selectionEnd ?? 0, shown)];
}

function onBeforeInput(event: InputEvent, field: HTMLInputElement, editor: Editor) {
  if (!event.cancelable) return;
  const type = event.inputType;
  if (type === 'historyUndo' || type === 'historyRedo') {
    event.preventDefault();
    editor.undo(type === 'historyRedo');
    return;
  }
  const [start, end] = selected(field);
  if (type.startsWith('delete')) {
    event.preventDefault();
    editor.apply(removeDigits(editor.digits(), start, end, type.includes('Backward')), false);
    return;
  }
  if (!type.startsWith('insert') || event.data === null) return;
  event.preventDefault();
  const pasted = type !== 'insertText' || event.data.length > 1;
  editor.apply(insertDigits(editor.digits(), start, end, event.data, pasted), pasted);
}

function onKeyDown(event: KeyboardEvent, editor: Editor) {
  const key = event.key.toLowerCase();
  if (!(event.metaKey || event.ctrlKey) || event.altKey) return;
  if (key !== 'z' && key !== 'y') return;
  event.preventDefault();
  editor.undo(event.shiftKey || key === 'y');
}

function onPaste(event: ClipboardEvent, field: HTMLInputElement, editor: Editor) {
  event.preventDefault();
  const [start, end] = selected(field);
  const text = event.clipboardData?.getData('text/plain') ?? '';
  editor.apply(insertDigits(editor.digits(), start, end, text, true), true);
}

function onCut(event: ClipboardEvent, field: HTMLInputElement, editor: Editor) {
  const [start, end] = selected(field);
  if (start === end) return;
  event.preventDefault();
  event.clipboardData?.setData(
    'text/plain',
    field.value.slice(field.selectionStart ?? 0, field.selectionEnd ?? 0),
  );
  editor.apply(removeDigits(editor.digits(), start, end, true), false);
}

/** Wires the native editing events of [field] to [editor]: React has no cancelable beforeinput. */
function listen(field: HTMLInputElement, editor: Editor): () => void {
  const before = (e: Event) => onBeforeInput(e as InputEvent, field, editor);
  const key = (e: KeyboardEvent) => onKeyDown(e, editor);
  const paste = (e: ClipboardEvent) => onPaste(e, field, editor);
  const cut = (e: ClipboardEvent) => onCut(e, field, editor);
  field.addEventListener('beforeinput', before);
  field.addEventListener('keydown', key);
  field.addEventListener('paste', paste);
  field.addEventListener('cut', cut);
  return () => {
    field.removeEventListener('beforeinput', before);
    field.removeEventListener('keydown', key);
    field.removeEventListener('paste', paste);
    field.removeEventListener('cut', cut);
  };
}

/** Undo steps of the field: a controlled input loses the browser's own undo. */
function useHistory(value: string) {
  const steps = useRef<PhoneEdit[]>([{ digits: value, caret: value.length }]);
  const at = useRef(0);
  return {
    push(edit: PhoneEdit) {
      steps.current.splice(at.current + 1);
      steps.current.push(edit);
      at.current = steps.current.length - 1;
    },
    move(forward: boolean): PhoneEdit | undefined {
      const next = at.current + (forward ? 1 : -1);
      if (next < 0 || next >= steps.current.length) return undefined;
      at.current = next;
      return steps.current[next];
    },
  };
}

/** Typing, pasting, deleting and undo of the field go through the digits; [onChange] gets the new digits. */
function usePhoneEditing(value: string, onChange: (digits: string) => void) {
  const input = useRef<HTMLInputElement>(null);
  const caret = useRef<number | null>(null);
  const [note, setNote] = useState(false);
  const history = useHistory(value);
  const latest = useRef({ value, onChange, history });
  useLayoutEffect(() => {
    latest.current = { value, onChange, history };
  });

  useEffect(() => {
    const field = input.current;
    if (!field) return;
    const show = (edit: PhoneEdit) => {
      caret.current = edit.caret;
      setNote(false);
      latest.current.onChange(edit.digits);
    };
    const editor: Editor = {
      digits: () => latest.current.value,
      apply(edit, warn) {
        if (edit === null) {
          if (warn) setNote(true);
          return;
        }
        latest.current.history.push(edit);
        show(edit);
      },
      undo(forward) {
        const step = latest.current.history.move(forward);
        if (step) show(step);
      },
    };
    return listen(field, editor);
  }, []);

  // After an edit the caret goes right after the changed digit, past the brackets and dashes.
  useLayoutEffect(() => {
    const field = input.current;
    if (!field || caret.current === null || document.activeElement !== field) return;
    const position = caretAfter(caret.current, field.value);
    caret.current = null;
    field.setSelectionRange(position, position);
  }, [value]);

  // Autofill and keyboards without beforeinput land here: the whole value is read again.
  function changed(text: string) {
    const digits = parsePhone(text.replace(/^\+7\s*/, ''));
    if (digits === null || digits.length > NATIONAL_DIGITS) {
      setNote(true);
      return;
    }
    setNote(false);
    history.push({ digits, caret: digits.length });
    onChange(digits);
  }

  return { input, note, changed };
}

/**
 * Russian phone field (specs/repair-requests): "+7" stands in front, only the 10 digits are typed and are
 * shown as (963) 656-43-12 at once, the rest of the template pale behind them. Letters and an 11th digit do
 * not get in; a pasted "+7 ..." or "8 ..." becomes the 10 digits. After Lastochka's PhoneInput.
 */
export function PhoneField({
  label,
  value,
  onChange,
  onBlur,
  error,
  hint,
  required,
  autoComplete,
  name,
}: Props) {
  const inputId = useId();
  const { input, note, changed } = usePhoneEditing(value, onChange);
  const shownError = error ?? (note ? t('ui.phone.paste') : undefined);
  return (
    <FieldShell id={inputId} label={label} error={shownError} hint={hint}>
      <div className="field__input cut phone" onClick={() => input.current?.focus()}>
        <span className="phone__prefix" aria-hidden="true">
          {t('ui.phone.prefix')}
        </span>
        <span className="phone__box">
          <input
            ref={input}
            id={inputId}
            name={name}
            className="phone__input"
            type="tel"
            inputMode="numeric"
            autoComplete={autoComplete ?? 'tel'}
            required={required}
            value={formatNational(value)}
            aria-invalid={shownError ? true : undefined}
            aria-describedby={describedBy(inputId, shownError, hint)}
            onChange={(e) => changed(e.target.value)}
            onBlur={onBlur}
          />
          <span className="phone__mask" aria-hidden="true">
            <span className="phone__typed">{formatNational(value)}</span>
            {templateRest(value)}
          </span>
        </span>
      </div>
    </FieldShell>
  );
}
