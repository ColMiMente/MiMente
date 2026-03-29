import { test, expect } from '@playwright/test';
import { login, USER1 } from '../../../support/auth';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';

const SCREENSHOTS_DIR = '/tmp/screenshots';

test.describe('Visual Verification: UI/UX Consistency & View Transitions', () => {
  test.beforeAll(async () => {
    await mkdir(SCREENSHOTS_DIR, { recursive: true });
  });

  test.beforeEach(async ({ page }) => {
    await login(page, USER1.email, USER1.password);
  });

  test('Dashboard - has PageHeader with title and icon', async ({ page }) => {
    await page.goto('/dashboard');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('h1')).toContainText('Dashboard');
    await page.screenshot({ path: resolve(SCREENSHOTS_DIR, '01-dashboard.png') });
  });

  test('Jobs list - has PageHeader with title and icon', async ({ page }) => {
    await page.goto('/jobs');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('h1')).toContainText('Cola de Procesamiento');
    await expect(page.getByText('Gestiona tus videos procesados')).toBeVisible();
    await page.screenshot({ path: resolve(SCREENSHOTS_DIR, '02-jobs-list.png') });
  });

  test('Chat - has PageHeader', async ({ page }) => {
    await page.goto('/chat');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('h1').first()).toContainText('Chat');
    await page.screenshot({ path: resolve(SCREENSHOTS_DIR, '03-chat.png') });
  });

  test('Indexing - has PageHeader', async ({ page }) => {
    await page.goto('/indexing');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('h1')).toBeVisible();
    await page.screenshot({ path: resolve(SCREENSHOTS_DIR, '04-indexing.png') });
  });

  test('Settings - has PageHeader', async ({ page }) => {
    await page.goto('/settings');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('h1')).toContainText('Configuración');
    await page.screenshot({ path: resolve(SCREENSHOTS_DIR, '05-settings.png') });
  });

  test('Profile - has PageHeader', async ({ page }) => {
    await page.goto('/profile');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('h1')).toBeVisible();
    await page.screenshot({ path: resolve(SCREENSHOTS_DIR, '06-profile.png') });
  });

  test('Jobs detail - has PageHeader with breadcrumb back to /jobs', async ({ page }) => {
    await page.goto('/jobs');
    await page.waitForLoadState('networkidle');
    // Navigate to a fake job id — page should still render the header
    await page.goto('/jobs/nonexistent-id-for-header-check');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('h1').first()).toContainText('Detalle del Video');
    await expect(page.locator('nav[aria-label="Breadcrumb"] a[href="/jobs"]')).toBeVisible();
    await page.screenshot({ path: resolve(SCREENSHOTS_DIR, '07-jobs-detail.png') });
  });

  test('All app pages render the persistent header nav', async ({ page }) => {
    for (const path of ['/dashboard', '/jobs', '/chat', '/indexing', '/settings', '/profile']) {
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      // Header should always be visible (it's persistent)
      const header = page.locator('header').first();
      await expect(header).toBeVisible();
    }
  });
});
