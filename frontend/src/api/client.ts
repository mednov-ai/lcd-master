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

/** CSRF token from /auth/csrf; the cookie is the fallback for pages that never asked for it. */
let csrfToken: string | undefined;

const csrf: Middleware = {
  onRequest({ request }) {
    if (SAFE_METHODS.has(request.method)) return request;
    const cookieToken = cookie('XSRF-TOKEN');
    const token = csrfToken ?? (cookieToken ? decodeURIComponent(cookieToken) : undefined);
    if (token) request.headers.set('X-XSRF-TOKEN', token);
    return request;
  },
};

/** An admin call answered 401: the session is over, the admin shows the sign-in again on the same address. */
const sessionWatch: Middleware = {
  onResponse({ request, response }) {
    const admin = new URL(request.url).pathname.includes('/api/v1/admin/');
    if (admin && response.status === 401) window.dispatchEvent(new Event('lcd:auth-lost'));
    return response;
  },
};

export const api = createClient<paths>({
  baseUrl: import.meta.env.BASE_URL.replace(/\/$/, ''),
  credentials: 'same-origin',
});
api.use(csrf, sessionWatch);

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

/** Asks for a fresh CSRF token: before the first change and after every sign-in step (the session id changes). */
export async function refreshCsrf(): Promise<void> {
  const answer = await unwrap(api.GET('/api/v1/auth/csrf'));
  csrfToken = answer.token;
}
