/**
 * AI Client Service
 * Implementa estrategia Round-Robin para rotación entre proveedores de IA
 * Soporta: Groq (Llama 3) y Cerebras
 */
import { settingsService } from '../application/settings-service';
import { userGeminiService } from './user-gemini-service';
import { freeAiDailyQuotaService } from '../application/free-ai-daily-quota-service';

const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/openai';

interface AIProvider {
  name: string;
  apiKey: string;
  baseUrl: string;
  model: string;
  isAvailable: boolean;
  lastError?: string;
  rateLimitReset?: number;
}

interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

interface AIResponse {
  content: string;
  tokensUsed: number;
  provider: string;
  model: string;
}

type ProviderMode = 'free' | 'gemini';

interface SummaryMessageOptions {
  userId?: string | null;
  text: string;
  customPrompt?: string;
  preferGeminiInstruction?: boolean;
}

interface ResearchMessageOptions {
  userId?: string | null;
  topic: string;
  compiledSources: string;
  customPrompt?: string;
}

export class AIClient {
  private providers: AIProvider[] = [];
  private currentIndex: number = 0;
  private retryCount: number = 3;

  constructor() {
    this.initializeProviders();
  }

  private initializeProviders() {
    // Groq (Llama 3.3 70B - Muy rápido y gratuito tier)
    const groqKey = process.env.GROQ_API_KEY;
    if (groqKey) {
      this.providers.push({
        name: 'groq',
        apiKey: groqKey,
        baseUrl: 'https://api.groq.com/openai/v1',
        model: 'llama-3.3-70b-versatile',
        isAvailable: true,
      });
    }

    // Cerebras (Ultra rápido)
    const cerebrasKey = process.env.CEREBRAS_API_KEY;
    if (cerebrasKey) {
      this.providers.push({
        name: 'cerebras',
        apiKey: cerebrasKey,
        baseUrl: 'https://api.cerebras.ai/v1',
        model: 'llama3.1-8b',
        isAvailable: true,
      });
    }

    // OpenAI como fallback (si está configurado)
    const openaiKey = process.env.OPENAI_API_KEY;
    if (openaiKey) {
      this.providers.push({
        name: 'openai',
        apiKey: openaiKey,
        baseUrl: 'https://api.openai.com/v1',
        model: 'gpt-4o-mini',
        isAvailable: true,
      });
    }

    // Gemini (OpenAI-compatible endpoint)
    const geminiKey = process.env.GEMINI_API_KEY;
    if (geminiKey) {
      this.providers.push({
        name: 'gemini',
        apiKey: geminiKey,
        baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
        model: 'gemini-3.1-flash-lite-preview',
        isAvailable: true,
      });
    }

    if (this.providers.length === 0) {
      console.warn('⚠️ No hay proveedores de IA configurados. Añade GROQ_API_KEY o CEREBRAS_API_KEY al .env');
    } else {
      console.log(`🤖 AI Providers inicializados: ${this.providers.map(p => p.name).join(', ')}`);
    }
  }

  /**
   * Obtiene el siguiente proveedor disponible (Round-Robin)
   */
  private getNextProvider(): AIProvider | null {
    const startIndex = this.currentIndex;

    do {
      const provider = this.providers[this.currentIndex];
      this.currentIndex = (this.currentIndex + 1) % this.providers.length;

      // Verificar si el rate limit ya pasó
      if (provider.rateLimitReset && Date.now() < provider.rateLimitReset) {
        continue;
      }

      if (provider.isAvailable) {
        return provider;
      }
    } while (this.currentIndex !== startIndex);

    // Si llegamos aquí, resetear todos los proveedores
    this.providers.forEach(p => {
      p.isAvailable = true;
      p.rateLimitReset = undefined;
    });

    return this.providers[0] || null;
  }

  private getProviderByName(name: string): AIProvider | null {
    const provider = this.providers.find(p => p.name === name);
    if (!provider) return null;
    if (provider.rateLimitReset && Date.now() < provider.rateLimitReset) return null;
    if (!provider.isAvailable) return null;
    return provider;
  }

