import data from './names.json';

/** Names shown under the field at once. */
export const NAME_LIMIT = 6;

/** One letter matches too many names. */
const MIN_LETTERS = 2;

interface Entry {
  name: string;
  key: string;
}

/** Lowercase, the two Russian e letters alike. */
function keyOf(text: string): string {
  return text.toLowerCase().replaceAll('\u0451', '\u0435');
}

/** Common names first; inside each part names go in the order of the file, alphabetically. */
const ENTRIES: Entry[] = [...data.common, ...data.other].map((name) => ({ name, key: keyOf(name) }));

const KNOWN = new Set(ENTRIES.map((entry) => entry.key));

/** Names that continue the last word of [text]. Nothing after a known name: a surname or a patronymic follows it. */
export function suggestNames(text: string): string[] {
  const typed = text.split(/\s+/);
  const last = typed.pop() ?? '';
  if (last.length < MIN_LETTERS) return [];
  if (typed.some((word) => KNOWN.has(keyOf(word)))) return [];
  const key = keyOf(last);
  const found: string[] = [];
  for (const entry of ENTRIES) {
    if (!entry.key.startsWith(key) || entry.name === last) continue;
    found.push(entry.name);
    if (found.length === NAME_LIMIT) break;
  }
  return found;
}

/** [text] with its last word replaced by [name]; a surname typed before it stays. */
export function replaceLastWord(text: string, name: string): string {
  return text.replace(/\S*$/, () => name);
}
