import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI ? 'github' : 'list',
  timeout: 15000,
  expect: {
    timeout: 5000,
  },
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'on-first-retry',
    navigationTimeout: 10000,
    actionTimeout: 5000,
  },
  projects: [
    {
      name: 'chromium',
      testIgnore: /visual\.spec\.ts/,
      // Windows machines here have Edge, not Playwright's Chromium download.
      use: { ...devices['Desktop Chrome'], channel: process.platform === 'win32' ? 'msedge' : undefined },
    },
    // Screenshot references are Linux-only; elsewhere run `pnpm test:visual` (Docker).
    ...(process.platform === 'linux'
      ? [{
          name: 'visual',
          testMatch: /visual\.spec\.ts/,
          use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 900 } },
          expect: { toHaveScreenshot: { animations: 'disabled' as const, caret: 'hide' as const } },
        }]
      : []),
  ],
  webServer: {
    command: 'npx vite --host',
    url: 'http://localhost:5173',
    reuseExistingServer: true,
    timeout: 60000,
  },
});
