import { test, expect } from '@playwright/test';
import { createAuthenticatedSession, USER1 } from '../support/auth';
import { getJson, sendJson } from '../support/api';

let auth: { accessToken: string; userId: string };

test.describe.configure({ mode: 'serial' });

test.describe('Debug Coverage: Tags', () => {
  test.beforeAll(async ({ browser }) => {
    auth = await createAuthenticatedSession(browser, USER1);
  });

  test('covers GET /tags', async ({ request }) => {
    const result = await getJson<{
      success: boolean;
      tags: Array<{ id: string; name: string; color?: string }>;
    }>(request, '/tags', auth);

    expect(result.ok, result.rawText).toBe(true);
    expect(result.data.success, result.rawText).toBe(true);
    expect(Array.isArray(result.data.tags)).toBe(true);
  });

  test('covers POST /tags and DELETE /tags/:tagId', async ({ request }) => {
    const tagName = `debug-tag-${Date.now()}`;

    const created = await sendJson<{
      success: boolean;
      existed: boolean;
      tag: { id: string; name: string; color: string };
    }>(request, 'POST', '/tags', { name: tagName, color: '#123456' }, auth);

    expect(created.ok, created.rawText).toBe(true);
    expect(created.data.success, created.rawText).toBe(true);
    expect(created.data.tag.name).toBe(tagName);

    const duplicate = await sendJson<{
      success: boolean;
      existed: boolean;
      tag: { id: string; name: string };
    }>(request, 'POST', '/tags', { name: tagName, color: '#123456' }, auth);

    expect(duplicate.ok, duplicate.rawText).toBe(true);
    expect(duplicate.data.success, duplicate.rawText).toBe(true);
    expect(duplicate.data.tag.id).toBe(created.data.tag.id);

    const deleted = await sendJson<{
      success: boolean;
    }>(request, 'DELETE', `/tags/${created.data.tag.id}`, undefined, auth);

    expect(deleted.ok, deleted.rawText).toBe(true);
    expect(deleted.data.success, deleted.rawText).toBe(true);
  });
});
