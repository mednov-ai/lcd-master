import { defineConfig, devices } from '@playwright/test';
import { BASE_PATH } from './base-path';

const PORT = 4173;

// E2E runs against the production build served by `vite preview` under BASE_PATH.
export default defineConfig({
  testDir: 'tests',
  // Admin tests need a real backend (playwright.admin.config.ts), stand tests the stand (playwright.stand.config.ts).
  testIgnore: ['admin/**', 'stand/**'],
  fullyParallel: true,
  reporter: 'list',
  use: { baseURL: `http://127.0.0.1:${PORT}${BASE_PATH}` },
  webServer: {
    command: `npm run build && npx vite preview --port ${PORT} --strictPort --host 127.0.0.1`,
    url: `http://127.0.0.1:${PORT}${BASE_PATH}`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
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
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], channel: 'chrome', viewport: { width: 1440, height: 900 } },
    },
  ],
});