  private markProviderUnavailable(provider: AIProvider, error: string, rateLimitMs?: number) {
    provider.lastError = error;

    if (rateLimitMs) {
      provider.rateLimitReset = Date.now() + rateLimitMs;
      console.log(`⏳ ${provider.name} rate limited, retry in ${rateLimitMs / 1000}s`);
    } else {
      provider.isAvailable = false;
      console.log(`❌ ${provider.name} marcado como no disponible: ${error}`);
    }
  }

  private buildProviderApiError(providerName: string, status: number, errorData: any): string {
    const apiMessage = errorData?.error?.message
      || errorData?.message
      || (typeof errorData === 'string' ? errorData : JSON.stringify(errorData));

    const providerLabel = providerName.includes('gemini') ? 'Google Gemini API' : providerName;
    return `${providerLabel} rechazó la petición (HTTP ${status}): ${apiMessage}`;
  }

  private async consumeFreeTierQuota(userId?: string | null): Promise<void> {
    if (!userId) return;

    // Gemini mode should never consume free-tier quota.
    const userGeminiProvider = await this.getPerUserGeminiProviderIfEnabled(userId);
    if (userGeminiProvider) {
      return;
    }

    await freeAiDailyQuotaService.consumeOrThrow(userId);
  }

  private normalizeProviderMode(value: string | null | undefined): ProviderMode {
    return value === 'gemini' ? 'gemini' : 'free';
  }

  private async getPreferredProviderMode(userId: string, hasGeminiConfig: boolean): Promise<ProviderMode> {
    const defaultMode: ProviderMode = hasGeminiConfig ? 'gemini' : 'free';
    const configuredMode = await settingsService.getEffectiveSetting<string>(userId, 'ai.provider.mode', defaultMode);
    return this.normalizeProviderMode(configuredMode);
  }

  private getDefaultSummaryPrompt(): string {
    return `Eres un experto en crear resúmenes concisos y útiles.
Tu tarea es resumir el siguiente contenido manteniendo los puntos más importantes.
El resumen debe ser:
- En español
- Entre 150-300 palabras
- Capturar la esencia del contenido
- Usar un tono profesional pero accesible`;
  }

  private async getSummarySystemPrompt(userId?: string | null): Promise<string> {
    const defaultPrompt = this.getDefaultSummaryPrompt();

    if (userId) {
      return await settingsService.getEffectiveSetting<string>(userId, 'ai.prompt.summary', defaultPrompt);
    }

    return await settingsService.get('ai.prompt.summary', defaultPrompt);
  }

  private composeSummaryPrompt(basePrompt: string, customPrompt?: string): string {
    const extraInstruction = customPrompt?.trim();
    if (!extraInstruction) {
      return basePrompt;
    }

    return `${basePrompt}

Instrucción adicional del usuario:
${extraInstruction}

Mantén un tono profesional, claro y accionable.`;
  }

  private async buildSummaryMessages(options: SummaryMessageOptions): Promise<ChatMessage[]> {
    const basePrompt = await this.getSummarySystemPrompt(options.userId);
    const systemContent = this.composeSummaryPrompt(basePrompt, options.customPrompt);

    return [
      { role: 'system', content: systemContent },
      { role: 'user', content: `Resume el siguiente contenido:\n\n${options.text.slice(0, 10000)}` },
    ];
  }

  private getDefaultResearchPrompt(): string {
    return `Eres un investigador senior y redactor tecnico especializado en revisiones documentales extensas.
Tu objetivo es producir un informe profesional, extenso y util para toma de decisiones.

Politica de calidad (obligatoria):
- Basate solo en el corpus proporcionado.
- No inventes datos, mecanismos, cifras ni referencias.
- Si la evidencia es limitada o contradictoria, indicalo con claridad.
- Prioriza papers cientificos, revisiones sistematicas, metaanalisis, documentos historicos e informes institucionales.
- Diferencia hechos consolidados, evidencia emergente e hipotesis.

Formato de salida (obligatorio):
1) Resumen ejecutivo
2) Contexto y alcance
3) Hallazgos principales (organizados por subtemas)
4) Analisis critico de la calidad de evidencia
5) Consensos, contradicciones y vacios
6) Implicaciones practicas y recomendaciones accionables
7) Limitaciones del analisis
8) Referencias

Reglas de citacion:
- Usa citas en linea con formato [S1], [S2], etc. para cada afirmacion relevante.
- No cites fuentes que no hayas usado.
- En "Referencias", lista para cada fuente: [Sx] titulo, tipo de fuente, ano si existe, URL.

Estilo:
- Espanol profesional, preciso y directo.
- Profundidad alta: prioriza explicacion sobre frases superficiales.
- Evita relleno y generalidades.`;
  }

