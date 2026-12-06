import { defineConfig, devices } from '@playwright/test';
import { BASE_PATH } from './base-path';

/**
 * Acceptance on the test stand (task 8.1 of add-site-v1): the deployed build in Chromium and WebKit, 375 and 1440 px.
 * - tests/stand: read-only checks against the real API of the stand (nothing is written there);
 * - the public tests with stubbed API answers run on the deployed bundle as well.
 * Run: LCD_STAND_ORIGIN=https://play-and-say.ru npx playwright test -c playwright.stand.config.ts
 */
const ORIGIN = process.env.LCD_STAND_ORIGIN ?? 'https://play-and-say.ru';

const phone = { viewport: { width: 375, height: 812 }, hasTouch: true };
const wide = { viewport: { width: 1440, height: 900 } };

export default defineConfig({
  testDir: 'tests',
  testMatch: ['stand/**/*.spec.ts', 'home*.spec.ts', 'track.spec.ts', 'parts.spec.ts'],
  fullyParallel: true,
  workers: 4,
  retries: 1,
  reporter: 'list',
  timeout: 45_000,
  use: { baseURL: `${ORIGIN}${BASE_PATH}` },
  projects: [
    { name: 'chromium-375', use: { ...devices['Desktop Chrome'], channel: 'chrome', ...phone } },
    { name: 'chromium-1440', use: { ...devices['Desktop Chrome'], channel: 'chrome', ...wide } },
    { name: 'webkit-375', use: { ...devices['Desktop Safari'], ...phone } },
    { name: 'webkit-1440', use: { ...devices['Desktop Safari'], ...wide } },
  ],
});
