import { api, unwrap } from '../../api/client';
import type { components } from '../../api/schema';

export type SearchWordView = components['schemas']['SearchWordView'];

export const loadSearchWords = (signal: AbortSignal) => unwrap(api.GET('/api/v1/admin/search-words', { signal }));

export function saveSearchWord(id: string, spellings: string[], version: number) {
  return unwrap(api.PUT('/api/v1/admin/search-words/{id}', { params: { path: { id } }, body: { spellings, version } }));
}

export function resetSearchWord(id: string, version: number) {
  return unwrap(api.POST('/api/v1/admin/search-words/{id}/reset', { params: { path: { id } }, body: { version } }));
}

/** Spellings are typed in one field, separated as models are in the price sheet. */
export const SPELLING_SEPARATOR = ';';

export function joinSpellings(spellings: string[]): string {
  return spellings.join(`${SPELLING_SEPARATOR} `);
}

/** "a; b;; c" -> ["a", "b", "c"]: empty parts dropped, repeats left for the server to report. */
export function parseSpellings(text: string): string[] {
  const out: string[] = [];
  for (const part of text.split(SPELLING_SEPARATOR)) {
    const spelling = part.trim();
    if (spelling) out.push(spelling);
  }
  return out;
}

function normalize(text: string): string {
  return text.trim().toLowerCase().replaceAll('\u0451', '\u0435');
}

/** Words whose Latin word or a spelling contains [query], case and the two Russian e letters ignored. */
export function filterWords(list: SearchWordView[], query: string): SearchWordView[] {
  const needle = normalize(query);
  if (!needle) return list;
  return list.filter((item) => item.word.includes(needle) || item.spellings.some((s) => normalize(s).includes(needle)));
}

/** The server reports a bad spelling at "spellings[2]": the field shows the first such error. */
export function spellingsError(fieldErrors: Record<string, string>): string | undefined {
  for (const [field, message] of Object.entries(fieldErrors)) {
    if (field.startsWith('spellings')) return message;
  }
  return undefined;
}
