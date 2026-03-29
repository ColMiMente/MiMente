/**
 * Worker Client Service
 * Maneja la comunicación con el Worker de Python
 */
import type { WorkerTranscribeResponse } from '../domain/entities';

interface WorkerVideoInfo {
  id: string;
  title: string;
  duration: number;
  channel: string;
  upload_date?: string;
  thumbnail?: string;
}

interface WorkerHealthResponse {
  status: string;
  service: string;
  whisper_loaded: boolean;
  whisper_model: string;
}

export class WorkerRequestError extends Error {
  constructor(public readonly statusCode: number, message: string) {
    super(message);
    this.name = 'WorkerRequestError';
  }
}

export class WorkerClient {
  private baseUrls: string[];
  private activeBaseUrl: string | null = null;
  private lastKnownHealth: WorkerHealthResponse | null = null;
  private lastKnownHealthAt = 0;

  constructor() {
    const configuredUrl = process.env.WORKER_URL;
    const fallbackUrls = configuredUrl ? [] : ['http://localhost:8000'];

    this.baseUrls = [configuredUrl, ...fallbackUrls].filter((url): url is string => Boolean(url));
    this.baseUrls = [...new Set(this.baseUrls)];

    console.log(`🔧 Worker Client inicializado: ${this.baseUrls.join(', ')}`);
  }

  private async fetchWorker(path: string, init?: RequestInit, timeoutMs: number = 15000): Promise<Response> {
    const candidateUrls = this.activeBaseUrl
      ? [this.activeBaseUrl, ...this.baseUrls.filter(url => url !== this.activeBaseUrl)]
      : this.baseUrls;

    let lastError: unknown = null;

    for (const baseUrl of candidateUrls) {
      const timeoutController = new AbortController();
      const timeoutId = setTimeout(() => {
        timeoutController.abort(new Error(`Worker request timeout after ${timeoutMs}ms`));
      }, timeoutMs);

      const signal = init?.signal
        ? AbortSignal.any([init.signal, timeoutController.signal])
        : timeoutController.signal;

      try {
        const response = await fetch(`${baseUrl}${path}`, {
          ...init,
          signal,
        });
        this.activeBaseUrl = baseUrl;
        return response;
      } catch (error) {
        lastError = error;
      } finally {
        clearTimeout(timeoutId);
      }
    }

    throw lastError instanceof Error ? lastError : new Error('Worker unavailable');
  }

  /**
   * Verifica el estado del Worker
   */
  async healthCheck(): Promise<WorkerHealthResponse> {
    try {
      const response = await this.fetchWorker('/health', undefined, 8000);

      if (!response.ok) {
        throw new Error(`Worker health check failed: ${response.status}`);
      }

      const payload = await response.json();
      this.lastKnownHealth = payload;
      this.lastKnownHealthAt = Date.now();
      return payload;
    } catch (error) {
      if (this.lastKnownHealth && (Date.now() - this.lastKnownHealthAt) < 60000) {
        return this.lastKnownHealth;
      }
      console.error('Error en Worker health check:', error);
      throw error;
    }
  }

  /**
   * Obtiene información de un video sin descargarlo
   */
  async getVideoInfo(url: string): Promise<WorkerVideoInfo> {
    try {
      const response = await this.fetchWorker('/video/info', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url }),
      }, 20000);

      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new WorkerRequestError(response.status, error.detail || `Error obteniendo info: ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Error obteniendo video info:', error);
      throw error;
    }
  }

  /**
   * Transcribe un video/audio de YouTube
   */
  async transcribe(
    url: string,
    options?: {
      language?: string;
      includeTimestamps?: boolean;
    }
  ): Promise<WorkerTranscribeResponse> {
    console.log(`📥 Iniciando transcripción: ${url}`);

    try {
      // Configurar un timeout largo (1 hora) para videos largos
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3600000); // 1 hora

      const response = await this.fetchWorker('/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url,
          platform: 'youtube',
          language: options?.language || null,
          include_timestamps: options?.includeTimestamps ?? true,
        }),
        signal: controller.signal, // Añadimos la señal de abortar
      }, 3600000).finally(() => clearTimeout(timeoutId)); // Limpiamos el timeout al terminar

      if (!response.ok) {
        let errorMessage = `Error en transcripción: ${response.status} ${response.statusText}`;
        try {
          const error = await response.json();
          if (error.detail) errorMessage = error.detail;
        } catch (e) {
          // Si falla el parseo JSON (ej. HTML 500), usamos el texto del status
          const text = await response.text();
          console.error('Raw error response:', text.slice(0, 200));
        }
        throw new WorkerRequestError(response.status, errorMessage);
      }

      const data = await response.json();

      console.log(`✅ Transcripción completada: ${data.word_count} palabras en ${data.processing_time}s`);

      // Mapear a la interfaz esperada
      return {
        success: data.success,
        text: data.text,
        segments: data.segments,
        language: data.language,
        duration: data.duration,
        wordCount: data.word_count,
        videoInfo: {
          id: data.video_info.id,
          title: data.video_info.title,
          duration: data.video_info.duration,
          channel: data.video_info.channel,
        },
        processingTime: data.processing_time,
        method: data.method,
      };

    } catch (error) {
      console.error('Error en transcripción:', error);
      throw error;
    }
  }

  /**
   * Pre-carga el modelo de Whisper en el Worker
   */
  async preloadModel(modelName?: string): Promise<{ status: string; message: string }> {
    try {
      const response = await this.fetchWorker('/model/load', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model_name: modelName }),
      }, 120000);

      if (!response.ok) {
        throw new Error(`Error cargando modelo: ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Error pre-cargando modelo:', error);
      throw error;
    }
  }

  /**
   * Verifica si una URL es soportada
   */
  isYoutubeUrl(url: string): boolean {
    const patterns = [
      'youtube.com/watch',
      'youtu.be/',
      'youtube.com/shorts/',
      'youtube.com/live/'
    ];
    return patterns.some(p => url.includes(p));
  }

  detectPlatform(url: string): 'youtube' | null {
    if (this.isYoutubeUrl(url)) return 'youtube';
    return null;
  }
}

// Singleton
export const workerClient = new WorkerClient();
