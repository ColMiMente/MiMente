import { test, expect } from '@playwright/test';
import { createAuthenticatedSession, USER1 } from '../support/auth';
import { getJson } from '../support/api';

let auth: { accessToken: string; userId: string };

test.describe.configure({ mode: 'serial' });

test.describe('Debug Coverage: Health & Status', () => {
  test.beforeAll(async ({ browser }) => {
    auth = await createAuthenticatedSession(browser, USER1);
  });

  test('covers GET /health', async ({ request }) => {
    const result = await getJson<{
      status: string;
      services: {
        worker: { status: string };
        notion: { writer: { status: string }; reader: { status: string } };
        supabase: { status: string };
        ai: { providers: unknown[]; available: number };
        embeddings: { providers: unknown[]; available: number };
      };
      timestamp: string;
    }>(request, '/health');

    expect(result.ok, result.rawText).toBe(true);
    expect(['ok', 'partial', 'degraded']).toContain(result.data.status);
    expect(result.data.services.worker.status).toBeTruthy();
    expect(result.data.services.notion.writer.status).toBeTruthy();
    expect(result.data.services.notion.reader.status).toBeTruthy();
    expect(result.data.services.supabase.status).toBeTruthy();
    expect(Array.isArray(result.data.services.ai.providers)).toBe(true);
    expect(Array.isArray(result.data.services.embeddings.providers)).toBe(true);
    expect(result.data.timestamp).toBeTruthy();
  });

  test('covers GET /check-notion', async ({ request }) => {
    const result = await getJson<{
      status: string;
      count?: number;
      pages?: Array<{ id: string; title: string; category: string; contentLength: number }>;
      message?: string;
    }>(request, '/check-notion', auth);

    expect(result.ok, result.rawText).toBe(true);
    expect(['ok', 'error']).toContain(result.data.status);

    if (result.data.status === 'ok') {
      expect(typeof result.data.count).toBe('number');
      expect(Array.isArray(result.data.pages)).toBe(true);
    } else {
      expect(result.data.message).toBeTruthy();
    }
  });

  test('covers GET /embeddings/test', async ({ request }) => {
    test.setTimeout(120000);

    const result = await getJson<{
      success: boolean;
      text: string;
      embeddingDimension: number;
      embeddingSample: number[];
      providers: unknown[];
      error?: string;
    }>(request, `/embeddings/test?text=${encodeURIComponent('debug coverage embeddings smoke test')}`, auth);

    expect(result.ok, result.rawText).toBe(true);
    expect(result.data.success, result.rawText).toBe(true);
    expect(result.data.embeddingDimension).toBeGreaterThan(0);
    expect(Array.isArray(result.data.embeddingSample)).toBe(true);
    expect(result.data.embeddingSample.length).toBeGreaterThan(0);
    expect(Array.isArray(result.data.providers)).toBe(true);
  });
});
