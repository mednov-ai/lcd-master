import { useId, useMemo, useState } from 'react';
import { api, unwrap } from '../../api/client';
import { useQuery, useSubmit } from '../../api/hooks';
import { t } from '../../i18n';
import { searchModels } from '../../search/search';
import { Button } from '../../ui/Button';
import { Field } from '../../ui/Field';
import { LcdLoader } from '../../ui/LcdLogo';
import { useToast } from '../../ui/Toast';
import { loadCatalog } from '../orders/model';
import { LIMITS, loadFavorites, type FavoriteView } from './catalogApi';
import { PricesFrame, useCanEdit } from './common';

/** Up to [LIMITS.favoritesMax] models, no repeats; returns the error text when the model cannot be added. */
export function addFavorite(list: FavoriteView[], model: FavoriteView): FavoriteView[] | string {
  if (list.some((f) => f.modelId === model.modelId)) return t('admin.prices.favDuplicate');
  if (list.length >= LIMITS.favoritesMax) return t('admin.prices.favLimit');
  return [...list, model];
}

function moved(list: FavoriteView[], from: number, to: number): FavoriteView[] {
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

/** Search over the public catalog, as on the site; a picked model joins the end of the list. */
function AddModel({ onPick }: { onPick: (model: FavoriteView) => void }) {
  const catalog = useQuery(loadCatalog);
  const listId = useId();
  const [text, setText] = useState('');
  const brandName = useMemo(
    () => new Map((catalog.data?.brands ?? []).map((b) => [b.id, b.name])),
    [catalog.data],
  );
  const found = useMemo(
    () => (catalog.data ? searchModels(text, catalog.data.models, catalog.data.brands) : []),
    [catalog.data, text],
  );
  return (
    <div className="adm-picker">
      <Field
        label={t('admin.prices.favSearch')}
        hint={t('admin.prices.favSearchHint')}
        value={text}
        autoComplete="off"
        role="combobox"
        aria-expanded={found.length > 0}
        aria-controls={listId}
        onChange={(e) => setText(e.target.value)}
      />
      {found.length > 0 && (
        <ul className="adm-suggest" id={listId} role="listbox">
          {found.map((m) => (
            <li key={m.id} role="option" aria-selected={false}>
              <button
                type="button"
                onClick={() => {
                  const brand = brandName.get(m.brandId) ?? '';
                  onPick({ modelId: m.id, slug: m.slug, name: m.name, brandName: brand });
                  setText('');
                }}
              >
                {m.name} <span className="muted">{brandName.get(m.brandId)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

interface EditorProps {
  initial: FavoriteView[];
  onSaved: () => void;
}

function FavoritesEditor({ initial, onSaved }: EditorProps) {
  const canEdit = useCanEdit();
  const { showError, showMessage } = useToast();
  const submit = useSubmit();
  const [list, setList] = useState(initial);
  const changed = list.map((f) => f.modelId).join() !== initial.map((f) => f.modelId).join();

  function add(model: FavoriteView) {
    const next = addFavorite(list, model);
    if (typeof next === 'string') showError(next);
    else setList(next);
  }

  async function save() {
    const body = { modelIds: list.map((f) => f.modelId) };
    const saved = await submit.run(() => unwrap(api.PUT('/api/v1/admin/favorites', { body })));
    if (!saved) return;
    showMessage(t('admin.prices.saved'));
    onSaved();
  }

  return (
    <div className="adm-form">
      {list.length === 0 && <p className="muted">{t('admin.prices.favEmpty')}</p>}
      <ol className="adm-list adm-favs">
        {list.map((f, i) => (
          <li key={f.modelId} className="adm-list__row">
            <span className="adm-list__main">
              {f.name} <span className="muted">{f.brandName}</span>
            </span>
            {canEdit && (
              <span className="adm-list__side adm-actions">
                <Button
                  variant="ghost"
                  aria-label={`${t('admin.prices.favUp')}: ${f.name}`}
                  disabled={i === 0}
                  onClick={() => setList(moved(list, i, i - 1))}
                >
                  ↑
                </Button>
                <Button
                  variant="ghost"
                  aria-label={`${t('admin.prices.favDown')}: ${f.name}`}
                  disabled={i === list.length - 1}
                  onClick={() => setList(moved(list, i, i + 1))}
                >
                  ↓
                </Button>
                <Button
                  variant="ghost"
                  aria-label={`${t('admin.prices.favRemove')}: ${f.name}`}
                  onClick={() => setList(list.filter((x) => x !== f))}
                >
                  ×
                </Button>
              </span>
            )}
          </li>
        ))}
      </ol>
      {canEdit && (
        <>
          <AddModel onPick={add} />
          <div className="adm-savebar">
            <Button busy={submit.busy} disabled={!changed} onClick={() => void save()}>
              {t('admin.prices.favSave')}
            </Button>
            {changed && <span className="muted">{t('admin.prices.unsaved')}</span>}
          </div>
        </>
      )}
    </div>
  );
}

/** "Most repaired" models of the home page, in the order set here (not computed). */
export function FavoritesPage() {
  const favorites = useQuery(loadFavorites);
  const data = favorites.data;
  return (
    <PricesFrame>
      <p className="muted">{t('admin.prices.favHint')}</p>
      {favorites.showLoader && <LcdLoader />}
      {data && (
        <FavoritesEditor key={data.map((f) => f.modelId).join()} initial={data} onSaved={favorites.reload} />
      )}
    </PricesFrame>
  );
}
