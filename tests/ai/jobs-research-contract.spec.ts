import { test, expect } from '@playwright/test';
import { createAuthenticatedSession, USER1 } from '../support/auth';
import { resolveAuthWithNotion } from '../support/notion';
import { sendJson } from '../support/api';

type ResearchJobResponse = {
  success?: boolean;
  message?: string;
  error?: string;
  job?: {
    id: string;
    status: string;
    url: string;
    video_title?: string;
  };
};

let auth: { accessToken: string; userId: string } | null = null;
let fallbackAuth: { accessToken: string; userId: string };

test.describe.configure({ mode: 'serial' });

test.describe('API Contract: POST /jobs/research', () => {
  test.beforeAll(async ({ browser, request }) => {
    auth = await resolveAuthWithNotion(request, browser);
    fallbackAuth = await createAuthenticatedSession(browser, USER1);
  });

  test('accepts valid payload and returns queued research job contract', async ({ request }) => {
    test.skip(!auth, 'No dev E2E user with active Notion integration is available for happy-path validation');

    const topic = `Research contract ${Date.now()} on resistance training and cognition`;

    const result = await sendJson<ResearchJobResponse>(
      request,
      'POST',
      '/jobs/research',
      {
        topic,
        customPrompt: 'Prioriza metaanalisis y estudios clinicos controlados.',
      },
      auth,
    );

    expect(result.ok, result.rawText).toBe(true);
    expect(result.status, result.rawText).toBe(200);
    expect(result.data.success, result.rawText).toBe(true);
    expect(result.data.job?.id, result.rawText).toBeTruthy();
    expect(result.data.job?.status, result.rawText).toBe('pending');
    expect(result.data.job?.url, result.rawText).toMatch(/^research:\/\/topic\//);
    expect(result.data.job?.video_title, result.rawText).toContain('Investigacion:');
    expect(result.data.message, result.rawText).toContain('Investigacion encolada');

    if (result.data.job?.id) {
      await sendJson(request, 'DELETE', `/jobs/${result.data.job.id}`, undefined, auth);
    }
  });

  test('rejects invalid topic payload', async ({ request }) => {
    const result = await sendJson<ResearchJobResponse>(
      request,
      'POST',
      '/jobs/research',
      {
        topic: 'ab',
      },
      fallbackAuth,
    );

    expect(result.ok, result.rawText).toBe(false);
    expect(result.status, result.rawText).toBeGreaterThanOrEqual(400);
    expect(result.status, result.rawText).toBeLessThan(500);
    expect(result.rawText.toLowerCase()).toMatch(/topic|minlength|validation|investigacion/);
  });
});