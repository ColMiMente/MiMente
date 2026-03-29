import { test } from '@playwright/test';
import { login, USER1 } from '../../../support/auth';
import { resolve } from 'node:path';
import { mkdir } from 'node:fs/promises';

const OUT_DIR = resolve('/root/mi-mente/playwright-report/screenshots');

const PAGES = [
  { path: '/dashboard', name: 'dashboard' },
  { path: '/jobs',      name: 'jobs-list' },
  { path: '/chat',      name: 'chat' },
  { path: '/indexing',  name: 'indexing' },
  { path: '/settings',  name: 'settings' },
  { path: '/profile',   name: 'profile' },
  { path: '/jobs/fake-id-for-header', name: 'jobs-detail' },
];

test.beforeAll(async () => {
  await mkdir(OUT_DIR, { recursive: true });
});

test('screenshot all pages', async ({ page }) => {
  await login(page, USER1.email, USER1.password);

  for (const { path, name } of PAGES) {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    const title = await page.locator('h1').first().textContent().catch(() => 'N/A');
    await page.screenshot({ path: resolve(OUT_DIR, `${name}.png`), fullPage: false });
    console.log(`📸 ${path} → h1: "${title?.trim()}"`);
  }
});

