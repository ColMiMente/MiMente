import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockAiChat = vi.fn();
const mockGetPagesByCategories = vi.fn();
const mockGetAllPages = vi.fn();
const mockGetCategoryWithDescendantsForUser = vi.fn();
const mockGetAllCategoriesForUser = vi.fn();
const mockGetCategoryWithDescendants = vi.fn();
const mockGetAllCategories = vi.fn();

vi.mock('@/infrastructure/ai-client', () => ({
  aiClient: {
    chat: mockAiChat,
  },
}));

vi.mock('@/infrastructure/notion-reader', () => ({
  notionReader: {
    getPagesByCategories: mockGetPagesByCategories,
    getAllPages: mockGetAllPages,
  },
  NotionReader: class {
    getPagesByCategories = mockGetPagesByCategories;
    getAllPages = mockGetAllPages;
  },
}));

vi.mock('@/infrastructure/supabase-client', () => ({
  supabaseService: {
    getCategoryWithDescendantsForUser: mockGetCategoryWithDescendantsForUser,
    getAllCategoriesForUser: mockGetAllCategoriesForUser,
    getCategoryWithDescendants: mockGetCategoryWithDescendants,
    getAllCategories: mockGetAllCategories,
  },
}));

vi.mock('@/application/settings-service', () => ({
  settingsService: {
    get: vi.fn((_: string, defaultValue: unknown) => Promise.resolve(defaultValue)),
  },
}));

vi.mock('@/infrastructure/user-notion-client', () => ({
  userNotionService: {
    getCredentials: vi.fn(() => Promise.resolve(null)),
  },
}));

describe('AskBrainUseCase category filtering (direct mode)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAiChat.mockResolvedValue({
      content: 'Respuesta de prueba',
      tokensUsed: 42,
      provider: 'test',
    });
  });

  it('does not fallback to all pages when category was requested but cannot be resolved', async () => {
    mockGetCategoryWithDescendantsForUser.mockResolvedValue([]);
    mockGetAllCategoriesForUser.mockResolvedValue([]);

    const { AskBrainUseCase } = await import('@/application/ask-brain');
    const useCase = new AskBrainUseCase();

    const result = await useCase.execute({
      question: 'Que hay en esta categoria?',
      categoryId: 'missing-category',
      userId: 'user-1',
    });

    expect(result.sources).toEqual([]);
    expect(result.metadata.provider).toBe('none');
    expect(result.answer).toContain('categoría solicitada');

    expect(mockGetAllPages).not.toHaveBeenCalled();
    expect(mockGetPagesByCategories).not.toHaveBeenCalled();
    expect(mockAiChat).not.toHaveBeenCalled();
  });

  it('merges selected category name with descendants and filters unrelated pages', async () => {
    mockGetCategoryWithDescendantsForUser.mockResolvedValue(['cat-root', 'cat-child']);
    mockGetAllCategoriesForUser.mockResolvedValue([
      { id: 'cat-root', name: 'Frontend' },
      { id: 'cat-child', name: 'React' },
      { id: 'cat-other', name: 'Marketing' },
    ]);

    mockGetPagesByCategories.mockResolvedValue([
      {
        id: 'p-1',
        title: 'Hooks avanzados',
        url: 'https://example.com/1',
        content: 'Contenido React',
        categories: ['React'],
      },
      {
        id: 'p-2',
        title: 'Campanas Q4',
        url: 'https://example.com/2',
        content: 'Contenido Marketing',
        categories: ['Marketing'],
      },
    ]);

    const { AskBrainUseCase } = await import('@/application/ask-brain');
    const useCase = new AskBrainUseCase();

    const result = await useCase.execute({
      question: 'Resume mis notas',
      categoryId: 'cat-root',
      categoryName: 'Frontend',
      userId: 'user-1',
    });

    expect(mockGetPagesByCategories).toHaveBeenCalledTimes(1);
    const calledCategoryNames = mockGetPagesByCategories.mock.calls[0][0] as string[];

    expect(calledCategoryNames).toEqual(expect.arrayContaining(['Frontend', 'React']));
    expect(result.sources).toHaveLength(1);
    expect(result.sources[0].id).toBe('p-1');

    const chatMessages = mockAiChat.mock.calls[0][0] as Array<{ role: string; content: string }>;
    expect(chatMessages[1].content).toContain('Hooks avanzados');
    expect(chatMessages[1].content).not.toContain('Campanas Q4');
  });

  it('getContext also avoids fallback to all pages when category resolution is empty', async () => {
    mockGetCategoryWithDescendantsForUser.mockResolvedValue([]);
    mockGetAllCategoriesForUser.mockResolvedValue([]);

    const { AskBrainUseCase } = await import('@/application/ask-brain');
    const useCase = new AskBrainUseCase();

    const result = await useCase.getContext({
      question: 'Que hay en esta categoria?',
      categoryId: 'missing-category',
      userId: 'user-1',
    });

    expect(result.sources).toEqual([]);
    expect(result.contextLength).toBe(0);

    expect(mockGetAllPages).not.toHaveBeenCalled();
    expect(mockGetPagesByCategories).not.toHaveBeenCalled();
  });
});
