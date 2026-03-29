/**
 * Job Processor Service
 * Procesa jobs de video en segundo plano
 */

import { supabaseService } from '../infrastructure/supabase-client';
import { workerClient } from '../infrastructure/worker-client';
import { aiClient } from '../infrastructure/ai-client';
import { userNotionService } from '../infrastructure/user-notion-client';
import { userGeminiService } from '../infrastructure/user-gemini-service';
import { freeAiDailyQuotaService } from './free-ai-daily-quota-service';
import { enforceSummaryFlashIfConfigured } from './summary-format-service';
import { settingsService } from './settings-service';
import { researchSourcesService } from './research-sources-service';
import type { ProcessingJob, CreateJobInput, UpdateJobInput, SaveJobToNotionInput } from '../domain/processing-job';

const POLL_INTERVAL = 5000; // 5 segundos
const MAX_RETRIES = 3;
const WORKER_ID = `worker-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
const ACTIVE_JOB_STATUSES = ['pending', 'downloading', 'transcribing', 'summarizing'];
const REUSABLE_JOB_STATUSES = ['ready', 'saved'];

// Helper para obtener el cliente admin
function getSupabase() {
  const client = supabaseService.getAdminClient();
  if (!client) {
    throw new Error('Supabase Admin no está configurado');
  }
  return client;
}

class JobProcessor {
  private isRunning = false;
  private intervalId: ReturnType<typeof setInterval> | null = null;

  private async getQuotaDeferredMessage(userId: string): Promise<string | null> {
    const providerMode = await settingsService.getEffectiveSetting<string>(userId, 'ai.provider.mode', 'free');
    if (providerMode !== 'free') {
      return null;
    }

    const quota = await freeAiDailyQuotaService.getStatus(userId);
    if (!quota.enforced || quota.remaining > 0) {
      return null;
    }

    const resetAt = new Date(quota.resetAt).toLocaleString('es-ES', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
    });

    return `En cola por cuota diaria agotada. Se procesara automaticamente tras el reinicio (${resetAt}) o al cambiar a Gemini.`;
  }

  private normalizeJobUrl(url: string): string {
    try {
      const parsedUrl = new URL(url);
      const hostname = parsedUrl.hostname.replace(/^www\./, '');

      if (hostname === 'youtu.be') {
        const videoId = parsedUrl.pathname.slice(1);
        return videoId ? `https://youtube.com/watch?v=${videoId}` : url;
      }

      if (hostname.endsWith('youtube.com')) {
        if (parsedUrl.pathname === '/watch') {
          const videoId = parsedUrl.searchParams.get('v');
          return videoId ? `https://youtube.com/watch?v=${videoId}` : url;
        }

        if (parsedUrl.pathname.startsWith('/shorts/')) {
          const videoId = parsedUrl.pathname.split('/shorts/')[1];
          return videoId ? `https://youtube.com/watch?v=${videoId}` : url;
        }

        if (parsedUrl.pathname.startsWith('/live/')) {
          const videoId = parsedUrl.pathname.split('/live/')[1];
          return videoId ? `https://youtube.com/watch?v=${videoId}` : url;
        }
      }

      return url;
    } catch {
      return url;
    }
  }

  private isResearchUrl(url: string): boolean {
    return url.startsWith('research://');
  }

  private encodeResearchUrl(topic: string): string {
    const encoded = encodeURIComponent(topic.trim().toLowerCase());
    return `research://topic/${encoded}`;
  }

  private decodeResearchTopic(job: ProcessingJob): string {
    if (!this.isResearchUrl(job.url)) {
      return '';
    }

    const prefix = 'research://topic/';
    if (job.url.startsWith(prefix)) {
      try {
        return decodeURIComponent(job.url.slice(prefix.length));
      } catch {
        return job.video_title || 'Tema de investigacion';
      }
    }

    return job.video_title || 'Tema de investigacion';
  }

  private async getJobsByNormalizedUrl(userId: string, url: string): Promise<ProcessingJob[]> {
    const supabase = getSupabase();
    const normalizedUrl = this.normalizeJobUrl(url);

    const { data, error } = await supabase
      .from('processing_jobs')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(100);

    if (error) {
      throw new Error(`Error buscando jobs duplicados: ${error.message}`);
    }

    return ((data || []) as ProcessingJob[]).filter(job => this.normalizeJobUrl(job.url) === normalizedUrl);
  }

  private async cloneReusableJob(sourceJob: ProcessingJob, input: CreateJobInput): Promise<ProcessingJob> {
    const supabase = getSupabase();

    const clonedJob = {
      user_id: input.user_id,
      url: input.url,
      custom_prompt: input.custom_prompt,
      status: sourceJob.status,
      progress: 100,
      current_step: sourceJob.current_step || (sourceJob.status === 'saved' ? 'Procesamiento reutilizado' : 'Procesamiento completado'),
      error_message: null,
      video_title: sourceJob.video_title,
      video_thumbnail: sourceJob.video_thumbnail,
      video_duration: sourceJob.video_duration,
      transcription: sourceJob.transcription,
      summary_markdown: sourceJob.summary_markdown,
      key_points: sourceJob.key_points,
      ai_tags: sourceJob.ai_tags,
      notion_page_id: sourceJob.notion_page_id,
      category_id: sourceJob.category_id,
      draft_categories: sourceJob.draft_categories,
      started_at: new Date().toISOString(),
      completed_at: sourceJob.completed_at || new Date().toISOString(),
      saved_at: sourceJob.status === 'saved' ? (sourceJob.saved_at || new Date().toISOString()) : null,
      retry_count: 0,
      worker_id: sourceJob.worker_id,
    };

    const { data, error } = await supabase
      .from('processing_jobs')
      .insert(clonedJob)
      .select()
      .single();

    if (error) {
      throw new Error(`Error reutilizando job existente: ${error.message}`);
    }

    console.log(`♻️ [JobProcessor] Job reutilizado desde ${sourceJob.id}: ${data.id}`);
    return data as ProcessingJob;
  }

  /**
   * Inicia el procesador en segundo plano
   */
  start(): void {
    if (this.isRunning) {
      console.log('⚠️ [JobProcessor] Ya está ejecutándose');
      return;
    }

    if (!supabaseService.isAdminReady()) {
      console.warn('⚠️ [JobProcessor] Supabase Admin no configurado, no se iniciará el procesador');
      return;
    }

    this.isRunning = true;
    console.log(`🚀 [JobProcessor] Iniciado (Worker ID: ${WORKER_ID})`);

    // Ejecutar inmediatamente y luego cada POLL_INTERVAL
    this.tick();
    this.intervalId = setInterval(() => this.tick(), POLL_INTERVAL);
  }

  /**
   * Detiene el procesador
   */
  stop(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    this.isRunning = false;
    console.log('🛑 [JobProcessor] Detenido');
  }

  private tickCount = 0;

  /**
   * Un ciclo de procesamiento
   */
  private async tick(): Promise<void> {
    if (!this.isRunning) return;

    this.tickCount++;

    // Debug: Log heartbeat every 12 ticks (~1 minute)
    if (this.tickCount % 12 === 0) {
      console.log(`[JobProcessor] Polling... (Worker: ${WORKER_ID})`);
    }

    try {
      const job = await this.getNextPendingJob();
      if (job) {
        console.log(`📋 [JobProcessor] JOB ENCONTRADO: ${job.id} (Status: ${job.status}). Procesando...`);
        await this.processJob(job);
      }
    } catch (error) {
      console.error('❌ [JobProcessor] Error en tick:', error);
    }
  }

  /**
   * Obtiene el siguiente job pendiente (Lógica manual sin RPC para mayor fiabilidad)
   */
  private async getNextPendingJob(): Promise<ProcessingJob | null> {
    try {
      const supabase = getSupabase();

      // 1. Buscar jobs pendientes (batch) para no bloquear toda la cola por un usuario sin cuota
      const { data: candidates, error: findError } = await supabase
        .from('processing_jobs')
        .select('id,user_id')
        .eq('status', 'pending')
        .order('created_at', { ascending: true })
        .limit(20);

      if (findError) {
        console.error('❌ [JobProcessor] Error buscando candidates:', findError);
        return null;
      }

      if (!candidates || candidates.length === 0) {
        return null; // No hay trabajo
      }

      const deferredByUser = new Map<string, string>();
      let selectedJobId: string | null = null;

      for (const candidate of candidates) {
        const userId = String(candidate.user_id);
        if (!deferredByUser.has(userId)) {
          const deferredMessage = await this.getQuotaDeferredMessage(userId);
          deferredByUser.set(userId, deferredMessage || '');
        }

        const deferredMessage = deferredByUser.get(userId) || '';

        if (deferredMessage) {
          await supabase
            .from('processing_jobs')
            .update({
              progress: 0,
              current_step: deferredMessage,
              error_message: null,
            })
            .eq('id', candidate.id)
            .eq('status', 'pending');
          continue;
        }

        selectedJobId = candidate.id;
        break;
      }

      if (!selectedJobId) {
        return null;
      }

      // 2. Intentar bloquearlo atómicamente
      const { data: lockedJob, error: lockError } = await supabase
        .from('processing_jobs')
        .update({
          status: 'downloading', // Valid status for constraint
          worker_id: WORKER_ID,
          started_at: new Date().toISOString()
        })
        .eq('id', selectedJobId)
        .eq('status', 'pending') // Optimistic locking: asegurar que sigue pending
        .select()
        .single();

      if (lockError) {
        // Puede fallar si otro worker lo tomó entre el paso 1 y 2 (raro pero posible)
        console.warn(`⚠️ [JobProcessor] No se pudo bloquear job ${selectedJobId}:`, lockError.message);
        return null;
      }

      return lockedJob as ProcessingJob;
    } catch (error) {
      console.error('❌ [JobProcessor] Error en getNextPendingJob:', error);
      return null;
    }
  }

  /**
   * Procesa un job completo
   */
  private async processJob(job: ProcessingJob): Promise<void> {
    const supabase = getSupabase();

    try {
      if (this.isResearchUrl(job.url)) {
        await this.processResearchJob(job);
        return;
      }

      // Paso 1: Descargar y transcribir
      await this.updateJob(job.id, {
        status: 'downloading',
        progress: 10,
        current_step: 'Preparando procesamiento del video...'
      });

      // Obtener info del video primero
      try {
        const videoInfo = await workerClient.getVideoInfo(job.url);
        if (videoInfo) {
          await this.updateJob(job.id, {
            video_title: videoInfo.title,
            video_thumbnail: videoInfo.thumbnail || undefined,
            video_duration: videoInfo.duration,
            progress: 20
          });
        }
      } catch (infoError) {
        console.warn('⚠️ [JobProcessor] No se pudo obtener info del video:', infoError);
      }

      // Transcribir
      await this.updateJob(job.id, {
        status: 'transcribing',
        progress: 30,
        current_step: 'Obteniendo transcripción del contenido...'
      });

      const transcription = await workerClient.transcribe(job.url);

      const methodText = transcription.method?.includes('youtube-native')
        ? 'Transcripción obtenida de YouTube (Nativa)'
        : 'Transcripción generada con Whisper';

      console.log(`✅ [JobProcessor] Transcripción completada (${methodText})`);

      await this.updateJob(job.id, {
        transcription: transcription.text,
        progress: 50,
        current_step: `${methodText} completada`
      });

      // Paso 2: Generar resumen
      await this.updateJob(job.id, {
        status: 'summarizing',
        progress: 60,
        current_step: 'Generando resumen con IA...'
      });

      // Generar resumen (con streaming interno)
      let summary = '';
      const summaryStream = aiClient.streamSummarizeForUser(job.user_id, transcription.text, job.custom_prompt);
      for await (const token of summaryStream) {
        if (token.type === 'error') {
          throw new Error(token.error || 'Error generando resumen con IA');
        }

        if (token.type === 'token' && token.content) {
          summary += token.content;
        }
      }

      if (!summary.trim()) {
        throw new Error('La IA no devolvió un resumen válido');
      }

      summary = await enforceSummaryFlashIfConfigured(job.user_id, summary);

      await this.updateJob(job.id, {
        summary_markdown: summary,
        progress: 75,
        current_step: 'Resumen generado'
      });

      // Paso 3: Generar puntos clave
      await this.updateJob(job.id, {
        progress: 80,
        current_step: 'Extrayendo puntos clave...'
      });

      const keyPoints = await aiClient.extractKeyPoints(transcription.text, job.user_id);

      await this.updateJob(job.id, {
        key_points: keyPoints,
        progress: 90,
        current_step: 'Generando etiquetas...'
      });

      // Paso 4: Generar tags
      const tags = await aiClient.generateTags(transcription.text, job.user_id);

      // Paso 5: Marcar como listo (actualizar directamente para incluir completed_at)
      await supabase
        .from('processing_jobs')
        .update({
          ai_tags: tags,
          status: 'ready',
          progress: 100,
          current_step: 'Procesamiento completado',
          completed_at: new Date().toISOString()
        })
        .eq('id', job.id);

      console.log(`✅ [JobProcessor] Job completado: ${job.id}`);

    } catch (error) {
      console.error(`❌ [JobProcessor] Error procesando job ${job.id}:`, error);

      const newRetryCount = (job.retry_count || 0) + 1;
      const shouldRetry = newRetryCount < MAX_RETRIES;

      // Actualizar job con error
      await supabase
        .from('processing_jobs')
        .update({
          status: shouldRetry ? 'pending' : 'failed',
          error_message: String(error),
          progress: 0,
          current_step: shouldRetry
            ? `Reintentando (${newRetryCount}/${MAX_RETRIES})...`
            : 'Procesamiento fallido',
          retry_count: newRetryCount
        })
        .eq('id', job.id);
    }
  }

  private async processResearchJob(job: ProcessingJob): Promise<void> {
    const supabase = getSupabase();
    const researchTopic = this.decodeResearchTopic(job);

    if (!researchTopic) {
      throw new Error('No se pudo determinar el tema de investigacion');
    }

    await this.updateJob(job.id, {
      status: 'summarizing',
      progress: 10,
      current_step: 'Investigando fuentes documentales...',
      video_title: `Investigacion: ${researchTopic}`,
    });

    const context = await researchSourcesService.collect(researchTopic);
    if (!context.sources.length || !context.compiledText.trim()) {
      throw new Error('No se encontraron fuentes suficientes para este tema');
    }

    await this.updateJob(job.id, {
      transcription: context.compiledText,
      progress: 40,
      current_step: `Fuentes recopiladas (${context.sources.length})`,
    });

    let summary = '';
    let providerUsed: string | null = null;
    const summaryStream = aiClient.streamResearchSummaryForUser(
      job.user_id,
      researchTopic,
      context.compiledText,
      job.custom_prompt,
    );

    for await (const token of summaryStream) {
      if (token.type === 'error') {
        throw new Error(token.error || 'Error generando resumen de investigacion');
      }

      if (token.type === 'token' && token.content) {
        summary += token.content;
      }

      if (token.type === 'done' && token.provider) {
        providerUsed = token.provider;
      }
    }

    if (!summary.trim()) {
      throw new Error('La IA no devolvio un resumen de investigacion valido');
    }

    await this.updateJob(job.id, {
      summary_markdown: summary,
      progress: 70,
      current_step: 'Resumen de investigacion generado',
    });

    const keyPoints = await aiClient.extractKeyPoints(summary, job.user_id);
    const tags = await aiClient.generateTags(`${researchTopic}\n\n${summary}`, job.user_id);

    const modelUsed = await this.resolveModelLabelForProvider(job.user_id, providerUsed);

    await supabase
      .from('processing_jobs')
      .update({
        key_points: keyPoints,
        ai_tags: tags,
        status: 'ready',
        progress: 100,
        current_step: modelUsed
          ? `Investigacion completada · Modelo IA: ${modelUsed}`
          : 'Investigacion completada',
        completed_at: new Date().toISOString(),
      })
      .eq('id', job.id);
  }

  private async resolveModelLabelForProvider(userId: string, providerUsed: string | null): Promise<string | null> {
    if (!providerUsed) {
      return null;
    }

    if (providerUsed === 'groq') {
      return 'llama-3.3-70b-versatile';
    }

    if (providerUsed === 'cerebras') {
      return 'llama3.1-8b';
    }

    if (providerUsed === 'openai') {
      return 'gpt-4o-mini';
    }

    if (providerUsed === 'gemini') {
      return 'gemini-3.1-flash-lite-preview';
    }

    if (providerUsed === 'gemini-user') {
      const geminiConfig = await userGeminiService.getGeminiConfigForUser(userId);
      return geminiConfig?.model || 'gemini-user';
    }

    return providerUsed;
  }

  /**
   * Actualiza un job en la base de datos
   */
  private async updateJob(jobId: string, updates: UpdateJobInput): Promise<void> {
    try {
      const supabase = getSupabase();
      const { error } = await supabase
        .from('processing_jobs')
        .update(updates)
        .eq('id', jobId);

      if (error) {
        console.error(`❌ [JobProcessor] Error actualizando job ${jobId}:`, error);
      }
    } catch (error) {
      console.error(`❌ [JobProcessor] Error en updateJob:`, error);
    }
  }

  // ============ Métodos públicos para la API ============

  /**
   * Crea un nuevo job en la cola
   */
  async createJob(input: CreateJobInput): Promise<ProcessingJob> {
    if (input.source_type === 'research') {
      return this.createResearchJob({
        user_id: input.user_id,
        topic: input.research_topic || input.url,
        custom_prompt: input.custom_prompt,
      });
    }

    const supabase = getSupabase();

    const matchingJobs = await this.getJobsByNormalizedUrl(input.user_id, input.url);
    const activeDuplicate = matchingJobs.find(job => ACTIVE_JOB_STATUSES.includes(job.status));

    if (activeDuplicate) {
      console.log(`♻️ [JobProcessor] Job activo reutilizado: ${activeDuplicate.id}`);
      return activeDuplicate;
    }

    const reusableDuplicate = matchingJobs.find(job =>
      REUSABLE_JOB_STATUSES.includes(job.status)
      && Boolean(job.transcription)
      && Boolean(job.summary_markdown)
    );

    if (reusableDuplicate) {
      return this.cloneReusableJob(reusableDuplicate, input);
    }

    const { data, error } = await supabase
      .from('processing_jobs')
      .insert({
        user_id: input.user_id,
        url: input.url,
        custom_prompt: input.custom_prompt,
        status: 'pending',
        progress: 0,
        current_step: 'En cola, esperando procesamiento...'
      })
      .select()
      .single();

    if (error) {
      throw new Error(`Error creando job: ${error.message}`);
    }

    console.log(`📝 [JobProcessor] Nuevo job creado: ${data.id}`);
    return data as ProcessingJob;
  }

  async createResearchJob(input: { user_id: string; topic: string; custom_prompt?: string }): Promise<ProcessingJob> {
    const supabase = getSupabase();
    const cleanTopic = input.topic.trim();

    if (!cleanTopic) {
      throw new Error('El tema de investigacion es obligatorio');
    }

    const { data, error } = await supabase
      .from('processing_jobs')
      .insert({
        user_id: input.user_id,
        url: this.encodeResearchUrl(cleanTopic),
        custom_prompt: input.custom_prompt,
        status: 'pending',
        progress: 0,
        current_step: 'En cola para investigacion documental...',
        video_title: `Investigacion: ${cleanTopic}`,
      })
      .select()
      .single();

    if (error) {
      throw new Error(`Error creando job de investigacion: ${error.message}`);
    }

    console.log(`🧪 [JobProcessor] Nuevo job de investigacion creado: ${data.id}`);
    return data as ProcessingJob;
  }

  /**
   * Obtiene todos los jobs de un usuario
   */
  async getJobsByUser(userId: string, limit = 50): Promise<ProcessingJob[]> {
    const supabase = getSupabase();

    const { data, error } = await supabase
      .from('processing_jobs')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) {
      throw new Error(`Error obteniendo jobs: ${error.message}`);
    }

    return (data || []) as ProcessingJob[];
  }

  /**
   * Obtiene un job por ID
   */
  async getJobById(jobId: string): Promise<ProcessingJob | null> {
    const supabase = getSupabase();

    const { data, error } = await supabase
      .from('processing_jobs')
      .select('*')
      .eq('id', jobId)
      .single();

    if (error) {
      if (error.code === 'PGRST116') return null; // No encontrado
      throw new Error(`Error obteniendo job: ${error.message}`);
    }

    return data as ProcessingJob;
  }

  /**
   * Elimina un job
   */
  async deleteJob(jobId: string): Promise<void> {
    const supabase = getSupabase();

    const { error } = await supabase
      .from('processing_jobs')
      .delete()
      .eq('id', jobId);

    if (error) {
      throw new Error(`Error eliminando job: ${error.message}`);
    }

    console.log(`🗑️ [JobProcessor] Job eliminado: ${jobId}`);
  }

  /**
   * Reintenta un job fallido
   */
  async retryJob(jobId: string): Promise<ProcessingJob> {
    const supabase = getSupabase();

    const { data, error } = await supabase
      .from('processing_jobs')
      .update({
        status: 'pending',
        progress: 0,
        current_step: 'En cola para reintentar...',
        error_message: null,
        started_at: null,
        completed_at: null
      })
      .eq('id', jobId)
      .select()
      .single();

    if (error) {
      throw new Error(`Error reintentando job: ${error.message}`);
    }

    console.log(`🔄 [JobProcessor] Job reencolado: ${jobId}`);
    return data as ProcessingJob;
  }

  /**
   * Resetea todos los jobs atascados (Emergency Reset)
   * Marca como fallidos todos los jobs que no estén en estado terminal (ready, saved, failed)
   */
  async resetStuckJobs(userId: string): Promise<number> {
    const supabase = getSupabase();

    // Estados que consideramos "en proceso" o "atascados"
    const processingStatuses = ['pending', 'downloading', 'transcribing', 'summarizing'];

    // 1. Obtener jobs afectados para loguear
    const { data: stuckJobs } = await supabase
      .from('processing_jobs')
      .select('id')
      .eq('user_id', userId)
      .in('status', processingStatuses);

    if (!stuckJobs || stuckJobs.length === 0) return 0;

    console.log(`🛑 [JobProcessor] Reseteando ${stuckJobs.length} jobs atascados para usuario ${userId}`);

    // 2. Actualizar a 'failed'
    const { error, count } = await supabase
      .from('processing_jobs')
      .update({
        status: 'failed',
        error_message: 'Proceso detenido manualmente por el usuario.',
        current_step: 'Detenido manualmente',
        progress: 0,
        worker_id: null
      })
      .eq('user_id', userId)
      .in('status', processingStatuses)
      .select('id', { count: 'exact' });

    if (error) {
      throw new Error(`Error reseteando jobs: ${error.message}`);
    }

    return count || 0;
  }

  /**
   * Actualiza el borrador de un job (sin guardar en Notion)
   */
  async updateJobDraft(jobId: string, updates: {
    video_title?: string;
    summary_markdown?: string;
    draft_categories?: string[];
    ai_tags?: string[];
  }): Promise<ProcessingJob> {
    const supabase = getSupabase();

    // Preparar los campos a actualizar (solo los que vienen definidos)
    const updateData: Record<string, any> = {};

    if (updates.video_title !== undefined) {
      updateData.video_title = updates.video_title;
    }
    if (updates.summary_markdown !== undefined) {
      updateData.summary_markdown = updates.summary_markdown;
    }
    if (updates.draft_categories !== undefined) {
      // Guardamos las categorías en un campo JSON temporal
      updateData.draft_categories = updates.draft_categories;
    }
    if (updates.ai_tags !== undefined) {
      updateData.ai_tags = updates.ai_tags;
    }

    const { data, error } = await supabase
      .from('processing_jobs')
      .update(updateData)
      .eq('id', jobId)
      .select()
      .single();

    if (error) {
      throw new Error(`Error guardando borrador: ${error.message}`);
    }

    console.log(`📝 [JobProcessor] Borrador guardado: ${jobId}`);
    return data as ProcessingJob;
  }

  /**
   * Guarda un job en Notion y lo marca como saved
   */
  async saveJobToNotion(
    jobId: string,
    input: SaveJobToNotionInput,
    notionClientInstance?: any
  ): Promise<{ notionPageId: string }> {
    const job = await this.getJobById(jobId);
    if (!job) {
      throw new Error('Job no encontrado');
    }

    if (job.status !== 'ready') {
      throw new Error('El job no está listo para guardar');
    }

    const clientToUse = notionClientInstance
      || await userNotionService.getNotionClientInstanceForUser(job.user_id);

    if (!clientToUse) {
      throw new Error('No Notion integration configured for this user');
    }

    // Crear página en Notion
    const notionPageId = await clientToUse.createPageFromMarkdown({
      title: input.title,
      markdown: input.markdown,
      tags: input.tags,
      categoryNames: input.categoryNames,
      sourceUrl: job.url
    });

    // Marcar job como guardado
    const supabase = getSupabase();
    await supabase
      .from('processing_jobs')
      .update({
        status: 'saved',
        notion_page_id: notionPageId,
        saved_at: new Date().toISOString()
      })
      .eq('id', jobId);

    console.log(`💾 [JobProcessor] Job guardado en Notion: ${jobId} -> ${notionPageId}`);

    return { notionPageId };
  }

  /**
   * Obtiene estadísticas de jobs de un usuario
   */
  async getJobStats(userId: string): Promise<{
    total: number;
    pending: number;
    processing: number;
    ready: number;
    saved: number;
    failed: number;
  }> {
    const supabase = getSupabase();

    const { data, error } = await supabase
      .rpc('get_job_stats', { p_user_id: userId });

    if (error) {
      throw new Error(`Error obteniendo estadísticas: ${error.message}`);
    }

    const stats = data?.[0] || {};
    return {
      total: Number(stats.total_jobs) || 0,
      pending: Number(stats.pending_count) || 0,
      processing: Number(stats.processing_count) || 0,
      ready: Number(stats.ready_count) || 0,
      saved: Number(stats.saved_count) || 0,
      failed: Number(stats.failed_count) || 0
    };
  }

  /**
   * Verifica si el procesador está funcionando
   */
  isProcessorRunning(): boolean {
    return this.isRunning;
  }
}

// Singleton
export const jobProcessor = new JobProcessor();
