// Automatischer Browser-Test (Rauchtest): startet das gebaute Spiel (dist/, vorher `npm run build`) und spielt die
// wichtigsten Wege in Chromium in iPhone-Größe durch. Läuft bei jedem Push in GitHub Actions (.github/workflows/ci.yml).
// Lokal: `npm run build && npm run e2e`.
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  retries: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:4173/',
    ...devices['iPhone 13'],
    browserName: 'chromium',
    serviceWorkers: 'block',
    reducedMotion: 'reduce',
    locale: 'de-DE',
    trace: 'off',
  },
  webServer: {
    command: 'npx vite preview --port 4173 --strictPort',
    url: 'http://localhost:4173/',
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
