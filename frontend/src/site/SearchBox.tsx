import {
  useId,
  useMemo,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { t } from '../i18n';
import { marksOf, queryReady, searchModels, type SearchCatalog, type SearchModel } from '../search/search';
import { ANCHORS, MAIN_PHONE } from './contacts';

interface SearchBoxProps {
  catalog: SearchCatalog;
  /** Name of the chosen model: the field shows it after a pick from anywhere on the page. */
  selectedName: string | undefined;
  onPick: (model: SearchModel) => void;
  onReset: () => void;
  /** The page focuses the field after "Other model". */
  inputRef: RefObject<HTMLInputElement | null>;
}

/** Parts of [name] that match the typed words are marked red. */
function highlight(name: string, marks: string[]): ReactNode {
  const lower = name.toLowerCase();
  const marked = new Array<boolean>(name.length).fill(false);
  for (const word of marks) {
    const at = lower.indexOf(word);
    if (at < 0) continue;
    for (let i = at; i < at + word.length; i++) marked[i] = true;
  }
  const parts: ReactNode[] = [];
  let start = 0;
  for (let i = 1; i <= name.length; i++) {
    if (i < name.length && marked[i] === marked[start]) continue;
    const text = name.slice(start, i);
    parts.push(marked[start] ? <mark key={start}>{text}</mark> : text);
    start = i;
  }
  return parts;
}

interface SuggestionsProps {
  listId: string;
  found: SearchModel[];
  active: number;
  /** Latin text to mark in the names, from the typed words. */
  marks: string[];
  brandName: Map<string, string>;
  onPick: (model: SearchModel) => void;
  onHover: (index: number) => void;
  onClose: () => void;
}

/** Models found for the typed text, or "not found" with "Call" and "Book". */
function Suggestions({
  listId,
  found,
  active,
  marks,
  brandName,
  onPick,
  onHover,
  onClose,
}: SuggestionsProps) {
  return (
    // Pressing an option must not blur the field first, or the list closes before the click.
    <div className="search__list" onPointerDown={(e) => e.preventDefault()}>
      {found.length > 0 ? (
        <ul id={listId} role="listbox" aria-label={t('site.search.label')}>
          {found.map((model, i) => (
            <li
              key={model.id}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              className={i === active ? 'is-active' : undefined}
              style={{ '--n': i } as CSSProperties}
              onClick={() => onPick(model)}
              onMouseEnter={() => onHover(i)}
            >
              <span>{highlight(model.name, marks)}</span>
              <small>{brandName.get(model.brandId)}</small>
            </li>
          ))}
        </ul>
      ) : (
        <div className="search__none" id={listId} role="status">
          <p>{t('site.search.notFound')}</p>
          <div className="search__none-act">
            <a className="btn btn--dark cut" href={`tel:${MAIN_PHONE}`}>
              {t('site.search.call')}
            </a>
            <a className="btn cut" href={`#${ANCHORS.book}`} onClick={onClose}>
              {t('site.search.book')}
            </a>
          </div>
        </div>
      )}
    </div>
  );
}

/** Fixed attributes of the field: a search box with a list, no autocorrect, "Search" on the phone keyboard. */
const FIELD = {
  type: 'search',
  inputMode: 'search',
  enterKeyHint: 'search',
  autoComplete: 'off',
  autoCapitalize: 'off',
  spellCheck: false,
  role: 'combobox',
} as const;

function SearchIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <circle cx="8.5" cy="8.5" r="6.5" />
      <path d="M13.5 13.5 19 19" />
    </svg>
  );
}

/** Text of the field, whether the list is open, the highlighted option and what was found. */
function useSearchState(selectedName: string | undefined, catalog: SearchCatalog) {
  const [text, setText] = useState(selectedName ?? '');
  const [shownFor, setShownFor] = useState(selectedName);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  // A model picked outside the field (popular, brand list) replaces the text in it.
  if (shownFor !== selectedName) {
    setShownFor(selectedName);
    setText(selectedName ?? '');
    setOpen(false);
  }

  const found = useMemo(() => searchModels(text, catalog), [text, catalog]);
  const listOpen = open && queryReady(text);
  return { text, setText, setOpen, active, setActive, found, listOpen };
}

interface ListState {
  found: SearchModel[];
  active: number;
  listOpen: boolean;
}

interface ListActions {
  move: (index: number) => void;
  pick: (model: SearchModel) => void;
  close: () => void;
}

/** Arrows move through the list, Enter picks; the first Esc closes the list, the next one reaches the page. */
function listKey(e: KeyboardEvent<HTMLInputElement>, list: ListState, act: ListActions) {
  const { found, active, listOpen } = list;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    if (found.length === 0) return;
    const step = e.key === 'ArrowDown' ? 1 : -1;
    act.move((active + step + found.length) % found.length);
  } else if (e.key === 'Enter' && listOpen && found[active]) {
    e.preventDefault();
    act.pick(found[active]);
  } else if (e.key === 'Escape' && listOpen) {
    e.preventDefault();
    act.close();
  }
}

export function SearchBox({ catalog, selectedName, onPick, onReset, inputRef: input }: SearchBoxProps) {
  const listId = useId();
  const { text, setText, setOpen, active, setActive, found, listOpen } = useSearchState(
    selectedName,
    catalog,
  );
  const brandName = useMemo(() => new Map(catalog.brands.map((b) => [b.id, b.name])), [catalog]);
  const marks = useMemo(() => marksOf(text, catalog), [text, catalog]);

  function pick(model: SearchModel) {
    setOpen(false);
    onPick(model);
    input.current?.blur();
  }

  function onText(value: string) {
    setText(value);
    setActive(0);
    setOpen(true);
  }

  function clear() {
    if (selectedName) onReset();
    setText('');
    input.current?.focus();
  }

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) =>
    listKey(e, { found, active, listOpen }, { move: setActive, pick, close: () => setOpen(false) });

  return (
    <div className={text ? 'search search--filled' : 'search'}>
      <div className="search__field cut">
        <SearchIcon />
        <input
          ref={input}
          {...FIELD}
          aria-label={t('site.search.label')}
          aria-expanded={listOpen}
          aria-controls={listId}
          aria-activedescendant={listOpen && found[active] ? `${listId}-${active}` : undefined}
          placeholder={t('site.search.placeholder')}
          value={text}
          onChange={(e) => onText(e.target.value)}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={onKeyDown}
        />
        {text && (
          <button type="button" className="search__clear" aria-label={t('site.search.clear')} onClick={clear}>
            ×
          </button>
        )}
      </div>
      {listOpen && (
        <Suggestions
          listId={listId}
          found={found}
          active={active}
          marks={marks}
          brandName={brandName}
          onPick={pick}
          onHover={setActive}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  );
}
