import { useId, useState, type KeyboardEvent } from 'react';
import { Field } from '../../ui/Field';
import { replaceLastWord, suggestNames } from './suggestNames';
import './names.css';

interface Props {
  label: string;
  value: string;
  onChange: (name: string) => void;
  error?: string;
}

/** No suggestion is picked: Enter sends the form with the name as typed. */
const NONE = -1;

/** Customer name with suggestions from the list of names; any other name is kept as typed (specs/repair-orders). */
export function NameField({ label, value, onChange, error }: Props) {
  const listId = useId();
  // Only typing opens the list: a name brought by the phone or a request does not.
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(NONE);
  const found = open ? suggestNames(value) : [];
  const shown = found.length > 0;

  function close() {
    setOpen(false);
    setActive(NONE);
  }

  function pick(name: string) {
    onChange(replaceLastWord(value, name));
    close();
  }

  function onKeyDown(event: KeyboardEvent) {
    if (!shown || event.nativeEvent.isComposing) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive(active + 1 < found.length ? active + 1 : 0);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive(active > 0 ? active - 1 : found.length - 1);
    } else if (event.key === 'Enter' && active !== NONE) {
      event.preventDefault();
      pick(found[active]);
    } else if (event.key === 'Escape') {
      close();
    }
  }

  return (
    <div className="name-field">
      <Field
        label={label}
        value={value}
        error={error}
        autoComplete="off"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={shown}
        aria-controls={listId}
        aria-activedescendant={active === NONE ? undefined : `${listId}-${active}`}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
          setActive(NONE);
        }}
        onKeyDown={onKeyDown}
        onBlur={close}
      />
      {shown && (
        <ul className="name-field__list" id={listId} role="listbox" aria-label={label}>
          {found.map((name, i) => (
            <li
              key={name}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              className="name-field__option"
              // The press must not take the focus: leaving the field closes the list before the click.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(name)}
            >
              {name}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
