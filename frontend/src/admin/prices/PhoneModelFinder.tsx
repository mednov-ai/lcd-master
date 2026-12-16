import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useQuery } from '../../api/hooks';
import { t } from '../../i18n';
import { searchModels } from '../../search/search';
import { Field } from '../../ui/Field';
import { loadCatalog } from '../orders/model';
import { modelPath } from './catalogApi';

/**
 * Prices on a phone (specs/admin-mobile): the brand grid does not fit, so a model is found by the site search
 * or picked among the favourites, and its own page shows the prices row by row.
 */
export function PhoneModelFinder() {
  const catalog = useQuery(loadCatalog).data;
  const [text, setText] = useState('');
  const found = useMemo(() => (catalog ? searchModels(text, catalog) : []), [catalog, text]);
  const favorites = useMemo(() => {
    if (!catalog) return [];
    // "Most repaired" holds model slugs, as the site reads them.
    return catalog.favorites
      .map((slug) => catalog.models.find((model) => model.slug === slug))
      .filter((model) => model !== undefined);
  }, [catalog]);
  const shown = text.trim() ? found : favorites;
  return (
    <div className="adm-finder">
      <Field
        label={t('admin.prices.findModel')}
        type="search"
        autoComplete="off"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      {!text.trim() && favorites.length > 0 && <h2 className="adm-h2">{t('admin.prices.tabs.favorites')}</h2>}
      <ul className="adm-more">
        {shown.map((model) => (
          <li key={model.id}>
            <Link className="adm-more__row" to={modelPath(model.id)}>
              {model.name}
            </Link>
          </li>
        ))}
      </ul>
      <p className="adm-note">{t('admin.prices.onDesktop')}</p>
    </div>
  );
}
