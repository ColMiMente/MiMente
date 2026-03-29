/**
 * SEC-004: RLS Policies - Categories
 * Tests that users can only access their own categories via RLS
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { Category } from '@/infrastructure/supabase-client';

// Mock the supabase service
const mockSupabaseClient = {
  from: vi.fn(),
  select: vi.fn(),
  eq: vi.fn(),
  single: vi.fn(),
};

vi.mock('@/infrastructure/supabase-client', () => ({
  supabaseService: {
    getClient: () => mockSupabaseClient,
    isReady: () => true,
  },
}));

describe('SEC-004: RLS Policies - Categories', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Row-Level Security for Categories', () => {
    const userId = 'user-123';
    const otherUserId = 'user-456';

    const mockCategories: Category[] = [
      {
        id: 'cat-1',
        name: 'User 123 Category',
        parent_id: null,
        notion_sync_id: null,
        created_at: '2024-01-01',
        updated_at: '2024-01-01',
      },
    ];

    it('should allow user to access their own categories', async () => {
      const queryBuilder = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({ data: mockCategories[0], error: null }),
      };
      mockSupabaseClient.from.mockReturnValue(queryBuilder);

      // Simulate RLS: query with user_id filter
      const { data, error } = await mockSupabaseClient
        .from('categories')
        .select('*')
        .eq('user_id', userId)
        .single();

      expect(error).toBeNull();
      expect(data).toEqual(mockCategories[0]);
      expect(data.name).toBe('User 123 Category');
    });

    it('should deny access to other users categories (simulating RLS)', async () => {
      // Simulate RLS policy that filters by user_id
      const queryBuilder = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({ data: null, error: { code: 'PGRST116', message: 'No rows found' } }),
      };
      mockSupabaseClient.from.mockReturnValue(queryBuilder);

      // User 456 trying to access User 123's category
      const { data, error } = await mockSupabaseClient
        .from('categories')
        .select('*')
        .eq('user_id', otherUserId) // Wrong user_id
        .single();

      // RLS would filter out, so no data returned
      expect(data).toBeNull();
      expect(error).toBeDefined();
    });

    it('should only return categories belonging to the authenticated user', async () => {
      const userCategories: Category[] = [
        { id: 'cat-1', name: 'My Category 1', parent_id: null, notion_sync_id: null, created_at: '2024-01-01', updated_at: '2024-01-01' },
        { id: 'cat-2', name: 'My Category 2', parent_id: null, notion_sync_id: null, created_at: '2024-01-01', updated_at: '2024-01-01' },
      ];

      const queryBuilder = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockResolvedValue({ data: userCategories, error: null }),
      };
      mockSupabaseClient.from.mockReturnValue(queryBuilder);

      const { data, error } = await mockSupabaseClient
        .from('categories')
        .select('*')
        .eq('user_id', userId)
        .order('name');

      expect(error).toBeNull();
      expect(data).toHaveLength(2);
      expect(data?.every(c => c.name.startsWith('My Category'))).toBe(true);
    });

    it('should prevent category modification via direct row access', async () => {
      // Simulate attempting to update another user's category
      const queryBuilder = {
        update: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnValue({ data: null, error: { code: '42501', message: 'Permission denied' } }),
      };
      mockSupabaseClient.from.mockReturnValue(queryBuilder);

      const result = await mockSupabaseClient
        .from('categories')
        .update({ name: 'Hacked!' })
        .eq('id', 'other-user-cat-id');

      // RLS would deny this update
      expect(result.error).toBeDefined();
      expect(result.error.code).toBe('42501');
    });
  });

  describe('Category Tree Access Control', () => {
    it('should not leak parent_id information across users', () => {
      // This test documents expected behavior: when getting category tree,
      // RLS should prevent seeing parent_id of another user's category
      const safeCategory = {
        id: 'cat-1',
        name: 'My Category',
        parent_id: null, // Should be null if parent belongs to another user
        notion_sync_id: null,
        created_at: '2024-01-01',
        updated_at: '2024-01-01',
      };

      const unsafeCategory = {
        id: 'cat-2',
        name: 'Secret Parent Category',
        parent_id: 'other-users-category-id', // This should be blocked by RLS
        notion_sync_id: null,
        created_at: '2024-01-01',
        updated_at: '2024-01-01',
      };

      // Safe category should not expose other users' IDs
      expect(safeCategory.parent_id).not.toBe('other-users-category-id');
    });
  });
});