  private async getResearchSystemPrompt(userId?: string | null): Promise<string> {
    const defaultPrompt = this.getDefaultResearchPrompt();
    if (userId) {
      return await settingsService.getEffectiveSetting<string>(userId, 'ai.prompt.research', defaultPrompt);
    }

    return await settingsService.get('ai.prompt.research', defaultPrompt);
  }

  private async buildResearchMessages(options: ResearchMessageOptions): Promise<ChatMessage[]> {
    const basePrompt = await this.getResearchSystemPrompt(options.userId);
    const extraInstruction = options.customPrompt?.trim();
    const systemContent = extraInstruction
      ? `${basePrompt}\n\nInstruccion adicional del usuario:\n${extraInstruction}`
      : basePrompt;

    const userContent = [
      `Tema de investigacion: ${options.topic}`,
      'Contexto documental curado:',
      options.compiledSources.slice(0, 18000),
      'Genera un resumen estructurado con secciones: Contexto, Hallazgos clave, Matices/limites y Referencias.',
    ].join('\n\n');

    return [
      { role: 'system', content: systemContent },
      { role: 'user', content: userContent },
    ];
  }

  /**
   * Streaming Chat - Genera respuesta token a token
   * Usa AsyncGenerator para yield progresivo
   */
  async *streamChat(messages: ChatMessage[], userId?: string | null): AsyncGenerator<{
    type: 'token' | 'done' | 'error';
    content?: string;
    error?: string;
    tokensUsed?: number;
    provider?: string;
  }> {
    let lastError: string | null = null;
    await this.consumeFreeTierQuota(userId);

    for (let attempt = 0; attempt < this.retryCount; attempt++) {
      const provider = this.getNextProvider();

      if (!provider) {
        yield { type: 'error', error: 'No hay proveedores de IA disponibles' };
        return;
      }

      try {
        console.log(`🔄 [Stream] Iniciando con ${provider.name}`);

        const response = await fetch(`${provider.baseUrl}/chat/completions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${provider.apiKey}`,
          },
          body: JSON.stringify({
            model: provider.model,
            messages,
            temperature: 0.7,
            max_tokens: 2000,
            stream: true,
          }),
        });

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          const errorMessage = `HTTP ${response.status}: ${JSON.stringify(errorData)}`;

          if (response.status === 429) {
            const retryAfter = parseInt(response.headers.get('retry-after') || '60', 10) * 1000;
            this.markProviderUnavailable(provider, 'Rate limit', retryAfter);
          } else {
            this.markProviderUnavailable(provider, errorMessage);
          }

          lastError = errorMessage;
          continue;
        }

