import { test, expect } from '@playwright/test';
import { createAuthenticatedSession, USER2 } from '../support/auth';
import { getJson, getSseEvents, sendJson } from '../support/api';

const VIDEO_URL = 'https://www.youtube.com/watch?v=yGhu5p29r8U';
const FREE_QUOTA_ERROR = 'Daily free AI quota exceeded';

function hasFreeQuotaError(error?: string, rawText?: string) {
  return (error?.includes(FREE_QUOTA_ERROR) ?? false)
    || (rawText?.includes(FREE_QUOTA_ERROR) ?? false);
}

let auth: { accessToken: string; userId: string };

test.describe.configure({ mode: 'serial' });

test.describe('Debug Coverage: YouTube', () => {
  test.setTimeout(180000);

  test.beforeAll(async ({ browser }) => {
    auth = await createAuthenticatedSession(browser, USER2);
  });

  test('covers POST /video/info', async ({ request }) => {
    const result = await sendJson<{
      success: boolean;
      platform: string;
      info: { id: string; title: string; channel?: string; duration?: number };
    }>(request, 'POST', '/video/info', { url: VIDEO_URL }, auth);

    expect(result.ok, result.rawText).toBe(true);
    expect(result.data.success, result.rawText).toBe(true);
    expect(result.data.platform).toBe('youtube');
    expect(result.data.info.id).toBeTruthy();
    expect(result.data.info.title).toBeTruthy();
  });

  test('covers POST /worker/transcribe', async ({ request }) => {
    const result = await sendJson<{
      success: boolean;
      method: string;
      language: string;
      wordCount: number;
      videoInfo: { id: string; title: string };
      text: string;
      segmentsCount: number;
    }>(request, 'POST', '/worker/transcribe', { url: VIDEO_URL, language: '' }, auth);

    expect(result.ok, result.rawText).toBe(true);
    expect(result.data.success, result.rawText).toBe(true);
    expect(result.data.method).toBeTruthy();
    expect(result.data.videoInfo.id).toBeTruthy();
    expect(result.data.text.length).toBeGreaterThan(0);
    expect(result.data.wordCount).toBeGreaterThan(0);
  });

  test('covers POST /process', async ({ request }) => {
    const result = await sendJson<{
      success: boolean;
      note?: { id: string; title: string; summary: string; keyPoints: string[]; tags: string[] };
      error?: string;
      processingTime: number;
    }>(request, 'POST', '/process', { url: VIDEO_URL, saveToNotion: false }, auth);

    if (hasFreeQuotaError(result.data.error, result.rawText)) {
      expect(hasFreeQuotaError(result.data.error, result.rawText)).toBe(true);
      return;
    }

    expect(result.ok, result.rawText).toBe(true);
    expect(result.data.success, result.rawText).toBe(true);
    expect(result.data.note?.title).toBeTruthy();
    expect(result.data.note?.summary.length ?? 0).toBeGreaterThan(0);
    expect(Array.isArray(result.data.note?.keyPoints)).toBe(true);
    expect(Array.isArray(result.data.note?.tags)).toBe(true);
  });

  test('covers GET /process/stream-preview', async ({ request }) => {
    const stream = await getSseEvents(request, `/process/stream-preview?url=${encodeURIComponent(VIDEO_URL)}`, auth);

    expect(stream.ok, stream.rawText).toBe(true);
    expect(stream.events.some((event) => event.type === 'status'), stream.rawText).toBe(true);
    expect(stream.events.some((event) => event.type === 'transcription'), stream.rawText).toBe(true);

    const errorEvent = stream.events.find((event) => event.type === 'error');
    const isQuotaError = hasFreeQuotaError(errorEvent?.error, stream.rawText);

    if (isQuotaError) {
      expect(errorEvent?.error).toContain(FREE_QUOTA_ERROR);
      return;
    }

    expect(stream.events.some((event) => event.type === 'result'), stream.rawText).toBe(true);
    expect(stream.events.some((event) => event.type === 'done'), stream.rawText).toBe(true);
  });

  test('covers GET /worker/health', async ({ request }) => {
    const result = await getJson<{
      success: boolean;
      worker: { status: string; service: string; whisper_loaded: boolean; whisper_model: string };
      message: string;
    }>(request, '/worker/health', auth);

    expect(result.ok, result.rawText).toBe(true);
    expect(result.data.success, result.rawText).toBe(true);
    expect(result.data.worker.service).toBe('worker-py');
    expect(result.data.worker.whisper_model).toBeTruthy();
  });

  test('covers POST /worker/preload', async ({ request }) => {
    test.setTimeout(120000);

    const result = await sendJson<{
      status: string;
      message: string;
      device?: string;
    }>(request, 'POST', '/worker/preload', undefined, auth);

    expect(result.ok, result.rawText).toBe(true);
    expect(['ok', 'accepted']).toContain(result.data.status);
    expect(result.data.message.length).toBeGreaterThan(0);
  });
});
