import lookalikes from './lookalikes.json';

/** A model the search can find: its name, brand and the aliases set in the admin. */
export interface SearchModel {
  id: string;
  slug: string;
  name: string;
  brandId: string;
  aliases: string[];
}

export interface SearchBrand {
  id: string;
  name: string;
}

/**
 * What the search reads: the public catalog. [spellings] are Russian spellings of the Latin words of the names,
 * kept by the server and edited in the admin ("galaxy" -> its Russian spellings).
 */
export interface SearchCatalog {
  models: SearchModel[];
  brands: SearchBrand[];
  spellings?: Record<string, string[]>;
}

const LOOKALIKES: Record<string, string> = lookalikes;

/** Short Russian words are read as model codes: "a55" typed with the Russian "a". */
const LOOKALIKE_MAX_LENGTH = 3;

/** Best matches shown under the field. */
export const SEARCH_LIMIT = 8;

/** Suggestions start from the second typed character: one letter matches almost everything. */
export const MIN_QUERY_LENGTH = 2;

/** Words shorter than this are matched only exactly or by prefix, without typos. */
const TYPO_MIN_LENGTH = 4;

const EXACT = 3;
const PREFIX = 2;
const TYPO = 1;

const LATIN_WORD = /^[a-z]+$/;

/** Lowercase, the two Russian e letters alike. */
function normalize(text: string): string {
  return text.toLowerCase().replaceAll('\u0451', '\u0435');
}

/** Splits text into lowercase words: letters and digits apart ("13pro" -> "13", "pro"). */
export function words(text: string): string[] {
  return normalize(text).match(/\p{L}+|\d+/gu) ?? [];
}

/** Whether [text] is long enough for suggestions: spaces do not count. */
export function queryReady(text: string): boolean {
  return text.replace(/\s/g, '').length >= MIN_QUERY_LENGTH;
}

function asLatin(part: string): string {
  if (part.length > LOOKALIKE_MAX_LENGTH) return part;
  let result = '';
  for (const letter of part) {
    const latin = LOOKALIKES[letter];
    if (latin === undefined) return part;
    result += latin;
  }
  return result;
}

/** A typed word as it is and, for a short Russian one, as a Latin model code. */
function variants(part: string): string[] {
  const latin = asLatin(part);
  return latin === part ? [part] : [part, latin];
}

/** Damerau-Levenshtein distance not larger than one: one letter added, removed, replaced, or two neighbours swapped. */
function oneEditApart(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    edits++;
    if (edits > 1) return false;
    const swapped = a.length === b.length && a[i] === b[j + 1] && a[i + 1] === b[j];
    if (swapped) {
      i += 2;
      j += 2;
    } else if (a.length > b.length) i++;
    else if (b.length > a.length) j++;
    else {
      i++;
      j++;
    }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

function formScore(query: string, form: string): number {
  if (form === query) return EXACT;
  if (form.startsWith(query)) return PREFIX;
  if (query.length >= TYPO_MIN_LENGTH && oneEditApart(query, form)) return TYPO;
  return 0;
}

function wordScore(query: string[], forms: string[]): number {
  let best = 0;
  for (const variant of query) {
    for (const form of forms) best = Math.max(best, formScore(variant, form));
  }
  return best;
}

/** Score of one model, or 0 when some word of the query matches nothing in it. */
function modelScore(query: string[][], forms: string[]): number {
  let total = 0;
  for (const word of query) {
    const score = wordScore(word, forms);
    if (score === 0) return 0;
    total += score;
  }
  return total;
}

interface Entry {
  model: SearchModel;
  /** Words of the brand, name and aliases with the Russian spellings of the Latin ones. */
  forms: string[];
}

/** Built once per catalog object: the catalog is loaded once and then searched on every keystroke. */
const indexes = new WeakMap<SearchCatalog, Entry[]>();

function formsOf(names: string[], spellings: Record<string, string[]>): string[] {
  const forms = new Set<string>();
  for (const word of words(names.join(' '))) {
    forms.add(word);
    if (!LATIN_WORD.test(word)) continue;
    for (const spelling of spellings[word] ?? []) forms.add(normalize(spelling));
  }
  return [...forms];
}

function indexOf(catalog: SearchCatalog): Entry[] {
  const cached = indexes.get(catalog);
  if (cached) return cached;
  const brandNames = new Map(catalog.brands.map((brand) => [brand.id, brand.name]));
  const spellings = catalog.spellings ?? {};
  const entries: Entry[] = [];
  for (const model of catalog.models) {
    const names = [brandNames.get(model.brandId) ?? '', model.name, ...model.aliases];
    entries.push({ model, forms: formsOf(names, spellings) });
  }
  indexes.set(catalog, entries);
  return entries;
}

/**
 * Models matching every word of [text]: exact words first, then prefixes, then one-letter typos; Russian words
 * are compared with the Russian spellings of the catalog. A shorter name wins a tie ("iPhone 13" before
 * "iPhone 13 Pro Max"). Nothing until [MIN_QUERY_LENGTH] characters are typed.
 */
export function searchModels(text: string, catalog: SearchCatalog): SearchModel[] {
  if (!queryReady(text)) return [];
  const query = words(text).map(variants);
  if (query.length === 0) return [];
  const found: { model: SearchModel; score: number }[] = [];
  for (const entry of indexOf(catalog)) {
    const score = modelScore(query, entry.forms);
    if (score > 0) found.push({ model: entry.model, score });
  }
  found.sort((a, b) => b.score - a.score || a.model.name.length - b.model.name.length);
  return found.slice(0, SEARCH_LIMIT).map((entry) => entry.model);
}

/**
 * Latin text to mark in a found name: the typed words and the Latin words whose Russian spelling
 * starts with a typed word (the Russian "sam" marks "samsung").
 */
export function marksOf(text: string, catalog: SearchCatalog): string[] {
  const marks = new Set<string>();
  const spellings = catalog.spellings ?? {};
  for (const word of words(text)) {
    for (const variant of variants(word)) marks.add(variant);
    for (const [latin, list] of Object.entries(spellings)) {
      if (list.some((spelling) => normalize(spelling).startsWith(word))) marks.add(latin);
    }
  }
  return [...marks];
}
