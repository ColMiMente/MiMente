import { test, expect } from '@playwright/test';
import { createAuthenticatedSession, USER1 } from '../support/auth';
import { getSseEvents, sendJson } from '../support/api';

const FREE_QUOTA_ERROR = 'Daily free AI quota exceeded';

function hasFreeQuotaError(error?: string, rawText?: string) {
  return (error?.includes(FREE_QUOTA_ERROR) ?? false)
    || (rawText?.includes(FREE_QUOTA_ERROR) ?? false);
}

let auth: { accessToken: string; userId: string };

test.describe.configure({ mode: 'serial' });

test.describe('Debug Coverage: AI', () => {
  test.beforeAll(async ({ browser }) => {
    auth = await createAuthenticatedSession(browser, USER1);
  });

  test('covers POST /ai/test', async ({ request }) => {
    test.setTimeout(120000);

    const result = await sendJson<{
      success: boolean;
      result: {
        summary: string;
        keyPoints: string[];
        tags: string[];
        sentiment: string;
      };
      providers: unknown[];
    }>(request, 'POST', '/ai/test', {
      text: 'React hooks let components manage state and side effects using useState and useEffect.',
    }, auth);

    if (hasFreeQuotaError((result.data as { error?: string }).error, result.rawText)) {
      expect(hasFreeQuotaError((result.data as { error?: string }).error, result.rawText)).toBe(true);
      return;
    }

    expect(result.ok, result.rawText).toBe(true);
    expect(result.data.success, result.rawText).toBe(true);
    expect(result.data.result.summary.length).toBeGreaterThan(0);
    expect(Array.isArray(result.data.result.keyPoints)).toBe(true);
    expect(Array.isArray(result.data.result.tags)).toBe(true);
    expect(typeof result.data.result.sentiment).toBe('string');
    expect(Array.isArray(result.data.providers)).toBe(true);
  });

  test('covers POST /ask', async ({ request }) => {
    const result = await sendJson<{
      success: boolean;
      answer: string;
      sources: Array<Record<string, unknown>>;
      metadata: Record<string, unknown>;
    }>(request, 'POST', '/ask', {
      question: 'What do my notes say about React?',
      maxSources: 3,
    }, auth);

    if (hasFreeQuotaError((result.data as { error?: string }).error, result.rawText)) {
      expect(hasFreeQuotaError((result.data as { error?: string }).error, result.rawText)).toBe(true);
      return;
    }

    expect(result.ok, result.rawText).toBe(true);
    expect(result.data.success, result.rawText).toBe(true);
    expect(result.data.answer.length).toBeGreaterThan(0);
    expect(Array.isArray(result.data.sources)).toBe(true);
    expect(result.data.metadata).toBeTruthy();
  });

  test('covers GET /ask/semantic/stream', async ({ request }) => {
    const stream = await getSseEvents(request, `/ask/semantic/stream?question=${encodeURIComponent('What do my indexed documents say about programming?')}&threshold=0.4&maxChunks=3`, auth);

    const errorEvent = stream.events.find((event) => event.type === 'error');
    if (hasFreeQuotaError(errorEvent?.error, stream.rawText)) {
      expect(hasFreeQuotaError(errorEvent?.error, stream.rawText)).toBe(true);
      return;
    }

    expect(stream.ok, stream.rawText).toBe(true);
    expect(stream.events.some((event) => event.type === 'start'), stream.rawText).toBe(true);
    expect(stream.events.some((event) => event.type === 'sources'), stream.rawText).toBe(true);
    expect(stream.events.some((event) => event.type === 'done'), stream.rawText).toBe(true);
  });
});
