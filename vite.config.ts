import { tanstackRouter } from '@tanstack/router-plugin/vite';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import type { ProxyOptions } from 'vite';
import { defineConfig } from 'vitest/config';

const monolith = process.env['MONOLITH_URL'] ?? 'http://localhost';

/**
 * Meet refuses a change sent by a page of another origin than the application's own, which is the
 * monolith's. Here it is this server's; any other goes on as it is, to be refused.
 */
const proxy: Record<string, ProxyOptions> = {
  '/api': {
    target: monolith,
    changeOrigin: true,
    configure: (server) => {
      server.on('proxyReq', (sent, { headers }) => {
        if (headers.origin === `http://${headers.host}`) {
          sent.setHeader('origin', new URL(monolith).origin);
        }
      });
    },
  },
};

export default defineConfig({
  plugins: [tanstackRouter({ target: 'react', autoCodeSplitting: true }), react(), tailwindcss()],
  server: { proxy },
  preview: { proxy },
  test: {
    environment: 'jsdom',
    environmentOptions: { jsdom: { url: 'http://localhost' } },
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['src/test/setup.ts'],
    restoreMocks: true,
  },
});
