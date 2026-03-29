/**
 * Mi Mente Online API - Orquestador
 * Backend principal que conecta Worker, IA y Notion
 */
import { Elysia, t } from 'elysia';
import { cors } from '@elysiajs/cors';
import { workerClient } from './infrastructure/worker-client';
import { WorkerRequestError } from './infrastructure/worker-client';
import { aiClient } from './infrastructure/ai-client';
import { embeddingClient } from './infrastructure/embedding-client';
import { notionClient } from './infrastructure/notion-client';
import { notionReader, NotionReader } from './infrastructure/notion-reader';
import { supabaseService } from './infrastructure/supabase-client';
import { processUrlUseCase } from './application/process-url';
import { askBrainUseCase } from './application/ask-brain';
import { indexingJobQueue } from './application/indexing-job-queue';
import { notionIndexer } from './application/notion-indexer';
import { semanticSearch } from './application/semantic-search';
import { jobProcessor } from './application/job-processor';
import { enforceSummaryFlashIfConfigured } from './application/summary-format-service';
import { FreeAiDailyQuotaExceededError, freeAiDailyQuotaService } from './application/free-ai-daily-quota-service';
import { authMiddleware } from './infrastructure/auth-middleware';
import { userNotionService } from './infrastructure/user-notion-client';
import { userGeminiService } from './infrastructure/user-gemini-service';

const WORKER_URL = process.env.WORKER_URL || 'http://localhost:8000';
const HEALTHCHECK_TIMEOUT_MS = Number(process.env.HEALTHCHECK_TIMEOUT_MS || 10000);
const GUEST_USER_EMAIL = 'guest.demo@example.com';
const GUEST_USER_PASSWORD = 'GuestMode123!';
const GUEST_USER_FULL_NAME = 'Guest Mode';

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;

  const timeoutPromise = new Promise<T>((_, reject) => {
    timeoutId = setTimeout(() => reject(new Error(`${label} timeout after ${timeoutMs}ms`)), timeoutMs);
  });

  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }
  }) as Promise<T>;
}

function getJobEditorPath(jobId: string): string {
  return `/jobs/${jobId}`;
}

function getNotionPageTitleFromProperties(properties: Record<string, any> | undefined): string {
  if (!properties) {
    return 'Untitled';
  }

  for (const value of Object.values(properties)) {
    if (!value || typeof value !== 'object' || value.type !== 'title') {
      continue;
    }

    const title = Array.isArray(value.title)
      ? value.title.map((item: any) => item?.plain_text || '').join('').trim()
      : '';

    if (title) {
      return title;
    }
  }

  return 'Untitled';
}

function getNotionPageCategoriesFromProperties(properties: Record<string, any> | undefined): string[] {
  if (!properties) {
    return [];
  }

  const categoryKeys = ['categoria', 'categorias', 'category', 'categories'];

  for (const [key, value] of Object.entries(properties)) {
    if (!value || typeof value !== 'object' || value.type !== 'multi_select') {
      continue;
    }

    const normalizedKey = key
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    if (!categoryKeys.includes(normalizedKey)) {
      continue;
    }

    const categories = Array.isArray(value.multi_select)
      ? value.multi_select.map((entry: any) => entry?.name).filter((name: unknown): name is string => typeof name === 'string' && name.length > 0)
      : [];

    return categories;
  }

  return [];
}

async function getReaderForUser(userId: string): Promise<NotionReader> {
  const credentials = await userNotionService.getCredentials(userId);
  if (credentials) {
    return new NotionReader({
      apiKey: credentials.apiKey,
      databaseId: credentials.databaseId,
    });
  }

  return notionReader;
}

function normalizeNotionPageId(pageId: string): string {
  const sanitized = pageId.replace(/-/g, '');

  if (!/^[0-9a-fA-F]{32}$/.test(sanitized)) {
    return pageId;
  }

  return [
    sanitized.slice(0, 8),
    sanitized.slice(8, 12),
    sanitized.slice(12, 16),
    sanitized.slice(16, 20),
    sanitized.slice(20),
  ].join('-');
}

function buildCategoryTree<T extends { id: string; parent_id: string | null }>(categories: T[]) {
  const categoryMap = new Map<string, T & { children: Array<T & { children: any[] }> }>();
  const roots: Array<T & { children: Array<T & { children: any[] }> }> = [];

  categories.forEach((category) => {
    categoryMap.set(category.id, { ...category, children: [] });
  });

  categoryMap.forEach((category) => {
    if (category.parent_id && categoryMap.has(category.parent_id)) {
      categoryMap.get(category.parent_id)!.children.push(category);
      return;
    }

    roots.push(category);
  });

  return roots;
}

function extractNotionPageIdFromUrl(url?: string): string | null {
  if (!url) {
    return null;
  }

  const matches = url.match(/([0-9a-fA-F]{32}|[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})/g);
  const rawPageId = matches?.at(-1);

  return rawPageId ? normalizeNotionPageId(rawPageId) : null;
}

async function getJobIdsByNotionPageIds(userId: string, notionPageIds: Array<string | null | undefined>): Promise<Map<string, string>> {
  const client = supabaseService.getAdminClient();
  const normalizedPageIds = [...new Set(
    notionPageIds
      .filter((pageId): pageId is string => Boolean(pageId))
      .map(pageId => normalizeNotionPageId(pageId))
  )];

  if (!client || normalizedPageIds.length === 0) {
    return new Map();
  }

  const { data, error } = await client
    .from('processing_jobs')
    .select('id, notion_page_id, saved_at, created_at')
    .eq('user_id', userId)
    .in('notion_page_id', normalizedPageIds)
    .not('notion_page_id', 'is', null)
    .order('saved_at', { ascending: false, nullsFirst: false })
    .order('created_at', { ascending: false });

  if (error) {
    console.warn('⚠️ No se pudieron resolver jobs por notion_page_id:', error.message);
    return new Map();
  }

  const jobIdsByPageId = new Map<string, string>();

  for (const row of data || []) {
    const notionPageId = row.notion_page_id ? normalizeNotionPageId(row.notion_page_id) : null;

    if (!notionPageId || jobIdsByPageId.has(notionPageId)) {
      continue;
    }

    jobIdsByPageId.set(notionPageId, row.id);
  }

  return jobIdsByPageId;
}

async function attachJobLinksToSources<T extends { id: string; notionPageId?: string | null; notionUrl?: string; url?: string }>(
  userId: string | undefined,
  sources: T[]
): Promise<Array<T & { jobId?: string; jobHref?: string }>> {
  if (!userId || sources.length === 0) {
    return sources.map(source => ({ ...source }));
  }

  const jobIdsByPageId = await getJobIdsByNotionPageIds(
    userId,
    sources.map(source => source.notionPageId || extractNotionPageIdFromUrl(source.notionUrl || source.url) || source.id)
  );

  return sources.map(source => {
    const notionPageId = source.notionPageId
      || extractNotionPageIdFromUrl(source.notionUrl || source.url)
      || normalizeNotionPageId(source.id);
    const jobId = notionPageId ? jobIdsByPageId.get(notionPageId) : undefined;

    return {
      ...source,
      jobId,
      jobHref: jobId ? getJobEditorPath(jobId) : undefined,
    };
  });
}

async function buildSummaryFromStream(
  userId: string,
  sourceText: string,
  instruction?: string
): Promise<string> {
  const buildQuotaExceededError = async () => {
    const quota = await freeAiDailyQuotaService.getStatus(userId);
    return new FreeAiDailyQuotaExceededError({
      allowed: false,
      used: quota.used,
      remaining: quota.remaining,
      limit_value: quota.limit,
      reset_at: quota.resetAt,
    });
  };

  let summary = '';

  try {
    const summaryStream = aiClient.streamSummarizeForUser(userId, sourceText, instruction);
    for await (const token of summaryStream) {
      if (token.type === 'error') {
        const message = token.error || 'Error regenerando resumen con IA';
        if (message.includes('Daily free AI quota exceeded')) {
          throw await buildQuotaExceededError();
        }
        throw new Error(message);
      }

      if (token.type === 'token' && token.content) {
        summary += token.content;
      }
    }

    if (!summary.trim()) {
      throw new Error('La IA no devolvió un resumen válido');
    }
  } catch (error) {
    if (error instanceof FreeAiDailyQuotaExceededError) {
      throw error;
    }

    if (error instanceof Error && error.message.includes('Daily free AI quota exceeded')) {
      throw await buildQuotaExceededError();
    }

    throw error;
  }

  return enforceSummaryFlashIfConfigured(userId, summary);
}

