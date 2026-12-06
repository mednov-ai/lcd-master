import lookalikes from './lookalikes.json';
import synonyms from './synonyms.json';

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

const SYNONYMS: Record<string, string> = synonyms;
const LOOKALIKES: Record<string, string> = lookalikes;

/** Short Russian words are read as model codes: "a55" typed with the Russian "a". */
const LOOKALIKE_MAX_LENGTH = 3;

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

/** Best matches shown under the field. */
export const SEARCH_LIMIT = 8;

/** Words shorter than this are matched only exactly or by prefix, without typos. */
const TYPO_MIN_LENGTH = 4;

const EXACT = 3;
const PREFIX = 2;
const TYPO = 1;

/**
 * Splits text into lowercase words: letters and digits apart ("13pro" -> "13", "pro"),
 * Russian brand words replaced by their Latin names ("redmi note" typed in Russian).
 */
export function words(text: string): string[] {
  const lower = text.toLowerCase().replaceAll('\u0451', '\u0435');
  const parts = lower.match(/\p{L}+|\d+/gu) ?? [];
  return parts.map((part) => SYNONYMS[part] ?? asLatin(part));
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

function wordScore(query: string, candidates: string[]): number {
  let best = 0;
  for (const candidate of candidates) {
    if (candidate === query) return EXACT;
    if (candidate.startsWith(query)) best = Math.max(best, PREFIX);
    else if (query.length >= TYPO_MIN_LENGTH && oneEditApart(query, candidate)) best = Math.max(best, TYPO);
  }
  return best;
}

/** Score of one model, or 0 when some word of the query matches nothing in it. */
function modelScore(query: string[], candidates: string[]): number {
  let total = 0;
  for (const word of query) {
    const score = wordScore(word, candidates);
    if (score === 0) return 0;
    total += score;
  }
  return total;
}

/**
 * Models matching every word of [text]: exact words first, then prefixes, then one-letter typos;
 * a shorter name wins a tie ("iPhone 13" before "iPhone 13 Pro Max").
 */
export function searchModels(text: string, models: SearchModel[], brands: SearchBrand[]): SearchModel[] {
  const query = words(text);
  if (query.length === 0) return [];
  const brandNames = new Map(brands.map((brand) => [brand.id, brand.name]));
  const found: { model: SearchModel; score: number }[] = [];
  for (const model of models) {
    const source = [brandNames.get(model.brandId) ?? '', model.name, ...model.aliases].join(' ');
    const score = modelScore(query, words(source));
    if (score > 0) found.push({ model, score });
  }
  found.sort((a, b) => b.score - a.score || a.model.name.length - b.model.name.length);
  return found.slice(0, SEARCH_LIMIT).map((entry) => entry.model);
}
