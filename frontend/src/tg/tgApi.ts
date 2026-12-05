import createClient, { type Middleware } from 'openapi-fetch';
import type { paths } from '../api/schema';
import { getInitData } from './telegram';

/** Header the server checks instead of a session (TelegramAuthFilter). */
export const INIT_DATA_HEADER = 'X-Telegram-Init-Data';

const launchData: Middleware = {
  onRequest({ request }) {
    const data = getInitData();
    if (data) request.headers.set(INIT_DATA_HEADER, data);
    return request;
  },
};

/** API client of the mini app: no cookies, the signed launch data proves the user. */
export const tgApi = createClient<paths>({
  baseUrl: import.meta.env.BASE_URL.replace(/\/$/, ''),
  credentials: 'omit',
});
tgApi.use(launchData);
