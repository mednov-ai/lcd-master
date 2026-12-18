import { defineConfig, devices } from '@playwright/test';
import { BASE_PATH } from './base-path';

const PORT = 5174;

/**
 * Admin E2E against a real backend (orders, roles and passkeys cannot be stubbed honestly).
 * Before the run:
 * - start the backend with LCD_ORIGIN=http://localhost:5174 and LCD_RP_ID=localhost (port in LCD_API_PROXY,
 *   default http://127.0.0.1:8091);
 * - create an administrator with the bootstrap command and pass LCD_E2E_ADMIN and LCD_E2E_PASSWORD_FILE.
 * WebAuthn needs the "localhost" host name, not 127.0.0.1.
 */
export default defineConfig({
  testDir: 'tests/admin',
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  timeout: 60_000,
  use: { baseURL: `http://localhost:${PORT}${BASE_PATH}` },
  webServer: {
    command: `npx vite --port ${PORT} --strictPort --host localhost`,
    url: `http://localhost:${PORT}${BASE_PATH}`,
    reuseExistingServer: !process.env.CI,
    env: { LCD_API_PROXY: process.env.LCD_API_PROXY ?? 'http://127.0.0.1:8091' },
  },
  projects: [
    {
      name: 'mobile',
      use: {
        ...devices['Desktop Chrome'],
        channel: 'chrome',
        viewport: { width: 375, height: 812 },
        hasTouch: true,
      },
    },
    {
      // The phone view on the engine of iPhone Safari: the bar, the fixed totals, the keyboard and the theme.
      name: 'mobile-webkit',
      testMatch: /(mobile|theme)\.spec\.ts/,
      use: { ...devices['iPhone 13'] },
    },
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], channel: 'chrome', viewport: { width: 1440, height: 900 } },
    },
  ],
});
