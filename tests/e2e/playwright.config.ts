import { defineConfig, devices } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

function loadEnvFile(fileName: string) {
  const envPath = resolve(__dirname, '..', '..', fileName);
  if (!existsSync(envPath)) return;

  const lines = readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const separatorIndex = trimmed.indexOf('=');
    if (separatorIndex === -1) continue;

    const key = trimmed.slice(0, separatorIndex).trim();
    const value = trimmed.slice(separatorIndex + 1).trim();

    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

loadEnvFile('.env.dev');

export default defineConfig({
  testDir: '..',
  testMatch: [
    'e2e/tests/**/*.spec.ts',
    'health-status/**/*.spec.ts',
    'notion/**/*.spec.ts',
    'ai/**/*.spec.ts',
    'indexing/**/*.spec.ts',
    'search/**/*.spec.ts',
    'youtube/**/*.spec.ts',
    'categories/**/*.spec.ts',
    'tags/**/*.spec.ts',
  ],
  testIgnore: [
    'api-bun/**',
    'worker-py/**',
    'README.md',
    'TEST_PLAN.md',
    'example.spec.ts',
  ],
  fullyParallel: false, // Auth tests must run serially
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 1, // Serial execution for auth tests
  reporter: [
    ['list'],
    ['html', { open: 'never' }],
  ],

  use: {
    baseURL: process.env.E2E_BASE_URL || 'http://localhost:4322',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    ignoreHTTPSErrors: true,
  },

  projects: [
    // Setup project - handles authentication setup
    {
      name: 'setup',
      testMatch: /.*\.setup\.ts/,
    },
    // Auth flow tests (serial - tests login/logout)
    {
      name: 'auth-flow',
      use: {
        ...devices['Desktop Chrome'],
      },
      testMatch: /.*auth\.spec\.ts/,
    },
    // Chromium for general E2E tests
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
      },
    },
  ],
});
