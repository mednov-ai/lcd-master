import createClient, { type Middleware } from 'openapi-fetch';
import { t } from '../i18n';
import type { paths } from './schema';

/** Error body of every API response: a code, the ready text and the ready text of each bad field. */
export interface ApiErrorBody {
  code: string;
  message: string;
  fields: Record<string, string>;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields: Record<string, string> = {},
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function cookie(name: string): string | undefined {
  const prefix = `${name}=`;
  return document.cookie
    .split('; ')
    .find((c) => c.startsWith(prefix))
    ?.slice(prefix.length);
}

const csrf: Middleware = {
  onRequest({ request }) {
    if (SAFE_METHODS.has(request.method)) return request;
    const token = cookie('XSRF-TOKEN');
    if (token) request.headers.set('X-XSRF-TOKEN', decodeURIComponent(token));
    return request;
  },
};

export const api = createClient<paths>({
  baseUrl: import.meta.env.BASE_URL.replace(/\/$/, ''),
  credentials: 'same-origin',
});
api.use(csrf);

function isErrorBody(value: unknown): value is ApiErrorBody {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as ApiErrorBody).code === 'string' &&
    typeof (value as ApiErrorBody).message === 'string'
  );
}

/** Turns an openapi-fetch result into data or a thrown ApiError with the server text. */
export async function unwrap<T>(
  call: Promise<{ data?: T; error?: unknown; response: Response }>,
): Promise<T> {
  let result: { data?: T; error?: unknown; response: Response };
  try {
    result = await call;
  } catch {
    throw new ApiError(0, 'network', t('error.network'));
  }
  const { data, error, response } = result;
  if (response.ok) return data as T;
  if (isErrorBody(error)) {
    throw new ApiError(response.status, error.code, error.message, error.fields ?? {});
  }
  throw new ApiError(response.status, 'error.internal', t('error.generic'));
}

/** Text to show for any thrown value. */
export function errorText(e: unknown): string {
  return e instanceof ApiError ? e.message : t('error.generic');
}