        if (!response.body) {
          lastError = 'No response body';
          this.markProviderUnavailable(provider, lastError);
          continue;
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let totalTokens = 0;

        while (true) {
          const { done, value } = await reader.read();

          if (done) {
            break;
          }

          buffer += decoder.decode(value, { stream: true });

          const lines = buffer.split('\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            const trimmed = line.trim();

            if (!trimmed || trimmed === 'data: [DONE]') {
              continue;
            }

            if (trimmed.startsWith('data: ')) {
              try {
                const json = JSON.parse(trimmed.slice(6));
                const content = json.choices?.[0]?.delta?.content;

                if (content) {
                  totalTokens++;
                  yield { type: 'token', content };
                }
              } catch {
              }
            }
          }
        }

        console.log(`✅ [Stream] Completado: ~${totalTokens} tokens`);
        yield { type: 'done', tokensUsed: totalTokens, provider: provider.name };
        return;
      } catch (error) {
        lastError = error instanceof Error ? error.message : String(error);
        console.error(`❌ [Stream] Error con ${provider.name}:`, error);
        this.markProviderUnavailable(provider, lastError);
      }
    }

    yield { type: 'error', error: lastError || 'Todos los proveedores de IA fallaron' };
  }

  private async *streamChatWithProvider(
    messages: ChatMessage[],
    forcedProvider: AIProvider | null,
    modelOverride?: string,
    userId?: string | null,
    allowFallback: boolean = true,
  ): AsyncGenerator<{
    type: 'token' | 'done' | 'error';
    content?: string;
    error?: string;
    tokensUsed?: number;
    provider?: string;
  }> {
    if (!forcedProvider) {
      for await (const chunk of this.streamChat(messages, userId)) {
        yield chunk;
      }
      return;
    }

    const model = modelOverride || forcedProvider.model;
    try {
      const response = await fetch(`${forcedProvider.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${forcedProvider.apiKey}`,
        },
        body: JSON.stringify({ model, messages, temperature: 0.7, max_tokens: 4000, stream: true }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        const providerError = this.buildProviderApiError(forcedProvider.name, response.status, errorData);
        console.warn(`⚠️ [Gem Mode] ${forcedProvider.name} failed (${response.status}), falling back to round-robin`);
        this.markProviderUnavailable(forcedProvider, `HTTP ${response.status}`, response.status === 429 ? 60000 : undefined);

        if (!allowFallback) {
          yield { type: 'error', error: providerError };
          return;
        }

        for await (const chunk of this.streamChat(messages, userId)) {
          yield chunk;
        }
        return;
      }

      if (!response.body) {
        if (!allowFallback) {
          yield { type: 'error', error: `${forcedProvider.name} returned an empty stream body` };
          return;
        }
        for await (const chunk of this.streamChat(messages, userId)) { yield chunk; }
        return;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let totalTokens = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed || trimmed === 'data: [DONE]') continue;
          if (trimmed.startsWith('data: ')) {
            try {
              const json = JSON.parse(trimmed.slice(6));
              const content = json.choices?.[0]?.delta?.content;
              if (content) { totalTokens++; yield { type: 'token', content }; }
            } catch {}
          }
        }
      }

      yield { type: 'done', tokensUsed: totalTokens, provider: forcedProvider.name };
    } catch (error) {
      console.warn(`⚠️ [Gem Mode] ${forcedProvider.name} error, falling back to round-robin`);
      this.markProviderUnavailable(forcedProvider, error instanceof Error ? error.message : String(error));

      if (!allowFallback) {
        yield { type: 'error', error: error instanceof Error ? error.message : String(error) };
        return;
      }

      for await (const chunk of this.streamChat(messages, userId)) { yield chunk; }
    }
  }

  private async chatWithProvider(
    messages: ChatMessage[],
    forcedProvider: AIProvider | null,
    modelOverride?: string,
    userId?: string | null,
    allowFallback: boolean = true,
  ): Promise<AIResponse> {
    if (!forcedProvider) return this.chat(messages, userId);

    const model = modelOverride || forcedProvider.model;
    try {
      const response = await fetch(`${forcedProvider.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${forcedProvider.apiKey}`,
        },
        body: JSON.stringify({ model, messages, temperature: 0.7, max_tokens: 4000 }),
      });

      if (!response.ok) {
        console.warn(`⚠️ [Gem Mode] ${forcedProvider.name} failed (${response.status}), falling back to round-robin`);
        this.markProviderUnavailable(forcedProvider, `HTTP ${response.status}`, response.status === 429 ? 60000 : undefined);

        if (!allowFallback) {
          const errorData = await response.json().catch(() => ({}));
          throw new Error(this.buildProviderApiError(forcedProvider.name, response.status, errorData));
        }

        return this.chat(messages, userId);
      }

      const data = await response.json();
      return {
        content: data.choices?.[0]?.message?.content || '',
        tokensUsed: data.usage?.total_tokens || 0,
        provider: forcedProvider.name,
        model,
      };
    } catch (error) {
      console.warn(`⚠️ [Gem Mode] ${forcedProvider.name} error, falling back to round-robin`);
      this.markProviderUnavailable(forcedProvider, error instanceof Error ? error.message : String(error));

      if (!allowFallback) {
        throw error instanceof Error ? error : new Error(String(error));
      }

      return this.chat(messages, userId);
    }
  }

  async *streamSummarize(text: string, customPrompt?: string, userId?: string | null): AsyncGenerator<{
    type: 'token' | 'done' | 'error';
    content?: string;
    error?: string;
    tokensUsed?: number;
    provider?: string;
  }> {
    const summaryProvider = await settingsService.get<string>('ai.summary.provider', 'round-robin');
    const dedicatedProvider = summaryProvider !== 'round-robin'
      ? this.getProviderByName(summaryProvider)
      : null;

    const modelOverride = dedicatedProvider?.name === 'gemini'
      ? await settingsService.get<string>('ai.summary.model', dedicatedProvider.model)
      : undefined;

    const messages = await this.buildSummaryMessages({
      userId,
      text,
      customPrompt,
      preferGeminiInstruction: Boolean(dedicatedProvider),
    });

    if (dedicatedProvider) {
      console.log(`🎯 [Gem Mode] Using ${dedicatedProvider.name} (${modelOverride || dedicatedProvider.model}) for summary`);
    }

    for await (const chunk of this.streamChatWithProvider(messages, dedicatedProvider, modelOverride, userId)) {
      yield chunk;
    }
  }

  async *streamSummarizeForUser(userId: string | null, text: string, customPrompt?: string): AsyncGenerator<{
    type: 'token' | 'done' | 'error';
    content?: string;
    error?: string;
    tokensUsed?: number;
    provider?: string;
  }> {
    if (!userId) {
      for await (const chunk of this.streamSummarize(text, customPrompt, userId)) { yield chunk; }
      return;
    }

    const geminiConfig = await userGeminiService.getGeminiConfigForUser(userId);
    const providerMode = await this.getPreferredProviderMode(userId, Boolean(geminiConfig));

    if (!geminiConfig || providerMode !== 'gemini') {
      for await (const chunk of this.streamSummarize(text, customPrompt, userId)) { yield chunk; }
      return;
    }

    console.log(`🔑 [Per-User Gemini] Using user's key with model ${geminiConfig.model}`);

    const userProvider: AIProvider = {
      name: 'gemini-user',
      apiKey: geminiConfig.apiKey,
      baseUrl: GEMINI_BASE_URL,
      model: geminiConfig.model,
      isAvailable: true,
    };

    const messages = await this.buildSummaryMessages({
      userId,
      text,
      customPrompt,
      preferGeminiInstruction: true,
    });

    for await (const chunk of this.streamChatWithProvider(messages, userProvider, undefined, null, false)) {
      yield chunk;
    }
  }

  async *streamResearchSummaryForUser(
    userId: string | null,
    topic: string,
    compiledSources: string,
    customPrompt?: string,
  ): AsyncGenerator<{
    type: 'token' | 'done' | 'error';
    content?: string;
    error?: string;
    tokensUsed?: number;
    provider?: string;
  }> {
    const messages = await this.buildResearchMessages({
      userId,
      topic,
      compiledSources,
      customPrompt,
    });

    if (!userId) {
      for await (const chunk of this.streamChat(messages, userId)) {
        yield chunk;
      }
      return;
    }

    const userProvider = await this.getPerUserGeminiProviderIfEnabled(userId);
    if (!userProvider) {
      for await (const chunk of this.streamChat(messages, userId)) {
        yield chunk;
      }
      return;
    }

    for await (const chunk of this.streamChatWithProvider(messages, userProvider, undefined, null, false)) {
      yield chunk;
    }
  }

  async summarizeForUser(userId: string | null, text: string): Promise<string> {
    if (!userId) return this.summarize(text, userId);

    const geminiConfig = await userGeminiService.getGeminiConfigForUser(userId);
    const providerMode = await this.getPreferredProviderMode(userId, Boolean(geminiConfig));
    if (!geminiConfig || providerMode !== 'gemini') return this.summarize(text, userId);

    console.log(`🔑 [Per-User Gemini] Using user's key with model ${geminiConfig.model}`);

    const userProvider: AIProvider = {
      name: 'gemini-user',
      apiKey: geminiConfig.apiKey,
      baseUrl: GEMINI_BASE_URL,
      model: geminiConfig.model,
      isAvailable: true,
    };

    const messages = await this.buildSummaryMessages({
      userId,
      text,
      preferGeminiInstruction: true,
    });

    const response = await this.chatWithProvider(messages, userProvider, undefined, null, false);
    return response.content;
  }

  private async getPerUserGeminiProviderIfEnabled(userId?: string | null): Promise<AIProvider | null> {
    if (!userId) return null;

    const geminiConfig = await userGeminiService.getGeminiConfigForUser(userId);
    const providerMode = await this.getPreferredProviderMode(userId, Boolean(geminiConfig));
    if (!geminiConfig || providerMode !== 'gemini') return null;

    return {
      name: 'gemini-user',
      apiKey: geminiConfig.apiKey,
      baseUrl: GEMINI_BASE_URL,
      model: geminiConfig.model,
      isAvailable: true,
    };
  }

  private async chatForUserMode(messages: ChatMessage[], userId?: string | null): Promise<AIResponse> {
    const userProvider = await this.getPerUserGeminiProviderIfEnabled(userId);
    if (!userProvider) {
      return this.chat(messages, userId);
    }

    // Avoid charging free-tier quota when the user explicitly selected Gemini mode.
    return this.chatWithProvider(messages, userProvider, undefined, null, false);
  }

  /**
   * Streaming chat respecting per-user provider (Gemini if configured, Round-Robin otherwise).
   * Use this in chat endpoints instead of streamChat() directly.
   *
   * Resolves the provider once to avoid a redundant DB round-trip:
   * - Gemini configured → streamChatWithProvider (no free-tier quota consumed)
   * - No Gemini → consume free-tier quota once, then round-robin with null userId
   *   so that streamChat's internal consumeFreeTierQuota(null) is a no-op.
   */
  async *streamChatForUser(messages: ChatMessage[], userId?: string | null): AsyncGenerator<{
    type: 'token' | 'done' | 'error';
    content?: string;
    error?: string;
    tokensUsed?: number;
    provider?: string;
  }> {
    if (!userId) {
      for await (const chunk of this.streamChat(messages, null)) { yield chunk; }
      return;
    }

    const userProvider = await this.getPerUserGeminiProviderIfEnabled(userId);
    if (userProvider) {
      console.log(`🔑 [Per-User Gemini] Chat using user's key with model ${userProvider.model}`);
      for await (const chunk of this.streamChatWithProvider(messages, userProvider, undefined, null, false)) {
        yield chunk;
      }
      return;
    }

    // Not Gemini mode: consume quota once here, then use round-robin passing null so
    // consumeFreeTierQuota inside streamChat is skipped (avoids a second DB call).
    await freeAiDailyQuotaService.consumeOrThrow(userId);
    for await (const chunk of this.streamChat(messages, null)) { yield chunk; }
  }

  /**
   * Realiza una petición de chat a la IA
   */
  async chat(messages: ChatMessage[], userId?: string | null): Promise<AIResponse> {
    let lastError: Error | null = null;
    await this.consumeFreeTierQuota(userId);

    for (let attempt = 0; attempt < this.retryCount; attempt++) {
      const provider = this.getNextProvider();

      if (!provider) {
        throw new Error('No hay proveedores de IA disponibles');
      }

      try {
        console.log(`🔄 Intentando con ${provider.name} (modelo: ${provider.model})`);

        const response = await fetch(`${provider.baseUrl}/chat/completions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${provider.apiKey}`,
          },
          body: JSON.stringify({
            model: provider.model,
            messages,
            temperature: 0.7,
            max_tokens: 2000,
          }),
        });

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));

          // Rate limit específico
          if (response.status === 429) {
            const retryAfter = parseInt(response.headers.get('retry-after') || '60') * 1000;
            this.markProviderUnavailable(provider, 'Rate limit', retryAfter);
            continue;
          }

          throw new Error(`HTTP ${response.status}: ${JSON.stringify(errorData)}`);
        }

        const data = await response.json();
        const content = data.choices?.[0]?.message?.content || '';
        const tokensUsed = data.usage?.total_tokens || 0;

        console.log(`✅ Respuesta de ${provider.name}: ${tokensUsed} tokens`);

        return {
          content,
          tokensUsed,
          provider: provider.name,
          model: provider.model,
        };

      } catch (error) {
        lastError = error as Error;
        console.error(`❌ Error con ${provider.name}:`, error);
        this.markProviderUnavailable(provider, lastError.message);
      }
    }

    throw lastError || new Error('Todos los proveedores de IA fallaron');
  }

  /**
   * Genera un resumen del texto
   */
  async summarize(text: string, userId?: string | null): Promise<string> {
    const summaryProvider = await settingsService.get<string>('ai.summary.provider', 'round-robin');
    const dedicatedProvider = summaryProvider !== 'round-robin'
      ? this.getProviderByName(summaryProvider)
      : null;

    const modelOverride = dedicatedProvider?.name === 'gemini'
      ? await settingsService.get<string>('ai.summary.model', dedicatedProvider.model)
      : undefined;

    const messages = await this.buildSummaryMessages({
      userId,
      text,
      preferGeminiInstruction: Boolean(dedicatedProvider),
    });

    if (dedicatedProvider) {
      console.log(`🎯 [Gem Mode] Using ${dedicatedProvider.name} (${modelOverride || dedicatedProvider.model}) for summary`);
    }

    const response = await this.chatWithProvider(messages, dedicatedProvider, modelOverride, userId);
    return response.content;
  }

  /**
   * Extrae puntos clave del texto
   */
  async extractKeyPoints(text: string, userId?: string | null): Promise<string[]> {
    const messages: ChatMessage[] = [
      {
        role: 'system',
        content: await settingsService.get('ai.prompt.keypoints', `Eres un experto en análisis de contenido.
Tu tarea es extraer los puntos clave más importantes del texto.
Responde SOLO con un JSON array de strings, máximo 7 puntos.
Ejemplo: ["Punto 1", "Punto 2", "Punto 3"]`)
      },
      {
        role: 'user',
        content: `Extrae los puntos clave:\n\n${text.slice(0, 10000)}`
      }
    ];

    const response = await this.chatForUserMode(messages, userId);

    try {
      // Intentar parsear el JSON
      const parsed = JSON.parse(response.content);
      if (Array.isArray(parsed)) {
        return parsed.slice(0, 7);
      }
    } catch {
      // Si no es JSON válido, dividir por líneas
      return response.content
        .split('\n')
        .filter(line => line.trim().length > 0)
        .slice(0, 7);
    }

    return [];
  }

  /**
   * Genera etiquetas/tags para el contenido
   */
  async generateTags(text: string, userId?: string | null): Promise<string[]> {
    const messages: ChatMessage[] = [
      {
        role: 'system',
        content: await settingsService.get('ai.prompt.tags', `Eres un experto en categorización de contenido.
Genera etiquetas relevantes para clasificar el contenido.
Responde SOLO con un JSON array de strings, máximo 5 tags.
Los tags deben ser palabras simples en español, sin #.
Ejemplo: ["tecnología", "programación", "IA"]`)
      },
      {
        role: 'user',
        content: `Genera tags para:\n\n${text.slice(0, 5000)}`
      }
    ];

    const response = await this.chatForUserMode(messages, userId);

    try {
      const parsed = JSON.parse(response.content);
      if (Array.isArray(parsed)) {
        return parsed.slice(0, 5).map(tag => tag.toLowerCase().trim());
      }
    } catch {
      return response.content
        .split(/[,\n]/)
        .map(t => t.replace(/[#"'\[\]]/g, '').trim().toLowerCase())
        .filter(t => t.length > 0)
        .slice(0, 5);
    }

    return [];
  }

  /**
   * Analiza el sentimiento del texto
   */
  async analyzeSentiment(text: string, userId?: string | null): Promise<'positive' | 'negative' | 'neutral'> {
    const messages: ChatMessage[] = [
      {
        role: 'system',
        content: await settingsService.get('ai.prompt.sentiment', `Analiza el sentimiento general del texto.
Responde SOLO con una de estas palabras: positive, negative, neutral`)
      },
      {
        role: 'user',
        content: text.slice(0, 3000)
      }
    ];

    const response = await this.chatForUserMode(messages, userId);
    const sentiment = response.content.toLowerCase().trim();

    if (sentiment.includes('positive')) return 'positive';
    if (sentiment.includes('negative')) return 'negative';
    return 'neutral';
  }

  /**
   * Obtiene estadísticas de los proveedores
   */
  getProviderStats() {
    return this.providers.map(p => ({
      name: p.name,
      model: p.model,
      isAvailable: p.isAvailable,
      lastError: p.lastError,
    }));
  }
}

// Singleton
export const aiClient = new AIClient();
