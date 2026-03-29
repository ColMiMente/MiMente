import { test, expect } from '@playwright/test';
import { createAuthenticatedSession, USER1 } from '../support/auth';
import { getJson } from '../support/api';

let auth: { accessToken: string; userId: string };

test.describe.configure({ mode: 'serial' });

test.describe('Debug Coverage: Notion', () => {
  test.beforeAll(async ({ browser }) => {
    auth = await createAuthenticatedSession(browser, USER1);
  });

  test('covers GET /notes', async ({ request }) => {
    const result = await getJson<{
      success: boolean;
      count: number;
      notes: Array<Record<string, unknown>>;
      error?: string;
    }>(request, '/notes?limit=3', auth);

    expect(result.ok, result.rawText).toBe(true);

    if (result.data.success) {
      expect(Array.isArray(result.data.notes)).toBe(true);
      expect(result.data.notes.length).toBeLessThanOrEqual(3);
      expect(result.data.count).toBe(result.data.notes.length);
      return;
    }

    expect(typeof result.data.error).toBe('string');
    expect(result.data.error?.toLowerCase()).toContain('notion no está configurado');
  });
});
