import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// The site is served under /lcd/ (test stand play-and-say.ru/lcd/).
export default defineConfig({
  base: '/lcd/',
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { '/lcd/api': 'http://127.0.0.1:8090' },
  },
  build: { target: 'es2022', sourcemap: false },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
