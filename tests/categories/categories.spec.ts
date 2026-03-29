import { test, expect } from '@playwright/test';
import { createAuthenticatedSession, USER1 } from '../support/auth';
import { getJson, sendJson } from '../support/api';

let auth: { accessToken: string; userId: string };

test.describe.configure({ mode: 'serial' });

test.describe('Debug Coverage: Categories', () => {
  test.beforeAll(async ({ browser }) => {
    auth = await createAuthenticatedSession(browser, USER1);
  });

  test('covers GET /categories', async ({ request }) => {
    const result = await getJson<{
      success: boolean;
      count: number;
      categories: Array<{ id: string; name: string; parent_id: string | null }>;
    }>(request, '/categories', auth);

    expect(result.ok, result.rawText).toBe(true);
    expect(result.data.success, result.rawText).toBe(true);
    expect(Array.isArray(result.data.categories)).toBe(true);
    expect(result.data.count).toBe(result.data.categories.length);
  });

  test('covers GET /categories/tree', async ({ request }) => {
    const result = await getJson<{
      success: boolean;
      tree: Array<{ id: string; name: string; children: unknown[] }>;
    }>(request, '/categories/tree', auth);

    expect(result.ok, result.rawText).toBe(true);
    expect(result.data.success, result.rawText).toBe(true);
    expect(Array.isArray(result.data.tree)).toBe(true);
  });

  test('covers POST /categories, PUT /categories/:id and DELETE /categories/:id', async ({ request }) => {
    const baseName = `debug-category-${Date.now()}`;

    const created = await sendJson<{
      success: boolean;
      category: { id: string; name: string; parent_id: string | null };
    }>(request, 'POST', '/categories', { name: baseName }, auth);

    expect(created.ok, created.rawText).toBe(true);
    expect(created.data.success, created.rawText).toBe(true);
    expect(created.data.category.name).toBe(baseName);

    const updatedName = `${baseName}-updated`;

    const updated = await sendJson<{
      success: boolean;
      category: { id: string; name: string };
    }>(request, 'PUT', `/categories/${created.data.category.id}`, { name: updatedName }, auth);

    expect(updated.ok, updated.rawText).toBe(true);
    expect(updated.data.success, updated.rawText).toBe(true);
    expect(updated.data.category.name).toBe(updatedName);

    const deleted = await sendJson<{
      success: boolean;
      message: string;
    }>(request, 'DELETE', `/categories/${created.data.category.id}`, undefined, auth);

    expect(deleted.ok, deleted.rawText).toBe(true);
    expect(deleted.data.success, deleted.rawText).toBe(true);
  });
});
