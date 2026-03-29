import { test, expect } from '@playwright/test';
import { getAuthState, login, USER1 } from '../../support/auth';

test.describe('Notion Required Gate', () => {
  test('shows blocking modal in dashboard when Notion integration is missing', async ({ page, request }) => {
    await login(page, USER1.email, USER1.password);

    const auth = await getAuthState(page);

    await request.delete('/api/integrations/notion', {
      headers: {
        Authorization: `Bearer ${auth.accessToken}`,
      },
    });

    await page.goto('/dashboard');

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText('Connect Notion to Continue')).toBeVisible();
    await expect(dialog.getByText('Open Notion integrations')).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Connect Notion' })).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Close' })).toHaveCount(0);
  });

  test('shows blocking modal in chat when Notion integration is missing', async ({ page, request }) => {
    await login(page, USER1.email, USER1.password);

    const auth = await getAuthState(page);

    await request.delete('/api/integrations/notion', {
      headers: {
        Authorization: `Bearer ${auth.accessToken}`,
      },
    });

    await page.goto('/chat');

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText('Connect Notion to Continue')).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Connect Notion' })).toBeVisible();
  });
});
