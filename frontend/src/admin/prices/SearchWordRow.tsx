import { useState, type FormEvent } from 'react';
import { useSubmit } from '../../api/hooks';
import { t } from '../../i18n';
import { Button } from '../../ui/Button';
import { Field } from '../../ui/Field';
import { useToast } from '../../ui/Toast';
import { useCanEdit } from './common';
import {
  joinSpellings,
  parseSpellings,
  resetSearchWord,
  saveSearchWord,
  spellingsError,
  type SearchWordView,
} from './searchWords';

interface Props {
  item: SearchWordView;
  onChanged: () => void;
}

/** One Latin word with its Russian spellings; an administrator edits them or brings the automatic ones back. */
export function SearchWordRow({ item, onChanged }: Props) {
  const canEdit = useCanEdit();
  const { showMessage } = useToast();
  const submit = useSubmit();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(joinSpellings(item.spellings));

  function open() {
    setText(joinSpellings(item.spellings));
    submit.clearErrors();
    setEditing(true);
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    const saved = await submit.run(() => saveSearchWord(item.id, parseSpellings(text), item.version));
    if (saved === undefined) return;
    showMessage(t('admin.prices.saved'));
    setEditing(false);
    onChanged();
  }

  async function reset() {
    const done = await submit.run(() => resetSearchWord(item.id, item.version));
    if (done === undefined) return;
    showMessage(t('admin.prices.search.wasReset'));
    setEditing(false);
    onChanged();
  }

  return (
    <li className="adm-list__row adm-word">
      <span className="adm-list__main">
        <code className="adm-word__latin">{item.word}</code>
        <span className="adm-word__spellings">{joinSpellings(item.spellings)}</span>
      </span>
      <span className="adm-list__side">
        {item.edited && <span className="adm-chip">{t('admin.prices.search.edited')}</span>}
        <span className="muted adm-small">{t('admin.prices.search.models', { n: item.models })}</span>
        {canEdit && !editing && (
          <Button variant="ghost" aria-label={`${t('admin.prices.edit')}: ${item.word}`} onClick={open}>
            {t('admin.prices.edit')}
          </Button>
        )}
      </span>
      {editing && (
        <form className="adm-list__sub adm-form" onSubmit={(e) => void save(e)}>
          <div className="adm-row">
            <Field
              className="adm-word__field"
              label={t('admin.prices.search.spellings')}
              hint={t('admin.prices.search.spellingsHint')}
              value={text}
              autoComplete="off"
              spellCheck={false}
              error={spellingsError(submit.fieldErrors)}
              onChange={(e) => setText(e.target.value)}
            />
          </div>
          {submit.stale && <p className="adm-note">{t('error.stale')}</p>}
          <div className="adm-actions">
            <Button type="submit" busy={submit.busy}>
              {t('admin.prices.save')}
            </Button>
            {item.edited && (
              <Button variant="ghost" busy={submit.busy} onClick={() => void reset()}>
                {t('admin.prices.search.reset')}
              </Button>
            )}
            <Button variant="ghost" onClick={() => setEditing(false)}>
              {t('admin.prices.cancel')}
            </Button>
          </div>
        </form>
      )}
    </li>
  );
}
