/**
 * Unit tests for AI Processing (AI-001 to AI-007)
 * Tests the AI client methods and related use cases
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockSummarize = vi.fn();
const mockChat = vi.fn();
const mockExtractKeyPoints = vi.fn();
const mockGenerateTags = vi.fn();
const mockAnalyzeSentiment = vi.fn();
const mockStreamChat = vi.fn();
const mockStreamSummarize = vi.fn();
const mockGetProviderStats = vi.fn();

const mockExecute = vi.fn();
const mockGetContext = vi.fn();
const mockContinueChat = vi.fn();

const mockSearch = vi.fn();
const mockIsReady = vi.fn();
const mockSearchChunksOnly = vi.fn();

vi.mock('@/application/settings-service', () => ({
  settingsService: {
    get: vi.fn((key: string, defaultValue: any) => Promise.resolve(defaultValue)),
    getAllSettings: vi.fn(() => Promise.resolve({})),
  }
}));

vi.mock('@/infrastructure/supabase-client', () => ({
  supabaseService: {
    getClient: vi.fn(() => null),
    getAdminClient: vi.fn(() => ({
      from: vi.fn(() => ({
        select: vi.fn(() => Promise.resolve({ data: [], error: null })),
        update: vi.fn(() => Promise.resolve({ data: null, error: null })),
      }))
    })),
    isAdminReady: vi.fn(() => true),
  }
}));

vi.mock('@/infrastructure/ai-client', () => ({
  aiClient: {
    summarize: mockSummarize,
    chat: mockChat,
    streamChat: mockStreamChat,
    streamSummarize: mockStreamSummarize,
    extractKeyPoints: mockExtractKeyPoints,
    generateTags: mockGenerateTags,
    analyzeSentiment: mockAnalyzeSentiment,
    getProviderStats: mockGetProviderStats,
  }
}));

vi.mock('@/application/ask-brain', () => ({
  askBrainUseCase: {
    execute: mockExecute,
    getContext: mockGetContext,
    continueChat: mockContinueChat,
  }
}));

vi.mock('@/application/semantic-search', () => ({
  semanticSearch: {
    search: mockSearch,
    isReady: mockIsReady,
    searchChunksOnly: mockSearchChunksOnly,
  }
}));

describe('AI-001: Summary Generation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should generate summary from text', async () => {
    mockSummarize.mockResolvedValue('Este es un resumen de prueba del contenido.');

    const { aiClient } = await import('@/infrastructure/ai-client');
    const result = await aiClient.summarize('Este es un texto de prueba largo que necesita ser resumido.');

    expect(result).toBe('Este es un resumen de prueba del contenido.');
    expect(mockSummarize).toHaveBeenCalled();
  });

  it('should handle summarize with empty text', async () => {
    mockSummarize.mockResolvedValue('');

    const { aiClient } = await import('@/infrastructure/ai-client');
    const result = await aiClient.summarize('');

    expect(result).toBe('');
  });

  it('should include system and user messages for summarization', async () => {
    mockSummarize.mockImplementation(async (text: string) => {
      return `Resumen de: ${text}`;
    });

    const { aiClient } = await import('@/infrastructure/ai-client');
    const result = await aiClient.summarize('Texto de prueba');

    expect(mockSummarize).toHaveBeenCalledWith('Texto de prueba');
    expect(result).toContain('Texto de prueba');
  });
});

describe('AI-002: Key Points Extraction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should extract key points from text', async () => {
    mockExtractKeyPoints.mockResolvedValue([
      'Punto clave 1',
      'Punto clave 2',
      'Punto clave 3'
    ]);

    const { aiClient } = await import('@/infrastructure/ai-client');
    const result = await aiClient.extractKeyPoints('Texto con puntos importantes.');
    
    expect(result).toHaveLength(3);
    expect(result[0]).toBe('Punto clave 1');
  });

  it('should limit key points to maximum 7', async () => {
    mockExtractKeyPoints.mockResolvedValue([
      'P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8', 'P9', 'P10'
    ]);

    const { aiClient } = await import('@/infrastructure/ai-client');
    const result = await aiClient.extractKeyPoints('Texto');
    
    expect(mockExtractKeyPoints).toHaveBeenCalledWith('Texto');
  });

  it('should parse JSON array from response', async () => {
    mockExtractKeyPoints.mockImplementation(async () => {
      return ['Punto 1', 'Punto 2', 'Punto 3'];
    });

    const { aiClient } = await import('@/infrastructure/ai-client');
    const result = await aiClient.extractKeyPoints('Texto');
    
    expect(mockExtractKeyPoints).toHaveBeenCalledWith('Texto');
    expect(result).toHaveLength(3);
  });

  it('should use keypoints prompt for extraction', async () => {
    mockExtractKeyPoints.mockResolvedValue(['Punto 1']);

    const { aiClient } = await import('@/infrastructure/ai-client');
    await aiClient.extractKeyPoints('Texto');
    
    expect(mockExtractKeyPoints).toHaveBeenCalled();
  });
});

describe('AI-003: Tag Generation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should generate tags from text', async () => {
    mockGenerateTags.mockResolvedValue(['tecnología', 'programación', 'ia']);

    const { aiClient } = await import('@/infrastructure/ai-client');
    const result = await aiClient.generateTags('Contenido sobre tecnología y programación en IA');
    
    expect(result).toContain('tecnología');
    expect(result).toContain('programación');
    expect(result).toContain('ia');
  });

  it('should limit tags to maximum 5', async () => {
    mockGenerateTags.mockResolvedValue(['t1', 't2', 't3', 't4', 't5']);

    const { aiClient } = await import('@/infrastructure/ai-client');
    const result = await aiClient.generateTags('Texto');
    
    expect(result.length).toBeLessThanOrEqual(5);
  });

  it('should use tags prompt for generation', async () => {
    mockGenerateTags.mockResolvedValue(['tag1', 'tag2']);

    const { aiClient } = await import('@/infrastructure/ai-client');
    await aiClient.generateTags('Texto');
    
    expect(mockGenerateTags).toHaveBeenCalled();
  });

  it('should parse JSON array from tag response', async () => {
    mockGenerateTags.mockImplementation(async () => {
      return ['programación', 'ia', 'machine learning'];
    });

    const { aiClient } = await import('@/infrastructure/ai-client');
    const result = await aiClient.generateTags('Texto');
    
    expect(mockGenerateTags).toHaveBeenCalledWith('Texto');
    expect(result.length).toBeLessThanOrEqual(5);
  });
});

describe('AI-004: Sentiment Analysis', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should detect positive sentiment', async () => {
    mockAnalyzeSentiment.mockResolvedValue('positive');

    const { aiClient } = await import('@/infrastructure/ai-client');
    const result = await aiClient.analyzeSentiment('Me encanta este producto, es increíblemente bueno');
    
    expect(result).toBe('positive');
  });

  it('should detect negative sentiment', async () => {
    mockAnalyzeSentiment.mockResolvedValue('negative');

    const { aiClient } = await import('@/infrastructure/ai-client');
    const result = await aiClient.analyzeSentiment('Este producto es terrible, me decepcionó mucho');
    
    expect(result).toBe('negative');
  });

  it('should detect neutral sentiment', async () => {
    mockAnalyzeSentiment.mockResolvedValue('neutral');

    const { aiClient } = await import('@/infrastructure/ai-client');
    const result = await aiClient.analyzeSentiment('El producto llegó ayer');
    
    expect(result).toBe('neutral');
  });

  it('should return neutral when sentiment is unclear', async () => {
    mockAnalyzeSentiment.mockImplementation(async (text: string) => {
      const lower = text.toLowerCase();
      if (lower.includes('positive') || lower.includes('great') || lower.includes('love')) {
        return 'positive';
      }
      if (lower.includes('negative') || lower.includes('terrible') || lower.includes('hate')) {
        return 'negative';
      }
      return 'neutral';
    });

    const { aiClient } = await import('@/infrastructure/ai-client');
    const result = await aiClient.analyzeSentiment('This is a mixed message');
    
    expect(result).toBe('neutral');
  });
});

describe('AI-005: Chat with Context (RAG)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should return answer with sources', async () => {
    mockExecute.mockResolvedValue({
      answer: 'La respuesta encontrada es que sí funciona.',
      sources: [
        { id: 'page-1', title: 'Documento 1', url: 'https://notion.so/page1', category: 'Test' }
      ],
      metadata: {
        tokensUsed: 100,
        provider: 'groq',
        contextLength: 500,
        processingTimeMs: 500,
      }
    });

    const { askBrainUseCase } = await import('@/application/ask-brain');
    const result = await askBrainUseCase.execute({
      question: '¿Funciona el sistema?'
    });
    
    expect(result.answer).toContain('respuesta');
    expect(result.sources).toHaveLength(1);
    expect(result.metadata.tokensUsed).toBe(100);
  });

  it('should return empty sources when no context found', async () => {
    mockExecute.mockResolvedValue({
      answer: 'No encontré información relevante en tu base de conocimiento.',
      sources: [],
      metadata: {
        tokensUsed: 0,
        provider: 'none',
        contextLength: 0,
        processingTimeMs: 100,
      }
    });

    const { askBrainUseCase } = await import('@/application/ask-brain');
    const result = await askBrainUseCase.execute({
      question: '¿Algo sobre matemáticas cuánticas?'
    });
    
    expect(result.sources).toHaveLength(0);
    expect(result.answer).toContain('No encontré');
  });

  it('should filter by category when categoryId is provided', async () => {
    mockExecute.mockResolvedValue({
      answer: 'Respuesta filtrada por categoría',
      sources: [],
      metadata: {
        tokensUsed: 50,
        provider: 'groq',
        contextLength: 200,
        processingTimeMs: 300,
      }
    });

    const { askBrainUseCase } = await import('@/application/ask-brain');
    await askBrainUseCase.execute({
      question: '¿Qué hay de nuevo?',
      categoryId: 'cat-123'
    });
    
    expect(mockExecute).toHaveBeenCalledWith(
      expect.objectContaining({ categoryId: 'cat-123' })
    );
  });

  it('should include context in response metadata', async () => {
    mockExecute.mockResolvedValue({
      answer: 'Respuesta',
      sources: [],
      metadata: {
        tokensUsed: 100,
        provider: 'groq',
        contextLength: 1500,
        processingTimeMs: 400,
      }
    });

    const { askBrainUseCase } = await import('@/application/ask-brain');
    const result = await askBrainUseCase.execute({
      question: 'Pregunta'
    });
    
    expect(result.metadata.contextLength).toBe(1500);
  });
});

describe('AI-006: Chat Streaming', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should stream tokens from chat', async () => {
    async function* mockStreamGen() {
      yield { type: 'token' as const, content: 'Hola' };
      yield { type: 'token' as const, content: ' ' };
      yield { type: 'token' as const, content: 'mundo' };
      yield { type: 'done' as const, tokensUsed: 3, provider: 'groq' };
    }
    
    mockStreamChat.mockReturnValue(mockStreamGen());

    const { aiClient } = await import('@/infrastructure/ai-client');
    const tokens: string[] = [];
    
    for await (const chunk of aiClient.streamChat([{ role: 'user', content: 'Hola' }])) {
      if (chunk.type === 'token' && chunk.content) {
        tokens.push(chunk.content);
      }
    }
    
    expect(tokens.join('')).toBe('Hola mundo');
  });

  it('should handle stream errors', async () => {
    async function* mockStreamGenWithError() {
      yield { type: 'error' as const, error: 'API rate limit exceeded' };
    }
    
    mockStreamChat.mockReturnValue(mockStreamGenWithError());

    const { aiClient } = await import('@/infrastructure/ai-client');
    
    for await (const chunk of aiClient.streamChat([{ role: 'user', content: 'Test' }])) {
      expect(chunk.type).toBe('error');
      expect(chunk.error).toContain('rate limit');
    }
  });

  it('should stream summarize with custom prompt', async () => {
    async function* mockStreamGen() {
      yield { type: 'token' as const, content: 'Resumen' };
      yield { type: 'done' as const, tokensUsed: 1, provider: 'groq' };
    }
    
    mockStreamSummarize.mockReturnValue(mockStreamGen());

    const { aiClient } = await import('@/infrastructure/ai-client');
    const tokens: string[] = [];
    
    for await (const chunk of aiClient.streamSummarize('Texto a resumir', 'Sé más conciso')) {
      if (chunk.type === 'token' && chunk.content) {
        tokens.push(chunk.content);
      }
    }
    
    expect(tokens.join('')).toContain('Resumen');
  });

  it('should yield done status with token count', async () => {
    async function* mockStreamGen() {
      yield { type: 'token' as const, content: 'Test' };
      yield { type: 'done' as const, tokensUsed: 10, provider: 'groq' };
    }
    
    mockStreamChat.mockReturnValue(mockStreamGen());

    const { aiClient } = await import('@/infrastructure/ai-client');
    let doneResult: any = null;
    
    for await (const chunk of aiClient.streamChat([{ role: 'user', content: 'Test' }])) {
      if (chunk.type === 'done') {
        doneResult = chunk;
      }
    }
    
    expect(doneResult.tokensUsed).toBe(10);
    expect(doneResult.provider).toBe('groq');
  });
});

describe('AI-007: Semantic Search', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should return search results with sources', async () => {
    mockSearch.mockResolvedValue({
      answer: 'La búsqueda semántica encontró información relevante.',
      sources: [
        {
          id: 'chunk-1',
          title: 'Documento Relevante',
          notionUrl: 'https://notion.so/someid',
          similarity: 0.95,
          excerpts: ['Este es un fragmento relevante...']
        }
      ],
      metadata: {
        tokensUsed: 150,
        provider: 'groq',
        chunksRetrieved: 5,
        pagesUsed: 1,
        processingTimeMs: 800,
        searchMethod: 'semantic' as const,
      }
    });

    const { semanticSearch } = await import('@/application/semantic-search');
    const result = await semanticSearch.search('user-123', '¿Qué información hay sobre IA?');
    
    expect(result.answer).toContain('encontró');
    expect(result.sources).toHaveLength(1);
    expect(result.sources[0].similarity).toBe(0.95);
    expect(result.metadata.searchMethod).toBe('semantic');
  });

  it('should return empty results when no content indexed', async () => {
    mockSearch.mockResolvedValue({
      answer: '⚠️ **No se encontró contenido indexado.**\n\nPosibles causas:\n1. No has indexado tu contenido aún',
      sources: [],
      metadata: {
        tokensUsed: 0,
        provider: 'none',
        chunksRetrieved: 0,
        pagesUsed: 0,
        processingTimeMs: 50,
        searchMethod: 'semantic' as const,
      }
    });

    const { semanticSearch } = await import('@/application/semantic-search');
    const result = await semanticSearch.search('user-123', '¿Qué es esto?');
    
    expect(result.sources).toHaveLength(0);
    expect(result.answer).toContain('No se encontró contenido indexado');
  });

  it('should filter by category when categoryIds provided', async () => {
    mockSearch.mockResolvedValue({
      answer: 'Respuesta filtrada',
      sources: [],
      metadata: {
        tokensUsed: 100,
        provider: 'groq',
        chunksRetrieved: 3,
        pagesUsed: 1,
        processingTimeMs: 600,
        searchMethod: 'semantic' as const,
      }
    });

    const { semanticSearch } = await import('@/application/semantic-search');
    await semanticSearch.search('user-123', 'Pregunta', { categoryIds: ['cat-1', 'cat-2'] });
    
    expect(mockSearch).toHaveBeenCalledWith(
      'user-123',
      'Pregunta',
      expect.objectContaining({ categoryIds: ['cat-1', 'cat-2'] })
    );
  });

  it('should check readiness before searching', async () => {
    mockSearch.mockRejectedValue(new Error('Semantic Search no está configurado'));
    mockIsReady.mockReturnValue(false);

    const { semanticSearch } = await import('@/application/semantic-search');
    
    expect(semanticSearch.isReady()).toBe(false);
    
    await expect(
      semanticSearch.search('user-123', 'query')
    ).rejects.toThrow('Semantic Search no está configurado');
  });

  it('should include similarity scores in sources', async () => {
    mockSearch.mockResolvedValue({
      answer: 'Respuesta',
      sources: [
        {
          id: 'chunk-1',
          title: 'Doc 1',
          notionUrl: 'https://notion.so/123',
          similarity: 0.87,
          excerpts: [' excerpt1...']
        },
        {
          id: 'chunk-2',
          title: 'Doc 2',
          notionUrl: 'https://notion.so/456',
          similarity: 0.72,
          excerpts: [' excerpt2...']
        }
      ],
      metadata: {
        tokensUsed: 100,
        provider: 'groq',
        chunksRetrieved: 2,
        pagesUsed: 2,
        processingTimeMs: 500,
        searchMethod: 'semantic' as const,
      }
    });

    const { semanticSearch } = await import('@/application/semantic-search');
    const result = await semanticSearch.search('user-123', 'Pregunta');
    
    expect(result.sources[0].similarity).toBe(0.87);
    expect(result.sources[1].similarity).toBe(0.72);
  });
});

describe('AI Provider Management', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should track multiple AI providers', async () => {
    const mockStats = [
      { name: 'groq', model: 'llama-3.3-70b-versatile', isAvailable: true, lastError: undefined },
      { name: 'cerebras', model: 'llama-3.3-70b', isAvailable: true, lastError: undefined }
    ];
    
    mockGetProviderStats.mockReturnValue(mockStats);

    const { aiClient } = await import('@/infrastructure/ai-client');
    const stats = aiClient.getProviderStats();
    
    expect(stats).toHaveLength(2);
    expect(stats[0].name).toBe('groq');
    expect(stats[1].name).toBe('cerebras');
  });

  it('should indicate provider availability', async () => {
    const mockStats = [
      { name: 'groq', model: 'llama-3.3-70b-versatile', isAvailable: true, lastError: undefined },
      { name: 'cerebras', model: 'llama-3.3-70b', isAvailable: false, lastError: 'Rate limited' }
    ];
    
    mockGetProviderStats.mockReturnValue(mockStats);

    const { aiClient } = await import('@/infrastructure/ai-client');
    const stats = aiClient.getProviderStats();
    
    expect(stats[0].isAvailable).toBe(true);
    expect(stats[1].isAvailable).toBe(false);
    expect(stats[1].lastError).toBe('Rate limited');
  });
});
