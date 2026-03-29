import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockRpc = vi.fn();
const mockGetAdminClient = vi.fn();
const mockGetEffectiveSetting = vi.fn();

vi.mock('../../../../apps/api-bun/src/infrastructure/supabase-client', () => ({
  supabaseService: {
    getAdminClient: mockGetAdminClient,
  },
}));

vi.mock('../../../../apps/api-bun/src/application/settings-service', () => ({
  settingsService: {
    getEffectiveSetting: mockGetEffectiveSetting,
  },
}));

describe('free-ai-daily-quota-service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetEffectiveSetting.mockResolvedValue(10);
    mockGetAdminClient.mockReturnValue({ rpc: mockRpc });
  });

  it('consumes quota when request is allowed', async () => {
    mockRpc.mockResolvedValue({
      data: [{
        allowed: true,
        used: 3,
        remaining: 7,
        limit_value: 10,
        reset_at: '2026-03-27T00:00:00.000Z',
      }],
      error: null,
    });

    const { freeAiDailyQuotaService } = await import('../../../../apps/api-bun/src/application/free-ai-daily-quota-service');

    const result = await freeAiDailyQuotaService.consumeOrThrow('user-1');

    expect(result.allowed).toBe(true);
    expect(result.used).toBe(3);
    expect(result.remaining).toBe(7);
    expect(mockGetEffectiveSetting).toHaveBeenCalledWith('user-1', 'ai.free.daily_limit', 10);
    expect(mockRpc).toHaveBeenCalledWith('consume_free_ai_daily_quota', {
      p_user_id: 'user-1',
      p_limit: 10,
      p_units: 1,
    });
  });

  it('throws typed 429 error when quota is exceeded', async () => {
    mockRpc.mockResolvedValue({
      data: [{
        allowed: false,
        used: 10,
        remaining: 0,
        limit_value: 10,
        reset_at: '2099-03-27T00:00:00.000Z',
      }],
      error: null,
    });

    const { freeAiDailyQuotaService, FreeAiDailyQuotaExceededError } = await import('../../../../apps/api-bun/src/application/free-ai-daily-quota-service');

    await expect(freeAiDailyQuotaService.consumeOrThrow('user-2')).rejects.toBeInstanceOf(FreeAiDailyQuotaExceededError);
    await expect(freeAiDailyQuotaService.consumeOrThrow('user-2')).rejects.toMatchObject({
      statusCode: 429,
      details: {
        limit: 10,
        used: 10,
        remaining: 0,
      },
    });
  });

  it('throws when rpc returns error', async () => {
    mockRpc.mockResolvedValue({
      data: null,
      error: { message: 'rpc failed' },
    });

    const { freeAiDailyQuotaService } = await import('../../../../apps/api-bun/src/application/free-ai-daily-quota-service');

    await expect(freeAiDailyQuotaService.consumeOrThrow('user-3')).rejects.toThrow('Failed to consume free AI quota: rpc failed');
  });
});
