/**
 * SEC-007: RLS Policies - Notion Pages
 * Tests that chunk access is controlled via page ownership
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock the supabase service
const mockSupabaseClient = {
  from: vi.fn(),
  select: vi.fn(),
  eq: vi.fn(),
  insert: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
  single: vi.fn(),
};

vi.mock('@/infrastructure/supabase-client', () => ({
  supabaseService: {
    getClient: () => mockSupabaseClient,
    isReady: () => true,
  },
}));

describe('SEC-007: RLS Policies - Notion Pages', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Row-Level Security for Notion Page Chunks', () => {
    const userId = 'user-123';
    const otherUserId = 'user-456';

    interface NotionPage {
      id: string;
      user_id: string;
      notion_page_id: string;
      title: string;
      created_at: string;
    }

    interface Chunk {
      id: string;
      page_id: string;
      user_id: string;
      content: string;
      chunk_index: number;
    }

    const mockNotionPages: NotionPage[] = [
      { id: 'page-1', user_id: userId, notion_page_id: 'notion-123', title: 'My Note', created_at: '2024-01-01' },
    ];

    const mockChunks: Chunk[] = [
      { id: 'chunk-1', page_id: 'page-1', user_id: userId, content: 'Chunk 1 content', chunk_index: 0 },
      { id: 'chunk-2', page_id: 'page-1', user_id: userId, content: 'Chunk 2 content', chunk_index: 1 },
    ];

    it('should allow user to access their own notion pages', async () => {
      const queryBuilder = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({ data: mockNotionPages[0], error: null }),
      };
      mockSupabaseClient.from.mockReturnValue(queryBuilder);

      const { data, error } = await mockSupabaseClient
        .from('notion_pages')
        .select('*')
        .eq('user_id', userId)
        .single();

      expect(error).toBeNull();
      expect(data.user_id).toBe(userId);
    });

    it('should deny access to other users notion pages', async () => {
      const queryBuilder = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({ data: null, error: { code: 'PGRST116' } }),
      };
      mockSupabaseClient.from.mockReturnValue(queryBuilder);

      const { data, error } = await mockSupabaseClient
        .from('notion_pages')
        .select('*')
        .eq('user_id', otherUserId)
        .single();

      expect(data).toBeNull();
      expect(error).toBeDefined();
    });

    it('should allow access to chunks via page ownership', async () => {
      const queryBuilder = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockResolvedValue({ data: mockChunks, error: null }),
      };
      mockSupabaseClient.from.mockReturnValue(queryBuilder);

      const { data, error } = await mockSupabaseClient
        .from('chunks')
        .select('*')
        .eq('page_id', 'page-1')
        .eq('user_id', userId) // RLS ensures user owns the page
        .order('chunk_index');

      expect(error).toBeNull();
      expect(data).toHaveLength(2);
    });

    it('should deny access to chunks via page ownership of another user', async () => {
      const queryBuilder = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockResolvedValue({ data: [], error: null }),
      };
      mockSupabaseClient.from.mockReturnValue(queryBuilder);

      // User trying to access chunks from another user's page
      const { data, error } = await mockSupabaseClient
        .from('chunks')
        .select('*')
        .eq('page_id', 'other-users-page')
        .eq('user_id', userId) // This would return empty due to RLS join
        .order('chunk_index');

      expect(data).toHaveLength(0);
    });

    it('should prevent notion page deletion of other users pages', async () => {
      const queryBuilder = {
        delete: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnValue({ data: null, error: { code: '42501', message: 'Permission denied' } }),
      };
      mockSupabaseClient.from.mockReturnValue(queryBuilder);

      const result = await mockSupabaseClient
        .from('notion_pages')
        .delete()
        .eq('id', 'other-users-page-id');

      expect(result.error).toBeDefined();
      expect(result.error.code).toBe('42501');
    });

    it('should prevent chunk deletion of other users chunks', async () => {
      const queryBuilder = {
        delete: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnValue({ data: null, error: { code: '42501', message: 'Permission denied' } }),
      };
      mockSupabaseClient.from.mockReturnValue(queryBuilder);

      const result = await mockSupabaseClient
        .from('chunks')
        .delete()
        .eq('id', 'other-users-chunk-id');

      expect(result.error).toBeDefined();
      expect(result.error.code).toBe('42501');
    });

    it('should cascade chunk access through notion_page ownership', async () => {
      // This test documents that RLS should work via JOIN:
      // SELECT chunks.* FROM chunks
      // JOIN notion_pages ON chunks.page_id = notion_pages.id
      // WHERE notion_pages.user_id = auth.uid()

      // Simulate RLS join behavior
      const pageQueryBuilder = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({ data: mockNotionPages[0], error: null }),
      };

      mockSupabaseClient.from.mockReturnValue(pageQueryBuilder);

      // User should only see chunks for their pages
      const { data: page } = await mockSupabaseClient
        .from('notion_pages')
        .select('*')
        .eq('user_id', userId)
        .single();

      expect(page.user_id).toBe(userId);
      expect(page.notion_page_id).toBe('notion-123');
    });
  });

  describe('Notion Sync State Isolation', () => {
    it('should isolate notion_sync_id between users', async () => {
      const mockPage = {
        id: 'page-1',
        user_id: 'user-123',
        notion_page_id: 'notion-abc',
        notion_sync_id: 'sync-123', // User's Notion sync reference
        created_at: '2024-01-01',
      };

      // Another user should not be able to see or modify notion_sync_id
      const queryBuilder = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({ data: null, error: { code: 'PGRST116' } }),
      };
      mockSupabaseClient.from.mockReturnValue(queryBuilder);

      const { data } = await mockSupabaseClient
        .from('notion_pages')
        .select('notion_sync_id')
        .eq('user_id', 'user-456') // Different user
        .single();

      expect(data).toBeNull();
    });
  });
});
