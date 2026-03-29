import { settingsService } from './settings-service';
import { supabaseService } from '../infrastructure/supabase-client';

interface FreeAiQuotaResult {
  allowed: boolean;
  used: number;
  remaining: number;
  limit_value: number;
  reset_at: string;
}

export interface FreeAiQuotaStatus {
  used: number;
  remaining: number;
  limit: number;
  resetAt: string;
  enforced: boolean;
}

export class FreeAiDailyQuotaExceededError extends Error {
  readonly statusCode = 429;
  readonly retryAfterSeconds: number;
  readonly details: {
    limit: number;
    used: number;
    remaining: number;
    resetAt: string;
  };

  constructor(result: FreeAiQuotaResult) {
    super('Daily free AI quota exceeded. Please try again after reset.');
    this.name = 'FreeAiDailyQuotaExceededError';

    const resetEpochMs = new Date(result.reset_at).getTime();
    const now = Date.now();
    this.retryAfterSeconds = Math.max(Math.ceil((resetEpochMs - now) / 1000), 1);
    this.details = {
      limit: result.limit_value,
      used: result.used,
      remaining: result.remaining,
      resetAt: result.reset_at,
    };
  }
}

class FreeAiDailyQuotaService {
  private isMissingQuotaRpc(message: string): boolean {
    return message.includes('Could not find the function')
      && (message.includes('consume_free_ai_daily_quota') || message.includes('get_free_ai_daily_quota_status'));
  }

  private buildDefaultStatus(limit: number, enforced: boolean): FreeAiQuotaStatus {
    return {
      used: 0,
      remaining: limit,
      limit,
      resetAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      enforced,
    };
  }

  async consumeOrThrow(userId: string, units: number = 1): Promise<FreeAiQuotaResult> {
    const admin = supabaseService.getAdminClient();
    if (!admin) {
      return {
        allowed: true,
        used: 0,
        remaining: 0,
        limit_value: 0,
        reset_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      };
    }

    const configuredLimit = await settingsService.getEffectiveSetting<number>(userId, 'ai.free.daily_limit', 10);
    const safeLimit = Number.isFinite(configuredLimit) ? Math.max(Number(configuredLimit), 1) : 10;

    const { data, error } = await admin
      .rpc('consume_free_ai_daily_quota', {
        p_user_id: userId,
        p_limit: safeLimit,
        p_units: Math.max(units, 1),
      });

    if (error) {
      const missingRpc = this.isMissingQuotaRpc(error.message);

      if (missingRpc) {
        return {
          allowed: true,
          used: 0,
          remaining: safeLimit,
          limit_value: safeLimit,
          reset_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        };
      }

      throw new Error(`Failed to consume free AI quota: ${error.message}`);
    }

    const row = (Array.isArray(data) ? data[0] : data) as FreeAiQuotaResult | null;
    if (!row) {
      throw new Error('Failed to consume free AI quota: empty response');
    }

    if (!row.allowed) {
      throw new FreeAiDailyQuotaExceededError(row);
    }

    return row;
  }

  async getStatus(userId: string): Promise<FreeAiQuotaStatus> {
    const configuredLimit = await settingsService.getEffectiveSetting<number>(userId, 'ai.free.daily_limit', 10);
    const safeLimit = Number.isFinite(configuredLimit) ? Math.max(Number(configuredLimit), 1) : 10;

    const admin = supabaseService.getAdminClient();
    if (!admin) {
      return this.buildDefaultStatus(safeLimit, false);
    }

    const { data, error } = await admin
      .rpc('get_free_ai_daily_quota_status', {
        p_user_id: userId,
        p_limit: safeLimit,
      });

    if (error) {
      if (this.isMissingQuotaRpc(error.message)) {
        return this.buildDefaultStatus(safeLimit, false);
      }

      throw new Error(`Failed to fetch free AI quota status: ${error.message}`);
    }

    const row = (Array.isArray(data) ? data[0] : data) as {
      used: number;
      remaining: number;
      limit_value: number;
      reset_at: string;
    } | null;

    if (!row) {
      return this.buildDefaultStatus(safeLimit, true);
    }

    return {
      used: row.used,
      remaining: row.remaining,
      limit: row.limit_value,
      resetAt: row.reset_at,
      enforced: true,
    };
  }
}

export const freeAiDailyQuotaService = new FreeAiDailyQuotaService();
