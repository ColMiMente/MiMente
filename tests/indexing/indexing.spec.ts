import { test, expect } from '@playwright/test';
import { createAuthenticatedSession, USER1 } from '../support/auth';
import { getJson, sendJson } from '../support/api';

let auth: { accessToken: string; userId: string };

test.describe.configure({ mode: 'serial' });

test.describe('Debug Coverage: Indexing', () => {
  test.beforeAll(async ({ browser }) => {
    auth = await createAuthenticatedSession(browser, USER1);
  });

  test('covers POST /index/trigger', async ({ request }) => {
    const result = await sendJson<{
      success: boolean;
      result?: { success: boolean };
      error?: string;
    }>(request, 'POST', '/index/trigger', { mode: 'incremental' }, auth);

    expect(result.ok, result.rawText).toBe(true);
    expect(result.data.success, result.rawText).toBe(true);
    expect(result.data.result?.success, result.rawText).toBe(true);
  });

  test('covers GET /index/status', async ({ request }) => {
    const result = await getJson<{
      success: boolean;
      stats: Record<string, unknown>;
      source: { notionTotalPages: number };
      sync: { missingInSupabase: number; staleInSupabase: number; inSync: boolean };
      pendingChanges: Record<string, number>;
      isReady: boolean;
      config: { embeddingsConfigured: boolean; embeddingsOperational: boolean };
      pendingCalculated: boolean;
    }>(request, '/index/status?includePending=true', auth);

    expect(result.ok, result.rawText).toBe(true);
    expect(result.data.success, result.rawText).toBe(true);
    expect(result.data.stats).toBeTruthy();
    expect(typeof result.data.source?.notionTotalPages).toBe('number');
    expect(typeof result.data.sync?.missingInSupabase).toBe('number');
    expect(typeof result.data.sync?.staleInSupabase).toBe('number');
    expect(typeof result.data.sync?.inSync).toBe('boolean');
    expect(result.data.pendingChanges).toBeTruthy();
    expect(result.data.config.embeddingsConfigured).toBe(true);
  });

  test('covers GET /index/pages', async ({ request }) => {
    const result = await getJson<{
      success: boolean;
      count: number;
      pages: Array<Record<string, unknown>>;
    }>(request, '/index/pages?limit=5', auth);

    expect(result.ok, result.rawText).toBe(true);
    expect(result.data.success, result.rawText).toBe(true);
    expect(Array.isArray(result.data.pages)).toBe(true);
    expect(result.data.pages.length).toBeLessThanOrEqual(5);
    expect(result.data.count).toBe(result.data.pages.length);
  });
});
