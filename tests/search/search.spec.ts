import { test, expect } from '@playwright/test';
import { createAuthenticatedSession, USER1 } from '../support/auth';
import { getJson, sendJson } from '../support/api';

let auth: { accessToken: string; userId: string };

test.describe.configure({ mode: 'serial' });

test.describe('Debug Coverage: Search', () => {
  test.beforeAll(async ({ browser }) => {
    auth = await createAuthenticatedSession(browser, USER1);
  });

  test('covers POST /search', async ({ request }) => {
    const result = await sendJson<{
      success: boolean;
      answer?: string;
      sources: Array<Record<string, unknown>>;
      metadata?: Record<string, unknown>;
      error?: string;
    }>(request, 'POST', '/search', {
      question: 'React hooks',
      maxChunks: 3,
      similarityThreshold: 0.4,
    }, auth);

    expect(result.ok, result.rawText).toBe(true);
    expect(result.data.success, result.rawText).toBe(true);
    expect(Array.isArray(result.data.sources)).toBe(true);
  });

  test('covers GET /search/debug', async ({ request }) => {
    const result = await getJson<{
      success: boolean;
      query: string;
      chunks: Array<{ pageTitle: string; similarity: number; content: string }>;
    }>(request, `/search/debug?q=${encodeURIComponent('inteligencia artificial')}&limit=5`, auth);

    expect(result.ok, result.rawText).toBe(true);
    expect(result.data.success, result.rawText).toBe(true);
    expect(result.data.query).toBe('inteligencia artificial');
    expect(Array.isArray(result.data.chunks)).toBe(true);
  });
});
