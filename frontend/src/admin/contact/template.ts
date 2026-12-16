import { t, type MessageKey } from '../../i18n';

/** Placeholders of the message templates; the same list as Metadata.Templates.TOKENS on the server. */
export const TOKENS = ['name', 'model', 'problem', 'price', 'address', 'number', 'total'] as const;

export type Token = (typeof TOKENS)[number];

export type Values = Partial<Record<Token, string | null | undefined>>;

function escaped(token: string): string {
  return `\\{${token}\\}`;
}

/**
 * An empty placeholder goes away with what only made sense around it:
 * "(…)", a comma before or after it, the space before it. "Hello, {name}!" without a name is "Hello!".
 */
function drop(text: string, token: string): string {
  const name = escaped(token);
  const shapes = [`\\s*\\(${name}\\)`, `,\\s*${name}`, `${name},\\s*`, `\\s*${name}`, name];
  let out = text;
  for (const shape of shapes) out = out.replace(new RegExp(shape, 'g'), '');
  return out;
}

/** The template with the data of a request or an order; unknown placeholders stay as they are. */
export function fillTemplate(body: string, values: Values): string {
  let text = body;
  for (const token of TOKENS) {
    const value = values[token]?.trim();
    if (value) text = text.split(`{${token}}`).join(value);
    else text = drop(text, token);
  }
  return text
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\s+([.,!?:])/g, '$1')
    .replace(/[:,]+(?=[.!?])/g, '')
    .trim();
}

function russian(token: Token): string {
  const key: MessageKey = `admin.templates.tokens.${token}`;
  return t(key);
}

/** "{name}" as the administrator sees it: the Russian word from ru.json in braces. */
export function toRussian(body: string): string {
  let text = body;
  for (const token of TOKENS) text = text.split(`{${token}}`).join(`{${russian(token)}}`);
  return text;
}

/** Back to the server's placeholders; a placeholder with a typo stays, and the server shows the error. */
export function fromRussian(body: string): string {
  let text = body;
  for (const token of TOKENS) text = text.split(`{${russian(token)}}`).join(`{${token}}`);
  return text;
}
