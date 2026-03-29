import { test, expect, type Page } from '@playwright/test';
import { clearSession, login, USER1, USER2 } from '../../support/auth';

const USER2_VIDEO_URL = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';

async function getJobCount(page: Page): Promise<number> {
  await page.goto('/jobs');
  await page.waitForLoadState('domcontentloaded');
  
  const todosButton = page.locator('button').filter({ hasText: /Todos/ }).first();
  await todosButton.waitFor({ state: 'visible', timeout: 15000 });
  
  const badge = todosButton.locator('div').filter({ hasText: /^\d+$/ }).first();
  const countText = await badge.textContent({ timeout: 10000 });
  return parseInt(countText || '0', 10);
}

async function hasUser1Fixtures(page: Page): Promise<boolean> {
  await page.goto('/jobs');
  await page.waitForLoadState('domcontentloaded');

  const user1Video1 = page.getByText('8xniE5TEFvI');
  const user1Video2 = page.getByText('TlKU1SwfY48');
  const count1 = await user1Video1.count();
  const count2 = await user1Video2.count();

  return count1 > 0 || count2 > 0;
}

test.describe('SEC-010: Multi-User Data Isolation', () => {
  test.describe.configure({ mode: 'serial' });
  test.setTimeout(60000);

  test('Step 1: User 1 has existing jobs visible', async ({ page }) => {
    await login(page, USER1.email, USER1.password);

    const jobCount = await getJobCount(page);
    expect(jobCount).toBeGreaterThanOrEqual(1);

    await clearSession(page);
  });

  test('Step 2: User 2 cannot see User 1 jobs', async ({ page }) => {
    await login(page, USER2.email, USER2.password);

    const seesUser1Fixtures = await hasUser1Fixtures(page);
    expect(seesUser1Fixtures).toBe(false);

    await clearSession(page);
  });

  test('Step 3: User 2 submits own video and only sees their own job', async ({ page }) => {
    await login(page, USER2.email, USER2.password);

    await page.goto('/dashboard');
    await page.waitForLoadState('domcontentloaded');

    const submitButton = page.locator('button[type="submit"]').filter({ hasText: 'Procesar' });
    await submitButton.waitFor({ state: 'visible', timeout: 15000 });
    const submitDisabled = await submitButton.isDisabled();

    if (submitDisabled) {
      await clearSession(page);
      return;
    }

    const urlInput = page.locator('input[type="url"]');
    await urlInput.waitFor({ state: 'visible', timeout: 15000 });
    await urlInput.fill(USER2_VIDEO_URL);

    await expect(submitButton).toBeEnabled({ timeout: 10000 });
    await submitButton.click();

    const successOrError = page.getByText(/encolado correctamente|ya existe|already/i);
    await expect(successOrError).toBeVisible({ timeout: 20000 });

    const success = page.getByText('¡Video encolado correctamente!');
    const isNewJob = await success.isVisible().catch(() => false);

    await page.goto('/jobs');
    await page.waitForLoadState('domcontentloaded');

    const todosButton = page.locator('button').filter({ hasText: /^.*Todos.*$/ }).first();
    await todosButton.waitFor({ state: 'visible', timeout: 15000 });

    if (isNewJob) {
      const jobCount = await getJobCount(page);
      expect(jobCount).toBeGreaterThanOrEqual(1);
    }

    const user1Video1 = page.getByText('8xniE5TEFvI');
    await expect(user1Video1).toHaveCount(0);
    const user1Video2 = page.getByText('TlKU1SwfY48');
    await expect(user1Video2).toHaveCount(0);

    await clearSession(page);
  });
});