const app = new Elysia()
  .use(cors())
  .use(authMiddleware)

  // ============ Health & Status ============

  .get('/', () => '🧠 Mi Mente Online API en linea')

  .get('/health', async () => {
    const [workerResult, notionWriterResult, notionReaderResult, supabaseResult] = await Promise.allSettled([
      withTimeout(workerClient.healthCheck(), HEALTHCHECK_TIMEOUT_MS, 'worker healthcheck'),
      withTimeout(notionClient.healthCheck(), HEALTHCHECK_TIMEOUT_MS, 'notion writer healthcheck'),
      withTimeout(notionReader.healthCheck(), HEALTHCHECK_TIMEOUT_MS, 'notion reader healthcheck'),
      withTimeout(supabaseService.healthCheck(), HEALTHCHECK_TIMEOUT_MS, 'supabase healthcheck'),
    ]);

    const workerHealth = workerResult.status === 'fulfilled'
      ? workerResult.value
      : {
          status: 'error',
          service: 'worker',
          whisper_loaded: false,
          whisper_model: 'Python',
          error: String(workerResult.reason),
        };

    const notionWriterHealth = notionWriterResult.status === 'fulfilled'
      ? notionWriterResult.value
      : { status: 'error', error: String(notionWriterResult.reason) };

    const notionReaderHealth = notionReaderResult.status === 'fulfilled'
      ? notionReaderResult.value
      : { status: 'error', error: String(notionReaderResult.reason) };

    const supabaseHealth = supabaseResult.status === 'fulfilled'
      ? supabaseResult.value
      : { status: 'error', error: String(supabaseResult.reason) };

    const aiProviders = aiClient.getProviderStats();
    const embeddingProviders = embeddingClient.getProviderStats();
    const indexerReady = notionIndexer.isReady();
    const semanticReady = semanticSearch.isReady();

    const dependencyStatuses = [
      workerHealth.status,
      notionWriterHealth.status,
      notionReaderHealth.status,
      supabaseHealth.status,
    ];

    const overallStatus = dependencyStatuses.every(status => status === 'connected' || status === 'ok')
      ? 'ok'
      : dependencyStatuses.some(status => status === 'connected' || status === 'ok')
        ? 'partial'
        : 'degraded';

    return {
      status: overallStatus,
      services: {
        worker: workerHealth,
        notion: {
          writer: notionWriterHealth,
          reader: notionReaderHealth,
        },
        supabase: supabaseHealth,
        ai: {
          providers: aiProviders,
          available: aiProviders.filter(p => p.isAvailable).length,
        },
        embeddings: {
          providers: embeddingProviders,
          available: embeddingProviders.filter(p => p.isAvailable).length,
        },
        phase6: {
          indexer: indexerReady ? 'ready' : 'not_configured',
          semanticSearch: semanticReady ? 'ready' : 'not_configured',
        }
      },
      timestamp: new Date().toISOString(),
    };
  })


  .post('/auth/register', async ({ body, set }) => {
    const { email, password, fullName } = body as {
      email?: string;
      password?: string;
      fullName?: string;
    };

    if (!email || !password) {
      set.status = 400;
      throw new Error('email and password are required');
    }

    if (password.length < 6) {
      set.status = 400;
      throw new Error('password must be at least 6 characters');
    }

    const admin = supabaseService.getAdminClient();
    if (!admin) {
      set.status = 503;
      throw new Error('Service unavailable');
    }

    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        full_name: fullName || null,
      },
    });

    if (error) {
      const message = error.message || 'Registration failed';
      const normalizedMessage = message.toLowerCase();

      if (normalizedMessage.includes('already') || normalizedMessage.includes('exists')) {
        set.status = 409;
      } else {
        set.status = 400;
      }

      throw new Error(message);
    }

    return {
      success: true,
      userId: data.user?.id ?? null,
    };
  }, {
    body: t.Object({
      email: t.String({ format: 'email' }),
      password: t.String({ minLength: 6 }),
      fullName: t.Optional(t.String({ minLength: 1, maxLength: 120 })),
    })
  })

  .post('/auth/guest/ensure', async ({ set }) => {
    const admin = supabaseService.getAdminClient();
    if (!admin) {
      set.status = 503;
      throw new Error('Service unavailable');
    }

    const { data, error } = await admin.auth.admin.createUser({
      email: GUEST_USER_EMAIL,
      password: GUEST_USER_PASSWORD,
      email_confirm: true,
      user_metadata: {
        full_name: GUEST_USER_FULL_NAME,
      },
    });

    let guestUserId: string | null = data.user?.id ?? null;

    if (error) {
      const message = error.message || 'Guest user ensure failed';
      const normalizedMessage = message.toLowerCase();
      const alreadyExists = normalizedMessage.includes('already') || normalizedMessage.includes('exists');

      if (!alreadyExists) {
        set.status = 400;
        throw new Error(message);
      }
    }

    if (guestUserId) {
      const { error: profileError } = await admin
        .from('profiles')
        .upsert({
          id: guestUserId,
          email: GUEST_USER_EMAIL,
          full_name: GUEST_USER_FULL_NAME,
        }, {
          onConflict: 'id',
          ignoreDuplicates: false,
        });

      if (profileError) {
        set.status = 500;
        throw new Error(profileError.message);
      }
    }

    return {
      success: true,
      email: GUEST_USER_EMAIL,
    };
  })

  // ============ DEBUG: Verificar Notion ============
  .get('/check-notion', async () => {
    try {
      const allPages = await notionReader.getAllPages(5); // Traer 5 páginas
      return {
        status: 'ok',
        count: allPages.length,
        pages: allPages.map(p => ({
          id: p.id,
          title: p.title,
          category: p.categories[0] || 'Sin categoría',
          contentLength: p.content.length
        }))
      };
    } catch (error) {
      return { status: 'error', message: String(error) };
    }
  })

  // ============ SETUP: Poblar Notion ============
  .post('/setup-notion', async () => {
    try {
      console.log('🌱 Iniciando población de Notion...');

      const examples = [
        {
          title: 'Introducción a React Hooks',
          summary: 'Guía básica sobre useState y useEffect para gestionar estado y efectos secundarios en componentes funcionales.',
          tags: ['React', 'Frontend', 'JavaScript'],
          sentiment: 'neutral',
          originalUrl: 'https://react.dev/reference/react',
          keyPoints: ['useState permite estado local', 'useEffect maneja ciclo de vida', 'Hooks solo en nivel superior'],
          category: 'Programación' // Categoría clave para el RAG
        },
        {
          title: 'Historia de la Inteligencia Artificial',
          summary: 'Resumen de los hitos más importantes de la IA, desde el Test de Turing hasta los LLMs modernos.',
          tags: ['IA', 'Historia', 'Tecnología'],
          sentiment: 'positive',
          originalUrl: 'https://en.wikipedia.org/wiki/History_of_artificial_intelligence',
          keyPoints: ['1950: Test de Turing', '2012: AlexNet y Deep Learning', '2022: ChatGPT y Generative AI'],
          category: 'Inteligencia Artificial'
        },
        {
          title: 'Receta de Pizza Casera',
          summary: 'Pasos para hacer una masa de pizza perfecta con fermentación lenta.',
          tags: ['Cocina', 'Recetas', 'Ocio'],
          sentiment: 'positive',
          originalUrl: 'https://ejemplo.com/pizza',
          keyPoints: ['Usar harina de fuerza', 'Fermentar 24h en nevera', 'Horno a máxima temperatura'],
          category: 'Ocio'
        }
      ];

      const results = [];

      for (const ex of examples) {
        // Usamos el notionClient existente para crear notas
        // Nota: notionClient.createNote no acepta 'category' explícitamente en la interfaz Note actual,
        // pero vamos a extenderlo o confiar en que 'Tags' sirva por ahora, 
        // AUNQUE para el RAG es mejor tener una propiedad 'Category' explícita.
        // Como createNote está hardcoded para ciertas propiedades, 
        // voy a usar el cliente raw aquí para asegurar la estructura IDEAL.

        // @ts-ignore - Acceso directo al cliente privado para setup
        const client = notionClient.client;
        // @ts-ignore
        const dbId = notionClient.databaseId;

        if (!client || !dbId) throw new Error('Notion no configurado en servidor');

        const response = await client.pages.create({
          parent: { database_id: dbId },
          icon: { type: 'emoji', emoji: '📚' },
          properties: {
            Title: { title: [{ text: { content: ex.title } }] },
            Category: { select: { name: ex.category } }, // CRUCIAL para el filtro
            Tags: { multi_select: ex.tags.map(t => ({ name: t })) },
            URL: { url: ex.originalUrl },
            Sentiment: { select: { name: ex.sentiment } },
            Date: { date: { start: new Date().toISOString() } }
          },
          children: [
            {
              object: 'block',
              type: 'heading_2',
              heading_2: { rich_text: [{ text: { content: 'Resumen' } }] }
            },
            {
              object: 'block',
              type: 'paragraph',
              paragraph: { rich_text: [{ text: { content: ex.summary } }] }
            },
            {
              object: 'block',
              type: 'heading_3',
              heading_3: { rich_text: [{ text: { content: 'Puntos Clave' } }] }
            },
            ...ex.keyPoints.map(point => ({
              object: 'block',
              type: 'bulleted_list_item',
              bulleted_list_item: { rich_text: [{ text: { content: point } }] }
            }))
          ]
        });

        results.push({ title: ex.title, id: response.id });
      }

      return {
        status: 'ok',
        message: 'Base de datos poblada con éxito',
        created: results,
        note: 'Se han creado propiedades: Category, Tags, URL, Sentiment, Date. Verifica en Notion.'
      };

    } catch (error) {
      console.error('Error poblando Notion:', error);
      return { status: 'error', message: String(error) };
    }
  })

  .post('/video/info', async ({ body }) => {
    const { url } = body as { url: string };

    if (!url) {
      throw new Error('URL es requerida');
    }

    const platform = workerClient.detectPlatform(url);
    if (!platform) {
      throw new Error('URL no soportada. Solo YouTube.');
    }

    const info = await workerClient.getVideoInfo(url);
    return {
      success: true,
      platform,
      info,
    };
  })

  // ============ Procesamiento Principal ============

  .post('/process', async ({ body, userId }) => {
    const { url, language, saveToNotion } = body as {
      url: string;
      language?: string;
      saveToNotion?: boolean;
    };

    if (!url) {
      throw new Error('URL es requerida');
    }

    console.log(`\n📥 Nueva solicitud de procesamiento: ${url}\n`);

    const result = await processUrlUseCase.execute({
      url,
      language,
      saveToNotion: saveToNotion !== false,
      userId,
    });

    return result;
  })

  // ============ Preview (Solo para previsualizar sin procesar) ============

  .post('/preview', async ({ body }) => {
    const { url } = body as { url: string };

    if (!url) {
      throw new Error('URL es requerida');
    }

    const preview = await processUrlUseCase.getPreview(url);
    return {
      success: true,
      preview,
    };
  })

  // ============ 📝 Fase 8: Nuevo Flujo con Preview/Edit/Save ============

  .get('/process/stream-preview', ({ query, userId }) => {
    const { url, customPrompt } = query as {
      url: string;
      customPrompt?: string;
    };

    const encoder = new TextEncoder();

    return new Response(new ReadableStream({
      async start(controller) {
        // Helper para enviar eventos SSE de forma segura
        const send = (data: any) => {
          try {
            const message = `data: ${JSON.stringify(data)}\n\n`;
            controller.enqueue(encoder.encode(message));
          } catch (e) {
            // Si el controlador está cerrado (cliente desconectado), lanzamos error para detener flujo
            console.warn('⚠️ Stream cerrado por el cliente.');
            throw new Error('STREAM_CLOSED');
          }
        };

        if (!url) {
          send({ type: 'error', error: 'URL es requerida' });
          controller.close();
          return;
        }

        console.log(`\n🌊 [Stream] Procesando: ${url}`);

        try {
          // 1. Downloading / Transcribing
          console.log('   [Step 1] Iniciando descarga/transcripción...');
          send({ type: 'status', step: 'downloading', progress: 10 });

          // Simular un poco de delay para UX
          await new Promise(r => setTimeout(r, 500));
          send({ type: 'status', step: 'transcribing', progress: 30 });

          // Heartbeat simpler: Send comments to keep connection alive
          const keepAlive = setInterval(() => {
            try {
              controller.enqueue(encoder.encode(': keep-alive\n\n'));
            } catch (e) {
              clearInterval(keepAlive);
            }
          }, 10000);

          let transcription;
          try {
            transcription = await workerClient.transcribe(url);
          } finally {
            clearInterval(keepAlive);
          }

          console.log('   [Step 1] Transcripción completada.');
          send({
            type: 'transcription',
            title: transcription.videoInfo?.title || 'Sin título',
            text: transcription.text.slice(0, 1000) // Preview parcial
          });

          // 2. Summarizing (Streaming)
          console.log('   [Step 2] Generando resumen...');
          send({ type: 'status', step: 'summarizing', progress: 60 });

          const stream = aiClient.streamSummarizeForUser(userId, transcription.text, customPrompt);
          let fullSummary = '';

          for await (const chunk of stream) {
            if (chunk.type === 'token' && chunk.content) {
              fullSummary += chunk.content;
              send({ type: 'token', content: chunk.content });
            } else if (chunk.type === 'error') {
              console.error('Error streaming summary:', chunk.error);
            }
          }

          // 3. Analysis (KeyPoints + Sentiment)
          console.log('   [Step 3] Analizando puntos clave...');
          send({ type: 'status', step: 'analyzing', progress: 90 });

          const [keyPoints, sentiment, generatedTags] = await Promise.all([
            aiClient.extractKeyPoints(transcription.text, userId),
            aiClient.analyzeSentiment(transcription.text, userId),
            aiClient.generateTags(transcription.text, userId),
          ]);

          // 4. Done
          console.log('   [Step 4] Todo listo.');
          send({
            type: 'result',
            summary: fullSummary,
            keyPoints,
            sentiment,
            originalUrl: url,
            title: transcription.videoInfo?.title,
            transcription: transcription.text,
            generatedTags
          });

          send({ type: 'done' });
          controller.close();

        } catch (error: any) {
          if (error.message === 'STREAM_CLOSED') {
            // Salida normal si el cliente cerró
            return;
          }
          console.error('\n❌ Error en stream:', error);
          const errorMessage = error instanceof Error ? error.message : String(error);
          try {
            // Intentar enviar error si aún es posible
            send({ type: 'error', error: errorMessage });
            controller.close();
          } catch { }
        }
      }
    }), {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive'
      }
    });
  })

  .post('/process/save', async ({ body, userId, set }) => {
    const { url, title, summary, keyPoints, markdown, tags, categoryName } = body as {
      url: string;
      title: string;
      summary?: string;
      keyPoints?: string[];
      markdown?: string;
      tags: string[];
      categoryName?: string;
    };

    if (!userId) { set.status = 401; throw new Error('Unauthorized'); }

    if (!url || !title) {
      throw new Error('URL y título son requeridos');
    }

    if (!summary && !markdown) {
      throw new Error('Se requiere summary o markdown');
    }

    console.log(`\n💾 [Save] Guardando en Notion: "${title}"`);

    if (!notionClient.isReady()) {
      throw new Error('Notion no está configurado');
    }

    let pageId: string | null;

    // Si hay Markdown, usar el nuevo método
    if (markdown) {
      pageId = await notionClient.createPageFromMarkdown({
        title,
        markdown,
        tags: tags || [],
        categoryNames: categoryName ? [categoryName] : [],
        sourceUrl: url,
      });
    } else {
      // Legacy: construir Markdown desde summary + keyPoints
      const legacyMarkdown = `## 📋 Resumen

${summary}

---

## 💡 Puntos Clave

${keyPoints?.map(p => `- ${p}`).join('\n') || ''}
`;
      pageId = await notionClient.createPageFromMarkdown({
        title,
        markdown: legacyMarkdown,
        tags: tags || [],
        categoryNames: categoryName ? [categoryName] : [],
        sourceUrl: url,
      });
    }

    if (!pageId) {
      throw new Error('Error creando página en Notion');
    }

    console.log(`   ✅ [Save] Página creada: ${pageId}`);

    return {
      success: true,
      notionPageId: pageId,
      title,
    };
  })

  // ============ 🏷️ Tags CRUD (Fase 8) ============

  .get('/tags', async ({ userId, set }) => {
    if (!userId) { set.status = 401; throw new Error('Unauthorized'); }

    const client = supabaseService.getAdminClient();
    if (!client) {
      throw new Error('Supabase no configurado');
    }

    const { data, error } = await client
      .from('tags')
      .select('*')
      .eq('user_id', userId)
      .order('name');

    if (error) {
      throw new Error(`Error obteniendo tags: ${error.message}`);
    }

    return {
      success: true,
      tags: data || [],
    };
  })

  .post('/tags', async ({ body, userId, set }) => {
    const { name, color } = body as {
      name: string;
      color?: string;
    };

    if (!userId) { set.status = 401; throw new Error('Unauthorized'); }
    if (!name) {
      throw new Error('name es requerido');
    }

    const client = supabaseService.getAdminClient();
    if (!client) {
      throw new Error('Supabase no configurado');
    }

    const { data, error } = await client
      .from('tags')
      .insert({
        user_id: userId,
        name: name.trim().toLowerCase(),
        color: color || '#8B5CF6',
      })
      .select()
      .single();

    if (error) {
      // Si es error de duplicado, devolver el existente
      if (error.code === '23505') {
        const { data: existing } = await client
          .from('tags')
          .select('*')
          .eq('user_id', userId)
          .eq('name', name.trim().toLowerCase())
          .single();

        return {
          success: true,
          tag: existing,
          existed: true,
        };
      }
      throw new Error(`Error creando tag: ${error.message}`);
    }

    return {
      success: true,
      tag: data,
      existed: false,
    };
  })

  .delete('/tags/:tagId', async ({ params, userId, set }) => {
    const { tagId } = params;

    if (!userId) { set.status = 401; throw new Error('Unauthorized'); }

    const client = supabaseService.getAdminClient();
    if (!client) {
      throw new Error('Supabase no configurado');
    }

    const { error } = await client
      .from('tags')
      .delete()
      .eq('id', tagId)
      .eq('user_id', userId);

    if (error) {
      throw new Error(`Error eliminando tag: ${error.message}`);
    }

    return {
      success: true,
    };
  })

  // ============ Notion ============

  .get('/notes', async ({ query }) => {
    const limit = parseInt(query.limit as string) || 10;

    if (!notionClient.isReady()) {
      return {
        success: false,
        error: 'Notion no está configurado',
        notes: [],
      };
    }

    const notes = await notionClient.listNotes(limit);
    return {
      success: true,
      count: notes.length,
      notes,
    };
  })

  // ============ AI Testing ============

  .post('/ai/test', async ({ body, userId }) => {
    const { text } = body as { text: string };

    if (!text) {
      throw new Error('Texto es requerido');
    }

    console.log('🧪 Probando IA...');

    const [summary, keyPoints, tags, sentiment] = await Promise.all([
      aiClient.summarizeForUser(userId, text),
      aiClient.extractKeyPoints(text, userId),
      aiClient.generateTags(text, userId),
      aiClient.analyzeSentiment(text, userId),
    ]);

    return {
      success: true,
      result: {
        summary,
        keyPoints,
        tags,
        sentiment,
      },
      providers: aiClient.getProviderStats(),
    };
  })

  // ============ Worker Control ============

  .get('/worker/health', async () => {
    try {
      const status = await workerClient.healthCheck();
      return {
        success: true,
        worker: status,
        message: 'Worker conectado correctamente'
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Worker no disponible',
        message: 'No se pudo conectar con el worker de Python'
      };
    }
  })

  .post('/worker/transcribe', async ({ body, set }) => {
    const { url, language } = body as { url: string; language?: string };

    if (!url) {
      throw new Error('URL es requerida');
    }

    console.log(`\n🎯 [Worker Transcribe] Solicitando transcripción: ${url}`);

    try {
      const result = await workerClient.transcribe(url, {
        language: language || undefined,
        includeTimestamps: true,
      });

      return {
        success: result.success,
        method: result.method,
        language: result.language,
        duration: result.duration,
        wordCount: result.wordCount,
        processingTime: result.processingTime,
        videoInfo: result.videoInfo,
        text: result.text,
        segmentsCount: result.segments?.length || 0,
        // Solo incluir primeros 5 segmentos para preview
        segmentsPreview: result.segments?.slice(0, 5) || [],
      };
    } catch (error) {
      if (error instanceof WorkerRequestError) {
        set.status = error.statusCode;
        return {
          success: false,
          error: error.message,
        };
      }

      throw error;
    }
  })

  .post('/worker/preload', async ({ set }) => {
    try {
      const health = await workerClient.healthCheck();
      if (health.whisper_loaded) {
        return {
          status: 'ok',
          message: `Modelo '${health.whisper_model}' ya estaba cargado`,
        };
      }
    } catch {
      // ignore and attempt preload trigger below
    }

    set.status = 202;
    void workerClient.preloadModel().catch((error) => {
      console.error('Error pre-cargando modelo en background:', error);
    });

    return {
      status: 'accepted',
      message: 'Preload iniciado en background',
    };
  })

  // ============ 🧠 RAG - Chat con tu Cerebro (Fase 5) ============

  .post('/ask', async ({ body, userId }) => {
    const { question, categoryId, categoryName, maxSources } = body as {
      question: string;
      categoryId?: string;
      categoryName?: string;
      maxSources?: number;
    };

    if (!question || question.trim().length === 0) {
      throw new Error('La pregunta es requerida');
    }

    console.log(`\n🎯 Nueva pregunta: "${question.slice(0, 100)}..."`);

    const result = await askBrainUseCase.execute({
      question,
      categoryId,
      categoryName,
      maxSources,
      userId,
    });

    return {
      success: true,
      ...result,
    };
  })

  .post('/ask/continue', async ({ body, userId }) => {
    const { question, history, categoryId } = body as {
      question: string;
      history: { role: 'user' | 'assistant'; content: string }[];
      categoryId?: string;
    };

    if (!question) {
      throw new Error('La pregunta es requerida');
    }

    const result = await askBrainUseCase.continueChat(
      userId,
      question,
      history || [],
      categoryId
    );

    return {
      success: true,
      ...result,
    };
  })

  // ============ Categorías (Supabase) ============

  .get('/categories', async ({ userId, userClient, set }) => {
    if (!userId || !userClient) { set.status = 401; throw new Error('Unauthorized'); }

    const { data, error } = await userClient
      .from('categories')
      .select('*')
      .order('name');

    if (error) {
      throw new Error(`Error obteniendo categorías: ${error.message}`);
    }

    const categories = data || [];
    return {
      success: true,
      count: categories.length,
      categories,
    };
  })

  .get('/categories/tree', async ({ userId, userClient, set }) => {
    if (!userId || !userClient) { set.status = 401; throw new Error('Unauthorized'); }

    const { data, error } = await userClient
      .from('categories')
      .select('*')
      .order('name');

    if (error) {
      throw new Error(`Error obteniendo árbol de categorías: ${error.message}`);
    }

    return {
      success: true,
      tree: buildCategoryTree(data || []),
    };
  })

  .post('/categories', async ({ body, userId, userClient, set }) => {
    const { name, parentId } = body as { name: string; parentId?: string };

    if (!userId || !userClient) { set.status = 401; throw new Error('Unauthorized'); }
    if (!name) {
      throw new Error('El nombre de la categoría es requerido');
    }

    const { data, error } = await userClient
      .from('categories')
      .insert({
        user_id: userId,
        name,
        parent_id: parentId || null,
      })
      .select()
      .single();

    if (error || !data) {
      throw new Error(`Error al crear la categoría: ${error?.message || 'unknown error'}`);
    }

    return {
      success: true,
      category: data,
    };
  })

  .put('/categories/:id', async ({ params, body, userId, userClient, set }) => {
    const { id } = params;
    const { name, parentId } = body as { name?: string; parentId?: string | null };

    if (!userId || !userClient) { set.status = 401; throw new Error('Unauthorized'); }

    const { data, error } = await userClient
      .from('categories')
      .update({
        name,
        parent_id: parentId,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single();

    if (error || !data) {
      throw new Error(`Error al actualizar la categoría: ${error?.message || 'unknown error'}`);
    }

    return {
      success: true,
      category: data,
    };
  })

  .delete('/categories/:id', async ({ params, userId, userClient, set }) => {
    const { id } = params;

    if (!userId || !userClient) { set.status = 401; throw new Error('Unauthorized'); }

    const { error } = await userClient
      .from('categories')
      .delete()
      .eq('id', id);

    if (error) {
      throw new Error(`Error al eliminar la categoría: ${error.message}`);
    }

    return {
      success: true,
      message: 'Categoría eliminada',
    };
  })

  // ============ ⚙️ Settings (Per-user + System) ============

  .get('/settings', async ({ userId, set }) => {
    if (!userId) { set.status = 401; throw new Error('Unauthorized'); }
    const { settingsService } = await import('./application/settings-service');
    const settings = await settingsService.getSettingsList(userId);
    return {
      success: true,
      settings
    };
  })

  .put('/settings/:key', async ({ params, body, userId, set }) => {
    if (!userId) { set.status = 401; throw new Error('Unauthorized'); }
    const { key } = params;
    const { value } = body as { value: any };

    const { settingsService } = await import('./application/settings-service');
    const updated = await settingsService.setUserSetting(userId, key, value);

    if (!updated) {
      throw new Error(`No se pudo actualizar la configuración: ${key}`);
    }

    return {
      success: true,
      key,
      value
    };
  })

  .delete('/settings/:key', async ({ params, userId, set }) => {
    if (!userId) { set.status = 401; throw new Error('Unauthorized'); }
    const { key } = params;

    const { settingsService } = await import('./application/settings-service');
    const deleted = await settingsService.deleteUserSetting(userId, key);

    return {
      success: deleted,
      message: deleted ? 'Override removed, reverted to system default' : 'Error removing override',
    };
  })

  // ============ � Integrations (Per-user) ============

  .post('/integrations/notion', async ({ body, userId, set }) => {
    if (!userId) { set.status = 401; throw new Error('Unauthorized'); }
    const { apiKey, databaseId } = body as { apiKey: string; databaseId: string };
    if (!apiKey || !databaseId) throw new Error('apiKey and databaseId are required');
    const result = await userNotionService.connectNotion(userId, apiKey, databaseId);
    if (!result.success) throw new Error(result.error || 'Connection failed');
    return { success: true };
  })

  .get('/integrations/notion', async ({ userId, set }) => {
    if (!userId) { set.status = 401; throw new Error('Unauthorized'); }
    return await userNotionService.getIntegrationStatus(userId);
  })

  .delete('/integrations/notion', async ({ userId, set }) => {
    if (!userId) { set.status = 401; throw new Error('Unauthorized'); }
    await userNotionService.disconnectNotion(userId);
    return { success: true };
  })

  .post('/integrations/notion/test', async ({ body, set, userId }) => {
    if (!userId) { set.status = 401; throw new Error('Unauthorized'); }
    const { apiKey, databaseId } = body as { apiKey: string; databaseId: string };
    return await userNotionService.testConnection(apiKey, databaseId);
  })

  // ============ Gemini Integration (Per-user) ============

  .get('/integrations/gemini/models', async ({ userId, set }) => {
    if (!userId) { set.status = 401; throw new Error('Unauthorized'); }
    return { success: true, models: userGeminiService.getAvailableModels() };
  })

  .post('/integrations/gemini', async ({ body, userId, set }) => {
    if (!userId) { set.status = 401; throw new Error('Unauthorized'); }
    const { apiKey, model } = body as { apiKey: string; model: string };
    if (!apiKey) throw new Error('apiKey is required');
    const result = await userGeminiService.connectGemini(userId, apiKey, model || 'gemini-2.0-flash');
    if (!result.success) throw new Error(result.error || 'Connection failed');
    return { success: true };
  })

  .get('/integrations/gemini', async ({ userId, set }) => {
    if (!userId) { set.status = 401; throw new Error('Unauthorized'); }
    return await userGeminiService.getIntegrationStatus(userId);
  })

  .put('/integrations/gemini', async ({ body, userId, set }) => {
    if (!userId) { set.status = 401; throw new Error('Unauthorized'); }
    const { model } = body as { model: string };
    if (!model) throw new Error('model is required');
    const result = await userGeminiService.updateModel(userId, model);
    if (!result.success) throw new Error(result.error || 'Update failed');
    return { success: true };
  })

  .delete('/integrations/gemini', async ({ userId, set }) => {
    if (!userId) { set.status = 401; throw new Error('Unauthorized'); }
    await userGeminiService.disconnectGemini(userId);
    return { success: true };
  })

  .post('/integrations/gemini/reactivate', async ({ userId, set }) => {
    if (!userId) { set.status = 401; throw new Error('Unauthorized'); }
    const result = await userGeminiService.reactivateGemini(userId);
    if (!result.success) throw new Error(result.error || 'Reactivation failed');
    return { success: true };
  })

  .post('/integrations/gemini/test', async ({ body, set, userId }) => {
    if (!userId) { set.status = 401; throw new Error('Unauthorized'); }
    const { apiKey } = body as { apiKey: string };
    if (!apiKey) throw new Error('apiKey is required');
    return await userGeminiService.testApiKey(apiKey);
  })

  // ============ Free AI Quota ============

  .get('/ai/free-quota', async ({ userId, set }) => {
    if (!userId) { set.status = 401; throw new Error('Unauthorized'); }
    const quota = await freeAiDailyQuotaService.getStatus(userId);
    return {
      success: true,
      quota,
    };
  })


  // ============ Profile & Account ============

  .get('/me', async ({ userId, set }) => {
    if (!userId) { set.status = 401; throw new Error('Unauthorized'); }
    const admin = supabaseService.getAdminClient();
    if (!admin) throw new Error('Service unavailable');

    const { data, error } = await admin
      .from('profiles')
      .select('id, email, full_name, avatar_url, timezone, language, onboarding_completed, last_active_at, created_at')
      .eq('id', userId)
      .single();

    if (error || !data) throw new Error('Profile not found');

    await admin.from('profiles').update({ last_active_at: new Date().toISOString() }).eq('id', userId);

    const notion = await userNotionService.getIntegrationStatus(userId);

    return { profile: data, integrations: { notion } };
  })

  .put('/me', async ({ body, userId, set }) => {
    if (!userId) { set.status = 401; throw new Error('Unauthorized'); }
    const { full_name, timezone, language, onboarding_completed } = body as {
      full_name?: string; timezone?: string; language?: string; onboarding_completed?: boolean;
    };
    const admin = supabaseService.getAdminClient();
    if (!admin) throw new Error('Service unavailable');

    const updates: Record<string, any> = {};
    if (full_name !== undefined) updates.full_name = full_name;
    if (timezone !== undefined) updates.timezone = timezone;
    if (language !== undefined) updates.language = language;
    if (onboarding_completed !== undefined) updates.onboarding_completed = onboarding_completed;

    if (Object.keys(updates).length === 0) throw new Error('No fields to update');

    const { data, error } = await admin
      .from('profiles')
      .update(updates)
      .eq('id', userId)
      .select()
      .single();

    if (error) throw new Error(error.message);
    return { success: true, profile: data };
  })

  .delete('/account', async ({ userId, set }) => {
    if (!userId) { set.status = 401; throw new Error('Unauthorized'); }
    const admin = supabaseService.getAdminClient();
    if (!admin) throw new Error('Service unavailable');

    await userNotionService.disconnectNotion(userId);

    const { error } = await admin.auth.admin.deleteUser(userId);
    if (error) throw new Error(error.message);

    return { success: true };
  })

  // ============ Indexing & Semantic Search ============

  .post('/index/trigger', async ({ body, userId, set }) => {
    const { mode } = body as { mode?: 'full' | 'incremental' };

    if (!userId) { set.status = 401; throw new Error('Unauthorized'); }

    if (!notionIndexer.isReady()) {
      return {
        success: false,
        error: 'Indexador no configurado. Verifica variables de embeddings (COHERE_API_KEY u OPENAI_API_KEY) y SUPABASE_URL',
      };
    }

    console.log(`\n📥 Iniciando indexación ${mode || 'full'} para usuario ${userId}`);

    const result = mode === 'incremental'
      ? await notionIndexer.indexIncremental(userId)
      : await notionIndexer.indexAll(userId);

    return {
      success: result.success,
      result,
    };
  })

  .post('/index/page/:notionPageId', async ({ params, userId, set }) => {
    const { notionPageId } = params;

    if (!userId) { set.status = 401; throw new Error('Unauthorized'); }

    console.log(`\n📝 Indexando página específica: ${notionPageId}`);

    const result = await notionIndexer.indexPageById(userId, notionPageId);

    return {
      success: !!result,
      page: result,
    };
  })

  .post('/index/page/:notionPageId/queue', async ({ params, userId, set }) => {
    const { notionPageId } = params;

    if (!userId) { set.status = 401; throw new Error('Unauthorized'); }

    if (!notionIndexer.isReady()) {
      return {
        success: false,
        error: 'Indexador no configurado. Verifica variables de embeddings y Supabase.',
      };
    }

    const job = indexingJobQueue.enqueuePage(userId, notionPageId);

    return {
      success: true,
      job,
      message: 'Indexacion encolada en segundo plano',
    };
  })

  .get('/index/jobs/:jobId', async ({ params }) => {
    const { jobId } = params;
    const job = indexingJobQueue.getJob(jobId);

    if (!job) {
      return {
        success: false,
        error: 'Job de indexacion no encontrado',
      };
    }

    return {
      success: true,
      job,
    };
  })

  .get('/index/status', async ({ query, userId, set }) => {
    const includePending = query.includePending === 'true';

    if (!userId) { set.status = 401; throw new Error('Unauthorized'); }

    const stats = await notionIndexer.getStats(userId);
    const sync = await notionIndexer.getSyncStatus(userId);
    const changes = includePending
      ? await notionIndexer.detectChanges(userId)
      : { new: [], modified: [], deleted: [] };

    return {
      success: true,
      stats,
      source: {
        notionTotalPages: sync.notionTotalPages,
      },
      sync: {
        missingInSupabase: sync.missingInSupabase,
        staleInSupabase: sync.staleInSupabase,
        inSync: sync.inSync,
      },
      pendingChanges: {
        new: changes.new.length,
        modified: changes.modified.length,
        deleted: changes.deleted.length,
      },
      isReady: notionIndexer.isReady(),
      config: {
        embeddingsConfigured: embeddingClient.isReady(),
        embeddingsOperational: embeddingClient.hasAvailableProvider(),
      },
      pendingCalculated: includePending,
    };
  })

  .get('/index/pages', async ({ query, userId, set }) => {
    const limit = parseInt(query.limit as string) || 50;

    if (!userId) { set.status = 401; throw new Error('Unauthorized'); }

    const pages = await notionIndexer.getIndexedPages(userId, limit);
    const jobIdsByPageId = await getJobIdsByNotionPageIds(
      userId,
      pages.map(page => page.notionPageId)
    );
    const pagesWithJobLinks = pages.map(page => {
      const normalizedNotionPageId = normalizeNotionPageId(page.notionPageId);
      const jobId = jobIdsByPageId.get(normalizedNotionPageId);

      return {
        ...page,
        jobId,
        jobHref: jobId ? getJobEditorPath(jobId) : undefined,
      };
    });

    return {
      success: true,
      count: pagesWithJobLinks.length,
      pages: pagesWithJobLinks,
    };
  })

  .delete('/index/page/:id', async ({ params }) => {
    const { id } = params;

    const deleted = await notionIndexer.deletePage(id);

    return {
      success: deleted,
      message: deleted ? 'Página eliminada del índice' : 'Error al eliminar',
    };
  })

  // ============ 🔍 Búsqueda Semántica (Fase 6) ============

  .post('/search', async ({ body, userId, set }) => {
    const { question, categoryId, maxChunks, similarityThreshold } = body as {
      question: string;
      categoryId?: string;
      maxChunks?: number;
      similarityThreshold?: number;
    };

    if (!userId) { set.status = 401; throw new Error('Unauthorized'); }

    if (!question || question.trim().length === 0) {
      throw new Error('La pregunta es requerida');
    }

    if (!semanticSearch.isReady()) {
      return {
        success: false,
        error: 'Búsqueda semántica no configurada. Verifica COHERE_API_KEY.',
      };
    }

    // Resolver descendientes si hay categoryId
    let categoryIds: string[] | undefined;
    if (categoryId) {
      categoryIds = await supabaseService.getCategoryWithDescendants(categoryId);
    }

    const result = await semanticSearch.search(userId, question, {
      categoryIds,
      maxChunks,
      similarityThreshold,
    });
    const sources = await attachJobLinksToSources(userId, result.sources);

    return {
      success: true,
      ...result,
      sources,
    };
  })

  .post('/ask/semantic', async ({ body, userId, set }) => {
    const { question, categoryId, maxChunks } = body as {
      question: string;
      categoryId?: string;
      maxChunks?: number;
    };

    if (!userId) { set.status = 401; throw new Error('Unauthorized'); }

    if (!question || question.trim().length === 0) {
      throw new Error('La pregunta es requerida');
    }

    console.log(`\n🎯 Búsqueda semántica: "${question.slice(0, 50)}..."`);

    // Verificar si la búsqueda semántica está disponible
    if (semanticSearch.isReady()) {
      let categoryIds: string[] | undefined;
      if (categoryId) {
        categoryIds = await supabaseService.getCategoryWithDescendants(categoryId);
      }

      const result = await semanticSearch.search(userId, question, {
        categoryIds,
        maxChunks: maxChunks || 5,
      });
      const sources = await attachJobLinksToSources(userId, result.sources);

      return {
        success: true,
        method: 'semantic',
        ...result,
        sources,
      };
    }

    // Fallback al método tradicional (Notion directo)
    console.log('   ⚠️ Semántico no disponible, usando Notion directo');

    const allCategories = await supabaseService.getAllCategories();
    const categoryName = categoryId
      ? allCategories.find(c => c.id === categoryId)?.name
      : undefined;

    const result = await askBrainUseCase.execute({
      question,
      categoryId,
      categoryName,
      maxSources: maxChunks || 5,
      userId,
    });
    const sources = await attachJobLinksToSources(
      userId,
      result.sources.map(source => ({
        id: source.id,
        title: source.title,
        url: source.url,
        similarity: 1,
        excerpts: [],
      }))
    );

    return {
      success: true,
      method: 'notion_direct',
      answer: result.answer,
      sources,
      metadata: {
        ...result.metadata,
        searchMethod: 'notion_direct' as const,
        chunksRetrieved: 0,
        pagesUsed: result.sources.length,
      },
    };
  })

  .get('/search/debug', async ({ query, userId, set }) => {
    const q = query.q as string;
    const limit = parseInt(query.limit as string) || 5;

    if (!userId) { set.status = 401; throw new Error('Unauthorized'); }
    if (!q) {
      throw new Error('q es requerido');
    }

    // Solo buscar chunks sin generar respuesta IA
    const chunks = await semanticSearch.searchChunksOnly(userId, q, {
      maxChunks: limit,
    });

    return {
      success: true,
      query: q,
      chunks: chunks.map(c => ({
        pageTitle: c.pageTitle,
        similarity: Math.round(c.similarity * 100) / 100,
        content: c.content.slice(0, 300) + (c.content.length > 300 ? '...' : ''),
      })),
    };
  })

  .get('/embeddings/test', async ({ query }) => {
    const text = query.text as string || 'Esto es una prueba de embeddings';

    if (!embeddingClient.isReady()) {
      return {
        success: false,
        error: 'Embeddings no configurados. Añade COHERE_API_KEY al .env',
      };
    }

    const embedding = await embeddingClient.embedSingle(text);

    return {
      success: true,
      text,
      embeddingDimension: embedding.length,
      embeddingSample: embedding.slice(0, 10),
      providers: embeddingClient.getProviderStats(),
    };
  })

  // ============ 🔄 Streaming SSE Endpoints (Fase 7) ============

  .get('/ask/stream', async function* ({ query, userId }) {
    const question = query.question as string;
    const categoryId = query.categoryId as string | undefined;
    const categoryName = query.categoryName as string | undefined;

    if (!question || question.trim().length === 0) {
      yield `data: ${JSON.stringify({ type: 'error', error: 'La pregunta es requerida' })}\n\n`;
      return;
    }

    console.log(`\n🔄 [Stream] Chat: "${question.slice(0, 50)}..."`);

    // Emitir inicio
    yield `data: ${JSON.stringify({ type: 'start', timestamp: Date.now() })}\n\n`;

    try {
      // Obtener contexto de Notion
      const result = await askBrainUseCase.getContext({
        question,
        categoryId,
        categoryName,
        maxSources: 5,
        userId,
      });

      const sources = await attachJobLinksToSources(userId, result.sources);

      yield `data: ${JSON.stringify({
        type: 'sources',
        sources
      })}\n\n`;

      // Construir mensajes para la IA
      const messages = [
        { role: 'system' as const, content: result.systemPrompt },
        { role: 'user' as const, content: result.userPrompt }
      ];

      // Stream de respuesta (respeta proveedor configurado por el usuario)
      for await (const chunk of aiClient.streamChatForUser(messages, userId)) {
        if (chunk.type === 'token' && chunk.content) {
          yield `data: ${JSON.stringify({ type: 'token', content: chunk.content })}\n\n`;
        } else if (chunk.type === 'done') {
          yield `data: ${JSON.stringify({
            type: 'done',
            tokensUsed: chunk.tokensUsed,
            provider: chunk.provider
          })}\n\n`;
        } else if (chunk.type === 'error') {
          yield `data: ${JSON.stringify({ type: 'error', error: chunk.error })}\n\n`;
        }
      }

    } catch (error) {
      yield `data: ${JSON.stringify({ type: 'error', error: String(error) })}\n\n`;
    }
  })

  .get('/ask/semantic/stream', async function* ({ query, userId }) {
    const question = query.question as string;
    const categoryId = query.categoryId as string | undefined;
    const maxChunks = parseInt(query.maxChunks as string) || 5;
    const threshold = parseFloat(query.threshold as string) || 0.5;

    if (!userId) {
      yield `data: ${JSON.stringify({ type: 'error', error: 'Unauthorized' })}\n\n`;
      return;
    }

    if (!question || question.trim().length === 0) {
      yield `data: ${JSON.stringify({ type: 'error', error: 'La pregunta es requerida' })}\n\n`;
      return;
    }

    console.log(`\n🔄 [Stream Semantic] "${question.slice(0, 50)}..." (threshold: ${threshold})`);

    // Emitir inicio
    yield `data: ${JSON.stringify({ type: 'start', timestamp: Date.now() })}\n\n`;

    try {
      if (!semanticSearch.isReady()) {
        yield `data: ${JSON.stringify({ type: 'error', error: 'Búsqueda semántica no configurada' })}\n\n`;
        return;
      }

      // Resolver categorías
      let categoryIds: string[] | undefined;
      if (categoryId) {
        categoryIds = await supabaseService.getCategoryWithDescendants(categoryId);
        console.log(`   📁 Categorías expandidas: ${JSON.stringify(categoryIds)}`);
      }

      // Buscar chunks relevantes
      // Buscar chunks relevantes con threshold dinámico
      const chunks = await semanticSearch.searchChunksOnly(userId, question, {
        categoryIds,
        maxChunks,
        similarityThreshold: threshold,
      });

      // Si no hay chunks, notificar y terminar
      if (chunks.length === 0) {
        yield `data: ${JSON.stringify({ type: 'sources', sources: [] })}\n\n`;
        yield `data: ${JSON.stringify({ type: 'token', content: '⚠️ **No se encontró contenido relevante.**\n\nPosibles causas:\n1. No has indexado tu contenido aún\n2. El umbral de similitud es muy alto (prueba bajarlo)\n3. El contenido indexado no está relacionado con tu pregunta\n\n**Solución:** Ve a **Indexación** para sincronizar o ajusta el umbral con ⚙️' })}\n\n`;
        yield `data: ${JSON.stringify({ type: 'done', method: 'semantic', tokensUsed: 0, provider: 'none', chunksUsed: 0 })}\n\n`;
        return;
      }

      // Deduplicar por pageId manteniendo el chunk de mayor similitud
      const uniqueChunksByPage = Object.values(
        chunks.reduce<Record<string, typeof chunks[number]>>((acc, c) => {
          if (!acc[c.pageId] || c.similarity > acc[c.pageId].similarity) acc[c.pageId] = c;
          return acc;
        }, {})
      );
      const sources = await attachJobLinksToSources(
        userId,
        uniqueChunksByPage.map(c => ({
          id: c.pageId,
          title: c.pageTitle,
          notionPageId: c.notionPageId,
          similarity: c.similarity,
          excerpt: c.content.slice(0, 200)
        }))
      );

      yield `data: ${JSON.stringify({
        type: 'sources',
        sources
      })}\n\n`;

      // Construir contexto
      const context = chunks
        .map(chunk => `## ${chunk.pageTitle}\n${chunk.content}`)
        .join('\n\n---\n\n');

      const systemPrompt = `Eres un asistente de conocimiento personal. Responde basándote ÚNICAMENTE en el siguiente contexto de documentos indexados:

${context}

Instrucciones:
- Responde en español
- Si la información no está en el contexto, di "No tengo información sobre eso en mis documentos indexados"
- Cita las fuentes cuando sea relevante
- Sé conciso pero completo`;

      const messages = [
        { role: 'system' as const, content: systemPrompt },
        { role: 'user' as const, content: question }
      ];

      // Stream de respuesta (respeta proveedor configurado por el usuario)
      for await (const chunk of aiClient.streamChatForUser(messages, userId)) {
        if (chunk.type === 'token' && chunk.content) {
          yield `data: ${JSON.stringify({ type: 'token', content: chunk.content })}\n\n`;
        } else if (chunk.type === 'done') {
          yield `data: ${JSON.stringify({
            type: 'done',
            method: 'semantic',
            tokensUsed: chunk.tokensUsed,
            provider: chunk.provider,
            chunksUsed: chunks.length
          })}\n\n`;
        } else if (chunk.type === 'error') {
          yield `data: ${JSON.stringify({ type: 'error', error: chunk.error })}\n\n`;
        }
      }

    } catch (error) {
      yield `data: ${JSON.stringify({ type: 'error', error: String(error) })}\n\n`;
    }
  })

  // ============ 🔄 Fase 11: Jobs Queue (Cola de Procesamiento) ============

  // Crear nuevo job (encolar video para procesamiento)
  .post('/jobs', async ({ body, userId, set }) => {
    const { url, customPrompt } = body as {
      url: string;
      customPrompt?: string;
    };

    if (!userId) { set.status = 401; throw new Error('Unauthorized'); }
    if (!url) {
      throw new Error('URL es requerida');
    }

    // Validar que sea una URL de YouTube
    const platform = workerClient.detectPlatform(url);
    if (!platform) {
      throw new Error('URL no soportada. Solo YouTube.');
    }

    const notionStatus = await userNotionService.getIntegrationStatus(userId);
    if (!notionStatus.connected) {
      throw new Error('Notion no está configurado para este usuario. Conecta tu integración antes de crear jobs.');
    }

    const job = await jobProcessor.createJob({
      url,
      custom_prompt: customPrompt,
      user_id: userId
    });

    return {
      success: true,
      job,
      message: 'Video encolado para procesamiento'
    };
  })

  .post('/jobs/research', async ({ body, userId, set }) => {
    const { topic, customPrompt } = body as {
      topic: string;
      customPrompt?: string;
    };

    if (!userId) { set.status = 401; throw new Error('Unauthorized'); }
    if (!topic || !topic.trim()) {
      throw new Error('El tema de investigacion es requerido');
    }

    const notionStatus = await userNotionService.getIntegrationStatus(userId);
    if (!notionStatus.connected) {
      throw new Error('Notion no está configurado para este usuario. Conecta tu integración antes de crear jobs.');
    }

    const job = await jobProcessor.createResearchJob({
      user_id: userId,
      topic,
      custom_prompt: customPrompt,
    });

    return {
      success: true,
      job,
      message: 'Investigacion encolada para procesamiento',
    };
  }, {
    body: t.Object({
      topic: t.String({ minLength: 3, maxLength: 300 }),
      customPrompt: t.Optional(t.String({ maxLength: 2000 })),
    })
  })

  // Listar jobs del usuario
  .get('/jobs', async ({ query, userId, set }) => {
    const limit = parseInt(query.limit as string) || 50;

    if (!userId) { set.status = 401; throw new Error('Unauthorized'); }

    try {
      const jobs = await jobProcessor.getJobsByUser(userId, limit);
      const stats = await jobProcessor.getJobStats(userId);

      return {
        success: true,
        jobs,
        stats,
        count: jobs.length
      };
    } catch (err) {
      console.warn('Error fetching jobs:', err);
      return {
        success: true,
        jobs: [],
        stats: { total: 0, pending: 0, processing: 0, ready: 0, saved: 0, failed: 0 },
        count: 0,
        warning: 'Could not fetch jobs - database query may not be available'
      };
    }
  })

  .get('/jobs/notion-pages', async ({ query, userId, set }) => {
    const requestedLimit = parseInt(query.limit as string) || 100;
    const limit = Math.max(1, Math.min(requestedLimit, 100));
    const cursor = typeof query.cursor === 'string' && query.cursor.trim().length > 0
      ? query.cursor
      : undefined;

    if (!userId) { set.status = 401; throw new Error('Unauthorized'); }

    const notionAccess = await userNotionService.getClientForUser(userId);
    if (!notionAccess) {
      return {
        success: true,
        connected: false,
        pages: [],
        count: 0,
        hasMore: false,
        nextCursor: null,
      };
    }

    try {
      const response = await notionAccess.client.databases.query({
        database_id: notionAccess.databaseId,
        page_size: limit,
        ...(cursor ? { start_cursor: cursor } : {}),
        sorts: [{
          timestamp: 'last_edited_time',
          direction: 'descending',
        }],
      });

      const rawPages = response.results
        .filter((entry: any) => entry?.object === 'page')
        .map((entry: any) => ({
          id: normalizeNotionPageId(entry.id),
          title: getNotionPageTitleFromProperties(entry.properties),
          categories: getNotionPageCategoriesFromProperties(entry.properties),
          url: entry.url,
          lastEdited: entry.last_edited_time,
        }));

      const pagesWithLinks = await attachJobLinksToSources(
        userId,
        rawPages.map((page) => ({
          ...page,
          notionPageId: page.id,
        }))
      );

      return {
        success: true,
        connected: true,
        pages: pagesWithLinks,
        count: pagesWithLinks.length,
        hasMore: response.has_more,
        nextCursor: response.next_cursor ?? null,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Error consultando Notion';
      console.warn('Error fetching Notion pages for jobs:', error);

      return {
        success: false,
        connected: true,
        pages: [],
        count: 0,
        hasMore: false,
        nextCursor: null,
        error: message,
      };
    }
  })

  .post('/jobs/notion-pages/:pageId/edit-job', async ({ params, userId, set }) => {
    const { pageId } = params;
    const normalizedPageId = normalizeNotionPageId(pageId);

    if (!userId) { set.status = 401; throw new Error('Unauthorized'); }

    const supabase = supabaseService.getAdminClient();
    if (!supabase) {
      throw new Error('Supabase no disponible');
    }

    const { data: existingJob } = await supabase
      .from('processing_jobs')
      .select('id')
      .eq('user_id', userId)
      .eq('notion_page_id', normalizedPageId)
      .order('saved_at', { ascending: false, nullsFirst: false })
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (existingJob?.id) {
      return {
        success: true,
        jobId: existingJob.id,
        jobHref: getJobEditorPath(existingJob.id),
      };
    }

    const reader = await getReaderForUser(userId);
    if (!reader.isReady()) {
      throw new Error('Notion no está configurado para este usuario');
    }

    const page = await reader.getPageById(normalizedPageId);
    if (!page) {
      throw new Error('No se pudo obtener la página de Notion');
    }

    const { data: newJob, error } = await supabase
      .from('processing_jobs')
      .insert({
        user_id: userId,
        url: page.url || `https://notion.so/${normalizedPageId.replace(/-/g, '')}`,
        status: 'saved',
        progress: 100,
        current_step: 'Contenido sincronizado desde Notion',
        video_title: page.title,
        summary_markdown: page.content,
        ai_tags: page.tags || [],
        draft_categories: page.categories || [],
        notion_page_id: normalizedPageId,
        completed_at: new Date().toISOString(),
        saved_at: new Date().toISOString(),
      })
      .select('id')
      .single();

    if (error || !newJob) {
      throw new Error(error?.message || 'No se pudo preparar el editor');
    }

    return {
      success: true,
      jobId: newJob.id,
      jobHref: getJobEditorPath(newJob.id),
    };
  })

  .delete('/jobs/notion-pages/:pageId', async ({ params, userId, set }) => {
    const { pageId } = params;
    const normalizedPageId = normalizeNotionPageId(pageId);

    if (!userId) { set.status = 401; throw new Error('Unauthorized'); }

    const notionAccess = await userNotionService.getClientForUser(userId);
    if (!notionAccess) {
      throw new Error('Notion no está configurado para este usuario');
    }

    await notionAccess.client.pages.update({
      page_id: normalizedPageId,
      archived: true,
    });

    const supabase = supabaseService.getAdminClient();
    if (supabase) {
      await supabase
        .from('processing_jobs')
        .delete()
        .eq('user_id', userId)
        .eq('notion_page_id', normalizedPageId);

      await supabase
        .from('notion_pages')
        .delete()
        .eq('user_id', userId)
        .eq('notion_page_id', normalizedPageId);
    }

    return {
      success: true,
      deleted: true,
      pageId: normalizedPageId,
    };
  })

  // Obtener estadísticas de jobs
  .get('/jobs/stats', async ({ userId, set }) => {
    if (!userId) { set.status = 401; throw new Error('Unauthorized'); }

    try {
      const stats = await jobProcessor.getJobStats(userId);
      return {
        success: true,
        stats,
        processorRunning: jobProcessor.isProcessorRunning()
      };
    } catch (err) {
      console.warn('Error fetching job stats:', err);
      return {
        success: true,
        stats: { total: 0, pending: 0, processing: 0, ready: 0, saved: 0, failed: 0 },
        processorRunning: false,
        warning: 'Could not fetch stats - database function may not exist'
      };
    }
  })

  // Obtener job específico
  .get('/jobs/:id', async ({ params, userId, set }) => {
    const { id } = params;

    if (!userId) { set.status = 401; throw new Error('Unauthorized'); }

    const job = await jobProcessor.getJobById(id);

    if (!job) {
      throw new Error('Job no encontrado');
    }

    if (job.user_id !== userId) {
      throw new Error('No tienes acceso a este job');
    }

    const editorData = {
      source: 'job' as const,
      title: job.video_title || 'Sin título',
      markdown: job.summary_markdown || '',
      categoryNames: job.draft_categories || [],
      tags: job.ai_tags || [],
      notionPageId: job.notion_page_id || null,
    };

    const userReader = await getReaderForUser(userId);

    if (job.status === 'saved' && job.notion_page_id && userReader.isReady()) {
      const notionPage = await userReader.getPageById(job.notion_page_id);

      if (notionPage) {
        return {
          success: true,
          job,
          editorData: {
            source: 'notion' as const,
            title: notionPage.title || editorData.title,
            markdown: notionPage.content || editorData.markdown,
            categoryNames: notionPage.categories,
            tags: notionPage.tags,
            notionPageId: notionPage.id,
          }
        };
      }
    }

    return {
      success: true,
      job,
      editorData,
    };
  })

  // Eliminar job
  .delete('/jobs/:id', async ({ params, userId, set }) => {
    const { id } = params;

    if (!userId) { set.status = 401; throw new Error('Unauthorized'); }

    const job = await jobProcessor.getJobById(id);
    if (!job) {
      throw new Error('Job no encontrado');
    }
    if (job.user_id !== userId) {
      throw new Error('No tienes acceso a este job');
    }

    await jobProcessor.deleteJob(id);

    return {
      success: true,
      message: 'Job eliminado'
    };
  })

  // Detener todos los jobs atascados (Emergency Reset)
  .post('/jobs/stop-all', async ({ userId, set }) => {
    if (!userId) { set.status = 401; throw new Error('Unauthorized'); }

    const count = await jobProcessor.resetStuckJobs(userId);

    return {
      success: true,
      count,
      message: `${count} jobs detenidos y marcados como fallidos.`
    };
  })

  // Reintentar job fallido
  .post('/jobs/:id/retry', async ({ params, userId, set }) => {
    const { id } = params;

    if (!userId) { set.status = 401; throw new Error('Unauthorized'); }

    const job = await jobProcessor.getJobById(id);
    if (!job) {
      throw new Error('Job no encontrado');
    }
    if (job.user_id !== userId) {
      throw new Error('No tienes acceso a este job');
    }
    if (job.status !== 'failed') {
      throw new Error('Solo se pueden reintentar jobs fallidos');
    }

    const updatedJob = await jobProcessor.retryJob(id);

    return {
      success: true,
      job: updatedJob,
      message: 'Job reencolado para procesamiento'
    };
  })

  // Regenerar/modificar resumen con IA
  .post('/jobs/:id/resummarize', async ({ params, body, userId, set }) => {
    const { id } = params;
    const { instruction } = body as {
      instruction?: string;
    };

    if (!userId) { set.status = 401; throw new Error('Unauthorized'); }

    const job = await jobProcessor.getJobById(id);
    if (!job) {
      throw new Error('Job no encontrado');
    }
    if (job.user_id !== userId) {
      throw new Error('No tienes acceso a este job');
    }

    if (job.status !== 'ready' && job.status !== 'saved') {
      throw new Error('Solo se puede regenerar resumen en jobs listos o guardados');
    }

    const sourceText = (job.transcription || '').trim();
    if (!sourceText) {
      throw new Error('No hay transcripción disponible para regenerar el resumen');
    }

    let nextSummary: string;
    try {
      nextSummary = await buildSummaryFromStream(userId, sourceText, instruction?.trim());
    } catch (error) {
      if (error instanceof FreeAiDailyQuotaExceededError) {
        set.status = error.statusCode;
        set.headers['Retry-After'] = String(error.retryAfterSeconds);

        return {
          success: false,
          error: error.message,
          details: error.details,
        };
      }

      if (error instanceof Error && error.message.includes('Daily free AI quota exceeded')) {
        const quota = await freeAiDailyQuotaService.getStatus(userId);
        const normalized = new FreeAiDailyQuotaExceededError({
          allowed: false,
          used: quota.used,
          remaining: quota.remaining,
          limit_value: quota.limit,
          reset_at: quota.resetAt,
        });

        set.status = normalized.statusCode;
        set.headers['Retry-After'] = String(normalized.retryAfterSeconds);

        return {
          success: false,
          error: normalized.message,
          details: normalized.details,
        };
      }

      throw error;
    }

    let nextTags = job.ai_tags || [];
    try {
      nextTags = await aiClient.generateTags(sourceText, userId);
    } catch (error) {
      console.warn('[resummarize] generateTags failed, preserving existing tags', {
        jobId: id,
        userId,
        error: error instanceof Error ? error.message : String(error),
      });
    }

    const updatedJob = await jobProcessor.updateJobDraft(id, {
      summary_markdown: nextSummary,
      ai_tags: nextTags,
    });

    return {
      success: true,
      job: updatedJob,
      message: 'Resumen regenerado correctamente'
    };
  })

  // Guardar borrador del job (sin enviar a Notion)
  .patch('/jobs/:id/draft', async ({ params, body, userId, set }) => {
    const { id } = params;
    const { title, markdown, categoryNames } = body as {
      title?: string;
      markdown?: string;
      categoryNames?: string[];
    };

    if (!userId) { set.status = 401; throw new Error('Unauthorized'); }

    const job = await jobProcessor.getJobById(id);
    if (!job) {
      throw new Error('Job no encontrado');
    }
    if (job.user_id !== userId) {
      throw new Error('No tienes acceso a este job');
    }
    if (job.status !== 'ready') {
      throw new Error('Solo se pueden editar jobs listos');
    }

    // Actualizar el borrador
    const updatedJob = await jobProcessor.updateJobDraft(id, {
      video_title: title,
      summary_markdown: markdown,
      draft_categories: categoryNames
    });

    return {
      success: true,
      job: updatedJob,
      message: 'Borrador guardado correctamente'
    };
  })

  // Guardar job en Notion
  .post('/jobs/:id/save', async ({ params, body, userId, set }) => {
    const { id } = params;
    const { title, markdown, tags, categoryNames } = body as {
      title: string;
      markdown: string;
      tags: string[];
      categoryNames?: string[];
    };

    if (!userId) { set.status = 401; throw new Error('Unauthorized'); }

    if (!title || !markdown) {
      throw new Error('title y markdown son requeridos');
    }

    const job = await jobProcessor.getJobById(id);
    if (!job) {
      throw new Error('Job no encontrado');
    }
    if (job.user_id !== userId) {
      throw new Error('No tienes acceso a este job');
    }

    const canCreateInNotion = job.status === 'ready';
    const canUpdateInNotion = job.status === 'saved' && !!job.notion_page_id;

    if (!canCreateInNotion && !canUpdateInNotion) {
      throw new Error('El job no está disponible para guardar');
    }

    const userNotionClient = await userNotionService.getNotionClientInstanceForUser(userId);
    if (!userNotionClient) {
      throw new Error('Notion no está configurado para este usuario');
    }

    try {
      if (canUpdateInNotion && job.notion_page_id) {
        await userNotionClient.updatePageFromMarkdown({
          pageId: job.notion_page_id,
          title,
          markdown,
          tags: tags || job.ai_tags || [],
          categoryNames,
          sourceUrl: job.url,
        });

        await jobProcessor.updateJobDraft(id, {
          video_title: title,
          summary_markdown: markdown,
          draft_categories: categoryNames,
        });

        return {
          success: true,
          notionPageId: job.notion_page_id,
          updated: true,
          message: 'Contenido actualizado en Notion'
        };
      }

      const result = await jobProcessor.saveJobToNotion(id, {
        title,
        markdown,
        tags: tags || [],
        categoryNames
      }, userNotionClient);

      return {
        success: true,
        notionPageId: result.notionPageId,
        message: 'Contenido guardado en Notion'
      };
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Error guardando en Notion';
      console.warn('Error saving job to Notion:', err);
      return {
        success: false,
        error: errorMessage,
      };
    }
  })

  // ============ Error Handler ============

  .onError(({ code, error, set }) => {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error(`❌ Error [${code}]:`, errorMessage);

    if (error instanceof FreeAiDailyQuotaExceededError || errorMessage.includes('Daily free AI quota exceeded')) {
      const normalized = error instanceof FreeAiDailyQuotaExceededError
        ? error
        : new FreeAiDailyQuotaExceededError({
            allowed: false,
            used: 0,
            remaining: 0,
            limit_value: 10,
            reset_at: new Date(Date.now() + 60 * 1000).toISOString(),
          });

      set.status = normalized.statusCode;
      set.headers['Retry-After'] = String(normalized.retryAfterSeconds);

      return {
        success: false,
        error: normalized.message,
        code,
        details: normalized.details,
      };
    }

    return {
      success: false,
      error: errorMessage,
      code,
    };
  })

  .listen(3000);

// Iniciar el procesador de jobs en segundo plano
jobProcessor.start();

console.log(`
🧠 ═══════════════════════════════════════════════════
   Mi Mente Online API
   Running at: http://${app.server?.hostname}:${app.server?.port}
   Worker URL: ${WORKER_URL}
   Job Processor: ${jobProcessor.isProcessorRunning() ? '✅ Running' : '⚠️ Not Started'}
═══════════════════════════════════════════════════ 🧠
`);

export type App = typeof app;
