import { supabaseService } from './supabase-client';

interface GeminiCredentials {
  api_key: string;
}

interface GeminiConfig {
  model: string;
  model_label?: string;
}

const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/openai';

const GEMINI_MODELS = [
  { id: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash', tier: 'free' },
  { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash', tier: 'free' },
  { id: 'gemini-2.5-flash-lite', label: 'Gemini 2.5 Flash Lite', tier: 'free' },
  { id: 'gemini-3.1-flash-lite-preview', label: 'Gemini 3.1 Flash Lite (Preview)', tier: 'free' },
  { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro', tier: 'paid' },
  { id: 'gemini-3.1-pro-preview', label: 'Gemini 3.1 Pro (Preview)', tier: 'paid' },
];

function encryptCredentials(credentials: GeminiCredentials): string {
  return Buffer.from(JSON.stringify(credentials)).toString('base64');
}

function decryptCredentials(encrypted: string): GeminiCredentials {
  return JSON.parse(Buffer.from(encrypted, 'base64').toString('utf-8'));
}

class UserGeminiService {
  private cache = new Map<string, { apiKey: string; model: string; expiresAt: number }>();
  private TTL = 5 * 60 * 1000;

  getAvailableModels() {
    return GEMINI_MODELS;
  }

  async testApiKey(apiKey: string): Promise<{ success: boolean; error?: string }> {
    try {
      const response = await fetch(`${GEMINI_BASE_URL}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: 'gemini-2.0-flash',
          messages: [{ role: 'user', content: 'Reply with: OK' }],
          max_tokens: 5,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        const msg = errorData?.error?.message || errorData?.[0]?.error?.message || `HTTP ${response.status}`;
        if (response.status === 401 || response.status === 403) {
          return { success: false, error: 'API key inválida o sin permisos' };
        }
        if (response.status === 429) {
          return { success: true };
        }
        return { success: false, error: msg };
      }

      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Error de conexión con Gemini' };
    }
  }

  async connectGemini(userId: string, apiKey: string, model: string): Promise<{ success: boolean; error?: string }> {
    const testResult = await this.testApiKey(apiKey);
    if (!testResult.success) {
      return { success: false, error: testResult.error };
    }

    const modelInfo = GEMINI_MODELS.find(m => m.id === model);
    if (!modelInfo) {
      return { success: false, error: 'Modelo no válido' };
    }

    const admin = supabaseService.getAdminClient();
    if (!admin) return { success: false, error: 'Admin client not available' };

    const encrypted = encryptCredentials({ api_key: apiKey });

    const { error } = await admin
      .from('user_integrations')
      .upsert({
        user_id: userId,
        provider: 'gemini',
        encrypted_credentials: { data: encrypted },
        config: { model: model, model_label: modelInfo.label } as GeminiConfig,
        status: 'active',
        last_synced_at: new Date().toISOString(),
        error_message: null,
        updated_at: new Date().toISOString(),
      }, { onConflict: 'user_id,provider' });

    if (error) return { success: false, error: error.message };

    this.cache.delete(userId);
    return { success: true };
  }

  async updateModel(userId: string, model: string): Promise<{ success: boolean; error?: string }> {
    const modelInfo = GEMINI_MODELS.find(m => m.id === model);
    if (!modelInfo) return { success: false, error: 'Modelo no válido' };

    const admin = supabaseService.getAdminClient();
    if (!admin) return { success: false, error: 'Admin client not available' };

    const { error } = await admin
      .from('user_integrations')
      .update({
        config: { model, model_label: modelInfo.label } as GeminiConfig,
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', userId)
      .eq('provider', 'gemini')
      .eq('status', 'active');

    if (error) return { success: false, error: error.message };

    this.cache.delete(userId);
    return { success: true };
  }

  async disconnectGemini(userId: string): Promise<boolean> {
    const admin = supabaseService.getAdminClient();
    if (!admin) return false;

    const { error } = await admin
      .from('user_integrations')
      .update({ status: 'revoked', updated_at: new Date().toISOString() })
      .eq('user_id', userId)
      .eq('provider', 'gemini');

    this.cache.delete(userId);
    return !error;
  }

  async getIntegrationStatus(userId: string): Promise<{
    connected: boolean;
    hasPreviousKey?: boolean;
    status?: string;
    model?: string;
    modelLabel?: string;
  }> {
    const admin = supabaseService.getAdminClient();
    if (!admin) return { connected: false };

    const { data, error } = await admin
      .from('user_integrations')
      .select('status, config')
      .eq('user_id', userId)
      .eq('provider', 'gemini')
      .single();

    if (error || !data) return { connected: false };

    return {
      connected: data.status === 'active',
      hasPreviousKey: data.status === 'revoked',
      status: data.status,
      model: (data.config as GeminiConfig)?.model,
      modelLabel: (data.config as GeminiConfig)?.model_label,
    };
  }

  async reactivateGemini(userId: string): Promise<{ success: boolean; error?: string }> {
    const admin = supabaseService.getAdminClient();
    if (!admin) return { success: false, error: 'Admin client not available' };

    const { error } = await admin
      .from('user_integrations')
      .update({ status: 'active', updated_at: new Date().toISOString(), error_message: null })
      .eq('user_id', userId)
      .eq('provider', 'gemini')
      .eq('status', 'revoked');

    if (error) return { success: false, error: error.message };

    this.cache.delete(userId);
    return { success: true };
  }

  async getGeminiConfigForUser(userId: string): Promise<{ apiKey: string; model: string } | null> {
    const cached = this.cache.get(userId);
    if (cached && cached.expiresAt > Date.now()) {
      return { apiKey: cached.apiKey, model: cached.model };
    }

    const admin = supabaseService.getAdminClient();
    if (!admin) return null;

    const { data, error } = await admin
      .from('user_integrations')
      .select('encrypted_credentials, config')
      .eq('user_id', userId)
      .eq('provider', 'gemini')
      .eq('status', 'active')
      .single();

    if (error || !data) return null;

    const encryptedData = data.encrypted_credentials?.data;
    if (!encryptedData) return null;

    const credentials = decryptCredentials(encryptedData);
    const model = (data.config as GeminiConfig)?.model || 'gemini-2.0-flash';

    this.cache.set(userId, {
      apiKey: credentials.api_key,
      model,
      expiresAt: Date.now() + this.TTL,
    });

    return { apiKey: credentials.api_key, model };
  }
}

export const userGeminiService = new UserGeminiService();
