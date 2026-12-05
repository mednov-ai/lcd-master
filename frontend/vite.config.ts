import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { BASE_PATH } from './base-path';

// The site path comes from LCD_BASE_PATH (see base-path.ts); code reads it as import.meta.env.BASE_URL.
export default defineConfig({
  base: BASE_PATH,
  plugins: [react()],
  server: {
    port: 5173,
    // LCD_API_PROXY points the dev server at a backend on another address.
    proxy: { [`${BASE_PATH}api`]: process.env.LCD_API_PROXY ?? 'http://127.0.0.1:8090' },
  },
  build: { target: 'es2022', sourcemap: false },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
