import ru from './ru.json';

/** All UI texts live in ru.json; code refers to them by key only (AGENTS.md). */
type Leaves<T, P extends string = ''> = {
  [K in keyof T & string]: T[K] extends string ? `${P}${K}` : Leaves<T[K], `${P}${K}.`>;
}[keyof T & string];

export type MessageKey = Leaves<typeof ru>;

type Params = Record<string, string | number>;

function lookup(key: string): string | undefined {
  let node: unknown = ru;
  for (const part of key.split('.')) {
    if (node === null || typeof node !== 'object') return undefined;
    node = (node as Record<string, unknown>)[part];
  }
  return typeof node === 'string' ? node : undefined;
}

/** Text for [key] with `{name}` placeholders filled from [params]. A missing key returns the key itself. */
export function t(key: MessageKey, params?: Params): string {
  const text = lookup(key) ?? key;
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (match, name: string) => (name in params ? String(params[name]) : match));
}
