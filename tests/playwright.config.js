// @ts-check
import { defineConfig, devices } from '@playwright/test';

/**
 * E2E sobre el build de produccion local (`vite preview`).
 * - El frontend se construye antes con las VITE_* correspondientes.
 * - El backend NO se levanta localmente: el bundle apunta al backend desplegado
 *   (fallback de VITE_API_URL en frontend/src/lib/api.ts), que sirve datos
 *   publicos del catalogo.
 * - Para apuntar a otro entorno (p. ej. un preview de Vercel) usar E2E_BASE_URL.
 */
const BASE_URL = process.env.E2E_BASE_URL ?? 'http://localhost:4173';

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  /* Fail the build on CI if you accidentally left test.only in the source code. */
  forbidOnly: !!process.env.CI,
  /* Retry on CI only */
  retries: process.env.CI ? 2 : 0,
  /* Opt out of parallel tests on CI. */
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI ? 'github' : [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: BASE_URL,
    /* Collect trace when retrying the failed test. See https://playwright.dev/docs/trace-viewer */
    trace: 'on-first-retry',
  },

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },

    // Firefox/WebKit se corren bajo demanda local o con workflow aparte;
    // el pipeline de PR usa solo chromium para mantenerlo rapido.
    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'] },
    },
    {
      name: 'webkit',
      use: { ...devices['Desktop Safari'] },
    },
  ],

  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: 'pnpm -C ../frontend run preview --port 4173 --strictPort',
        url: BASE_URL,
        reuseExistingServer: !process.env.CI,
        timeout: 60_000,
      },
});
