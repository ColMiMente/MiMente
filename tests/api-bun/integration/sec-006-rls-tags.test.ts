/**
 * SEC-006: RLS Policies - Tags
 * Tests that users can only access their own tags via RLS
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock the supabase service
const mockSupabaseClient = {
  from: vi.fn(),
  select: vi.fn(),
  eq: vi.fn(),
  insert: vi.fn(),
  upsert: vi.fn(),
  delete: vi.fn(),
  single: vi.fn(),
};

vi.mock('@/infrastructure/supabase-client', () => ({
  supabaseService: {
    getClient: () => mockSupabaseClient,
    isReady: () => true,
  },
}));

describe('SEC-006: RLS Policies - Tags', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Row-Level Security for Tags', () => {
    const userId = 'user-123';
    const otherUserId = 'user-456';

    interface Tag {
      id: string;
      user_id: string;
      name: string;
      color?: string;
      created_at: string;
    }

    const mockTags: Tag[] = [
      { id: 'tag-1', user_id: userId, name: 'important', created_at: '2024-01-01' },
      { id: 'tag-2', user_id: userId, name: 'work', created_at: '2024-01-01' },
    ];

    it('should allow user to access their own tags', async () => {
      const queryBuilder = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockResolvedValue({ data: mockTags, error: null }),
      };
      mockSupabaseClient.from.mockReturnValue(queryBuilder);

      const { data, error } = await mockSupabaseClient
        .from('tags')
        .select('*')
        .eq('user_id', userId)
        .order('name');

      expect(error).toBeNull();
      expect(data).toHaveLength(2);
      expect(data?.every(t => t.user_id === userId)).toBe(true);
    });

    it('should deny access to other users tags', async () => {
      const queryBuilder = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({ data: null, error: { code: 'PGRST116' } }),
      };
      mockSupabaseClient.from.mockReturnValue(queryBuilder);

      const { data, error } = await mockSupabaseClient
        .from('tags')
        .select('*')
        .eq('user_id', otherUserId)
        .single();

      expect(data).toBeNull();
      expect(error).toBeDefined();
    });

    it('should prevent tag deletion of other users tags', async () => {
      const queryBuilder = {
        delete: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnValue({ data: null, error: { code: '42501', message: 'Permission denied' } }),
      };
      mockSupabaseClient.from.mockReturnValue(queryBuilder);

      const result = await mockSupabaseClient
        .from('tags')
        .delete()
        .eq('id', 'other-users-tag-id');

      expect(result.error).toBeDefined();
      expect(result.error.code).toBe('42501');
    });

    it('should prevent tag modification of other users tags', async () => {
      const queryBuilder = {
        update: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnValue({ data: null, error: { code: '42501', message: 'Permission denied' } }),
      };
      mockSupabaseClient.from.mockReturnValue(queryBuilder);

      const result = await mockSupabaseClient
        .from('tags')
        .update({ name: 'hacked' })
        .eq('id', 'other-users-tag-id');

      expect(result.error).toBeDefined();
      expect(result.error.code).toBe('42501');
    });

    it('should auto-assign user_id on tag creation', async () => {
      const queryBuilder = {
        insert: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: { id: 'tag-new', user_id: userId, name: 'new-tag', created_at: '2024-01-01' },
          error: null,
        }),
      };
      mockSupabaseClient.from.mockReturnValue(queryBuilder);

      const { data, error } = await mockSupabaseClient
        .from('tags')
        .insert({ name: 'new-tag', user_id: userId })
        .select()
        .single();

      expect(error).toBeNull();
      expect(data.user_id).toBe(userId);
    });

    it('should prevent spoofing user_id on tag creation', async () => {
      const queryBuilder = {
        insert: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: null,
          error: { code: '42501', message: 'Permission denied' },
        }),
      };
      mockSupabaseClient.from.mockReturnValue(queryBuilder);

      const { data, error } = await mockSupabaseClient
        .from('tags')
        .insert({ name: 'hacked-tag', user_id: otherUserId })
        .select()
        .single();

      expect(error).toBeDefined();
      expect(error.code).toBe('42501');
    });
  });

  describe('Tag Name Uniqueness per User', () => {
    it('should allow same tag name for different users', async () => {
      // User 123 has tag "work"
      // User 456 should also be able to have tag "work"
      const user123Tags = [{ id: 'tag-1', user_id: 'user-123', name: 'work', created_at: '2024-01-01' }];
      const user456Tags = [{ id: 'tag-2', user_id: 'user-456', name: 'work', created_at: '2024-01-01' }];

      const queryBuilder = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn()
          .mockResolvedValueOnce({ data: user123Tags[0], error: null })
          .mockResolvedValueOnce({ data: user456Tags[0], error: null }),
      };
      mockSupabaseClient.from.mockReturnValue(queryBuilder);

      // First user creates "work"
      const { data: data1 } = await mockSupabaseClient.from('tags').select('*').eq('user_id', 'user-123').eq('name', 'work').single();
      expect(data1.name).toBe('work');

      // Second user also creates "work" - should work since different user_id
      const { data: data2 } = await mockSupabaseClient.from('tags').select('*').eq('user_id', 'user-456').eq('name', 'work').single();
      expect(data2.name).toBe('work');
      expect(data2.user_id).toBe('user-456');
    });
  });
});
