import { useMemo, useState } from 'react';
import { useQuery } from '../../api/hooks';
import { t } from '../../i18n';
import { Field } from '../../ui/Field';
import { LcdLoader } from '../../ui/LcdLogo';
import { PricesFrame } from './common';
import { SearchWordRow } from './SearchWordRow';
import { filterWords, loadSearchWords } from './searchWords';

/** Russian spellings of the Latin words of the catalog: what the site search understands (specs/catalog-admin). */
export function SearchWordsPage() {
  const words = useQuery(loadSearchWords);
  const [query, setQuery] = useState('');
  const shown = useMemo(() => filterWords(words.data ?? [], query), [words.data, query]);
  return (
    <PricesFrame>
      <h2 className="disp adm-h2">{t('admin.prices.search.title')}</h2>
      <p className="muted adm-small">{t('admin.prices.search.hint')}</p>
      <div className="adm-row">
        <Field
          type="search"
          label={t('admin.prices.search.filter')}
          hint={t('admin.prices.search.filterHint')}
          value={query}
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      {words.showLoader && <LcdLoader />}
      {words.data && shown.length === 0 && <p className="muted">{t('admin.prices.search.empty')}</p>}
      <ul className="adm-list">
        {shown.map((item) => (
          <SearchWordRow key={`${item.id}-${item.version}`} item={item} onChanged={words.reload} />
        ))}
      </ul>
    </PricesFrame>
  );
}
