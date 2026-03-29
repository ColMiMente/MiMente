import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const settingsServiceMock = vi.hoisted(() => ({
  get: vi.fn(),
  getEffectiveSetting: vi.fn(),
}));

const userGeminiServiceMock = vi.hoisted(() => ({
  getGeminiConfigForUser: vi.fn(),
}));

const freeQuotaMock = vi.hoisted(() => ({
  consumeOrThrow: vi.fn(),
}));

vi.mock('@/application/settings-service', () => ({
  settingsService: settingsServiceMock,
}));

vi.mock('@/infrastructure/user-gemini-service', () => ({
  userGeminiService: userGeminiServiceMock,
}));

vi.mock('@/application/free-ai-daily-quota-service', () => ({
  freeAiDailyQuotaService: freeQuotaMock,
}));

describe('AI client provider enforcement and summary prompt propagation', () => {
  const userId = 'user-test-1';
  const geminiApiKey = 'gemini-test-key';
  const geminiModel = 'gemini-3.1-pro-preview';
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();

    settingsServiceMock.get.mockImplementation(async (key: string, defaultValue: unknown) => {
      if (key === 'ai.summary.provider') return 'round-robin';
      if (key === 'ai.prompt.keypoints') return defaultValue;
      if (key === 'ai.prompt.tags') return defaultValue;
      if (key === 'ai.prompt.sentiment') return defaultValue;
      return defaultValue;
    });

    settingsServiceMock.getEffectiveSetting.mockImplementation(async (_userId: string, key: string, defaultValue: unknown) => {
      if (key === 'ai.provider.mode') return 'gemini';
      if (key === 'ai.prompt.summary') {
        return 'PROMPT_SUMMARY_BASE: Incluye Resumen Flash (TL;DR) con 3 bullets.';
      }
      return defaultValue;
    });

    userGeminiServiceMock.getGeminiConfigForUser.mockResolvedValue({
      apiKey: geminiApiKey,
      model: geminiModel,
    });

    freeQuotaMock.consumeOrThrow.mockResolvedValue(undefined);

    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock as unknown as typeof fetch);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('uses selected Gemini provider and ai.prompt.summary in summarizeForUser (dashboard path)', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: 'Resumen generado' } }],
        usage: { total_tokens: 42 },
      }),
    });

    const { AIClient } = await import('../../../../apps/api-bun/src/infrastructure/ai-client');
    const client = new AIClient();

    const output = await client.summarizeForUser(userId, 'Texto dashboard');

    expect(output).toBe('Resumen generado');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://generativelanguage.googleapis.com/v1beta/openai/chat/completions');
    expect((init.headers as Record<string, string>).Authorization).toBe(`Bearer ${geminiApiKey}`);

    const body = JSON.parse(String(init.body));
    expect(body.model).toBe(geminiModel);
    expect(body.messages[0].content).toContain('PROMPT_SUMMARY_BASE');
  });

  it('uses selected Gemini provider and ai.prompt.summary in streamSummarizeForUser (jobs path)', async () => {
    const encoder = new TextEncoder();
    const reader = {
      read: vi
        .fn()
        .mockResolvedValueOnce({ done: false, value: encoder.encode('data: {"choices":[{"delta":{"content":"Hola"}}]}\n\n') })
        .mockResolvedValueOnce({ done: false, value: encoder.encode('data: [DONE]\n\n') })
        .mockResolvedValueOnce({ done: true, value: undefined }),
    };

    fetchMock.mockResolvedValueOnce({
      ok: true,
      body: {
        getReader: () => reader,
      },
    });

    const { AIClient } = await import('../../../../apps/api-bun/src/infrastructure/ai-client');
    const client = new AIClient();

    const chunks: string[] = [];
    for await (const token of client.streamSummarizeForUser(userId, 'Texto jobs', 'Instruccion extra')) {
      if (token.type === 'token' && token.content) {
        chunks.push(token.content);
      }
    }

    expect(chunks.join('')).toBe('Hola');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://generativelanguage.googleapis.com/v1beta/openai/chat/completions');
    const body = JSON.parse(String(init.body));

    expect(body.messages[0].content).toContain('PROMPT_SUMMARY_BASE');
    expect(body.messages[0].content).toContain('Instrucción adicional del usuario');
    expect(body.messages[0].content).toContain('Instruccion extra');
  });

  it('enforces selected Gemini provider without fallback for keypoints, tags and sentiment', async () => {
    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          choices: [{ message: { content: '["P1","P2"]' } }],
          usage: { total_tokens: 10 },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          choices: [{ message: { content: '["tag1","tag2"]' } }],
          usage: { total_tokens: 8 },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          choices: [{ message: { content: 'positive' } }],
          usage: { total_tokens: 6 },
        }),
      });

    const { AIClient } = await import('../../../../apps/api-bun/src/infrastructure/ai-client');
    const client = new AIClient();

    const keypoints = await client.extractKeyPoints('Texto KP', userId);
    const tags = await client.generateTags('Texto Tags', userId);
    const sentiment = await client.analyzeSentiment('Texto Sentiment', userId);

    expect(keypoints).toEqual(['P1', 'P2']);
    expect(tags).toEqual(['tag1', 'tag2']);
    expect(sentiment).toBe('positive');
    expect(fetchMock).toHaveBeenCalledTimes(3);

    for (const [url, init] of fetchMock.mock.calls as Array<[string, RequestInit]>) {
      expect(url).toBe('https://generativelanguage.googleapis.com/v1beta/openai/chat/completions');
      expect((init.headers as Record<string, string>).Authorization).toBe(`Bearer ${geminiApiKey}`);
      const body = JSON.parse(String(init.body));
      expect(body.model).toBe(geminiModel);
    }
  });
});
