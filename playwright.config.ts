import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
const portrait = { width: 390, height: 844 };
const landscape = { width: 844, height: 390 };

// WebKit runs locally only when PW_WEBKIT=1 (or always in CI).
// E2E_BASE_URL=https://… runs the same checks against a deployed site (no local server).
const remote = process.env.E2E_BASE_URL;
const withWebkit = !!process.env.CI || process.env.PW_WEBKIT === '1';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 30_000,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : 3,
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: {
    baseURL: remote ?? `http://localhost:${PORT}/bitch-slap/`,
    trace: 'off',
    hasTouch: true,
  },
  projects: [
    // Headless browsers here render WebGL in software, so test at 1x density to keep frames moving.
    // (The game clamps dt to 50ms, so very slow frames would make a slap take minutes.)
    { name: 'chromium-portrait', use: { ...devices['Desktop Chrome'], viewport: portrait, hasTouch: true, isMobile: true, deviceScaleFactor: 1 } },
    { name: 'chromium-landscape', use: { ...devices['Desktop Chrome'], viewport: landscape, hasTouch: true, isMobile: true, deviceScaleFactor: 1 } },
    ...(withWebkit
      ? [
          { name: 'webkit-portrait', use: { ...devices['Desktop Safari'], viewport: portrait, hasTouch: true, isMobile: true, deviceScaleFactor: 1 } },
          { name: 'webkit-landscape', use: { ...devices['Desktop Safari'], viewport: landscape, hasTouch: true, isMobile: true, deviceScaleFactor: 1 } },
        ]
      : []),
  ],
  webServer: remote ? undefined : {
    command: `npx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/bitch-slap/`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
