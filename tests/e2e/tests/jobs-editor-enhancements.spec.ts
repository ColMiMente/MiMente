import { test, expect } from '@playwright/test';
import { login, USER1 } from '../../support/auth';

test.describe('Jobs editor enhancements', () => {
  test.setTimeout(180000);
  const fallbackJobPath = '/jobs/b650c06d-134f-4547-bad4-cf86f3272066';

  test('shows transcript copy, suggested tags and AI rewrite actions', async ({ page }) => {
    await login(page, USER1.email, USER1.password);

    await page.goto('/jobs');
    await page.waitForLoadState('domcontentloaded');

    const editButton = page.getByRole('link', { name: /editar/i }).first();
    const editableJobs = await editButton.count();

    if (editableJobs > 0) {
      await editButton.click();
    } else {
      await page.goto(fallbackJobPath);
    }

    await expect(page).toHaveURL(/\/jobs\/.+/, { timeout: 20000 });

    await expect(page.getByTestId('copy-transcript-button')).toBeVisible();
    await expect(page.getByTestId('suggested-tags-panel')).toBeVisible();
    await expect(page.getByTestId('resummarize-button')).toBeVisible();

    const categorySelectorTrigger = page.getByTestId('category-selector-trigger');
    await expect(categorySelectorTrigger).toBeVisible();

    const suggestedTagButtons = page.locator('[data-testid="suggested-tags-panel"] button');
    const suggestedTagCount = await suggestedTagButtons.count();

    if (suggestedTagCount > 0) {
      const firstTagText = ((await suggestedTagButtons.first().innerText()) || '').trim();
      const expectedCategoryName = firstTagText.replace(/^#/, '').trim();

      await suggestedTagButtons.first().click();

      if (expectedCategoryName.length > 0) {
        await expect(categorySelectorTrigger).toContainText(expectedCategoryName, { timeout: 15000 });
      }
    }

    await categorySelectorTrigger.click();
    await expect(page.getByTestId('category-selector-dropdown')).toBeVisible();
    await page.getByRole('heading', { name: 'Detalle del Video' }).click();
    await expect(page.getByTestId('category-selector-dropdown')).toBeHidden();

    const copyButton = page.getByTestId('copy-transcript-button');
    if (await copyButton.isEnabled()) {
      await copyButton.click();
      await expect(page.getByText(/Transcripci[oó]n copiada al portapapeles|No se pudo copiar la transcripci[oó]n/)).toBeVisible({ timeout: 10000 });
    }

    const resummarizeButton = page.getByTestId('resummarize-button');
    if (await resummarizeButton.isEnabled()) {
      await page.getByTestId('resummarize-instruction-input').fill('Haz un resumen breve en 5 bullets, orientado a accion.');
      await resummarizeButton.click();
      await expect(page.getByText(/Resumen actualizado|Resumen regenerado correctamente|Error regenerando el resumen|Error de conexi[oó]n al regenerar el resumen/)).toBeVisible({ timeout: 120000 });
    }
  });
});
