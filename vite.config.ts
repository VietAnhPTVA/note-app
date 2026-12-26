import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { PUBLIC_PAGES } from './shared/public-pages.ts'
import { htmlPages } from './vite-html.ts'
import { offlineApp } from './vite-offline.ts'

export default defineConfig({
  plugins: [react(), htmlPages(), offlineApp()],
  build: {
    rolldownOptions: { input: ['index.html', ...PUBLIC_PAGES.map((page) => `${page}.html`)] },
  },
  server: {
    proxy: { '/api': 'http://localhost:8787' },
  },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'web',
          include: ['src/**/*.test.{ts,tsx}'],
          environment: 'jsdom',
          setupFiles: './src/test-setup.ts',
        },
      },
      {
        extends: true,
        test: { name: 'server', include: ['server/**/*.test.ts'], environment: 'node' },
      },
    ],
  },
})
