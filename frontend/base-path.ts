/**
 * Path the site is served under. The test stand uses /lcd/ (play-and-say.ru/lcd/);
 * the production site will live at the domain root: build it with LCD_BASE_PATH=/ .
 * Always starts and ends with a slash.
 */
function normalize(raw: string): string {
  const trimmed = raw.trim().replace(/^\/+|\/+$/g, '');
  if (trimmed === '') return '/';
  return `/${trimmed}/`;
}

export const BASE_PATH = normalize(process.env.LCD_BASE_PATH ?? '/lcd/');
