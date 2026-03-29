import { test, expect } from '@playwright/test';
import { loginWithNotionUser } from '../../support/notion';

async function waitForResearchJobEditor(page: import('@playwright/test').Page, topic: string, timeoutMs: number) {
  await expect.poll(async () => {
    await page.goto('/jobs');
    await page.waitForLoadState('domcontentloaded');

    const card = page.locator('div.group').filter({ hasText: topic }).first();
    if (!await card.count()) {
      return false;
    }

    const editLink = card.getByRole('link', { name: /editar/i }).first();
    if (!await editLink.count()) {
      return false;
    }

    await editLink.click();
    return true;
  }, {
    timeout: timeoutMs,
    intervals: [2000, 3000, 5000],
    message: `Research job did not become editable in time for topic: ${topic}`,
  }).toBe(true);
}

test.describe('Research summary flow', () => {
  test.setTimeout(420000);

  test('creates research job from dashboard and validates references in editor', async ({ page }) => {
    const topic = `E2E research ${Date.now()} about strength training in older adults`;

    const notionAuth = await loginWithNotionUser(page, page.request);
    test.skip(!notionAuth, 'No dev E2E user with active Notion integration is available for research E2E flow');

    await page.goto('/dashboard');
    await page.waitForLoadState('domcontentloaded');

    await page.getByRole('button', { name: /resumen por investigacion/i }).click();

    const topicInput = page.getByPlaceholder(/describe el tema a investigar/i);
    await topicInput.fill(topic);

    await page.getByRole('button', { name: /investigar y resumir/i }).click();

    await page.waitForURL('**/jobs', { timeout: 30000 });
    await expect(page.getByText(topic)).toBeVisible({ timeout: 20000 });

    await waitForResearchJobEditor(page, topic, 300000);

    await expect(page).toHaveURL(/\/jobs\/.+/, { timeout: 30000 });
    await expect(page.getByText(/tema de investigacion:/i)).toBeVisible({ timeout: 20000 });
    await expect(page.getByText(new RegExp(topic, 'i'))).toBeVisible({ timeout: 20000 });

    await expect.poll(async () => {
      const text = await page.locator('body').innerText();
      return text.includes('Referencias');
    }, { timeout: 120000 }).toBe(true);
  });
});