import { apiFetch } from './api-client';

export type ProviderMode = 'free' | 'gemini';

interface SettingItem {
  key: string;
  value: unknown;
}

interface GeminiStatus {
  connected?: boolean;
}

interface FreeQuota {
  used: number;
  remaining: number;
  limit: number;
  resetAt: string;
  enforced: boolean;
}

export interface AiRuntimeState {
  mode: ProviderMode;
  geminiConnected: boolean;
  quota: FreeQuota | null;
  isFreeQuotaExceeded: boolean;
  canProcessWithCurrentMode: boolean;
}

function normalizeMode(rawMode: unknown, geminiConnected: boolean): ProviderMode {
  if (rawMode === 'gemini' || rawMode === 'free') {
    return rawMode;
  }
  return geminiConnected ? 'gemini' : 'free';
}

export async function fetchAiRuntimeState(): Promise<AiRuntimeState> {
  const [settingsRes, geminiRes, quotaRes] = await Promise.all([
    apiFetch('/settings'),
    apiFetch('/integrations/gemini'),
    apiFetch('/ai/free-quota'),
  ]);

  const settingsData = await settingsRes.json() as { settings?: SettingItem[] };
  const geminiData = await geminiRes.json() as GeminiStatus;
  const quotaData = await quotaRes.json() as { quota?: FreeQuota };

  const geminiConnected = Boolean(geminiData.connected);
  const rawMode = settingsData.settings?.find((item) => item.key === 'ai.provider.mode')?.value;
  const mode = normalizeMode(rawMode, geminiConnected);
  const quota = quotaData.quota ?? null;

  const isFreeQuotaExceeded = mode === 'free' && (quota?.remaining ?? 1) <= 0;
  const canProcessWithCurrentMode = mode === 'gemini' || !isFreeQuotaExceeded;

  return {
    mode,
    geminiConnected,
    quota,
    isFreeQuotaExceeded,
    canProcessWithCurrentMode,
  };
}
