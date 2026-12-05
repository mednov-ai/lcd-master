import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// The site is served under /lcd/ (test stand play-and-say.ru/lcd/).
export default defineConfig({
  base: '/lcd/',
  plugins: [react()],
  server: {
    port: 5173,
    // LCD_API_PROXY points the dev server at a backend on another address.
    proxy: { '/lcd/api': process.env.LCD_API_PROXY ?? 'http://127.0.0.1:8090' },
  },
  build: { target: 'es2022', sourcemap: false },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
