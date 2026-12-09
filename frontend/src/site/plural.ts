import { t, type MessageKey } from '../i18n';

const rules = new Intl.PluralRules('ru-RU');

type PluralBase =
  | 'site.panel.services'
  | 'site.reviews.count'
  | 'admin.prices.grid.changed'
  | 'admin.prices.grid.filter.shown';

/** "1 usluga / 2 uslugi / 5 uslug": the form for [n] from ru.json keys one, few and many; [params] fill the rest. */
export function plural(base: PluralBase, n: number, params?: Record<string, string | number>): string {
  const category = rules.select(n);
  const form = category === 'one' || category === 'few' ? category : 'many';
  return t(`${base}.${form}` as MessageKey, { ...params, n });
}
