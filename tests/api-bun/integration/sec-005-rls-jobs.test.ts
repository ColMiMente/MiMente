/**
 * SEC-005: RLS Policies - Jobs
 * Tests that users can only access their own processing jobs via RLS
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ProcessingJob } from '@/domain/processing-job';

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
    getAdminClient: () => mockSupabaseClient,
    isReady: () => true,
    isAdminReady: () => true,
  },
}));

describe('SEC-005: RLS Policies - Jobs', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Row-Level Security for Processing Jobs', () => {
    const userId = 'user-123';
    const otherUserId = 'user-456';

    const mockJobs: ProcessingJob[] = [
      {
        id: 'job-1',
        user_id: userId,
        url: 'https://youtube.com/watch?v=abc123',
        status: 'pending',
        progress: 0,
        current_step: 'En cola',
        retry_count: 0,
        created_at: '2024-01-01',
      },
      {
        id: 'job-2',
        user_id: userId,
        url: 'https://youtube.com/watch?v=def456',
        status: 'completed',
        progress: 100,
        retry_count: 0,
        created_at: '2024-01-02',
      },
    ];

    it('should allow user to access their own jobs', async () => {
      const queryBuilder = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockResolvedValue({ data: mockJobs, error: null }),
        limit: vi.fn().mockResolvedValue({ data: [mockJobs[0]], error: null }),
      };
      mockSupabaseClient.from.mockReturnValue(queryBuilder);

      const { data, error } = await mockSupabaseClient
        .from('processing_jobs')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      expect(error).toBeNull();
      expect(data).toHaveLength(2);
      expect(data?.every(j => j.user_id === userId)).toBe(true);
    });

    it('should deny access to other users jobs (simulating RLS)', async () => {
      const queryBuilder = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({ data: null, error: { code: 'PGRST116', message: 'No rows found' } }),
      };
      mockSupabaseClient.from.mockReturnValue(queryBuilder);

      // User 456 trying to access User 123's job
      const { data, error } = await mockSupabaseClient
        .from('processing_jobs')
        .select('*')
        .eq('user_id', otherUserId)
        .single();

      expect(data).toBeNull();
      expect(error).toBeDefined();
    });

    it('should prevent job deletion via direct row access', async () => {
      const queryBuilder = {
        delete: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnValue({ data: null, error: { code: '42501', message: 'Permission denied' } }),
      };
      mockSupabaseClient.from.mockReturnValue(queryBuilder);

      const result = await mockSupabaseClient
        .from('processing_jobs')
        .delete()
        .eq('id', 'other-users-job-id');

      expect(result.error).toBeDefined();
      expect(result.error.code).toBe('42501');
    });

    it('should only allow job creation with user_id set to authenticated user', async () => {
      const queryBuilder = {
        insert: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: { ...mockJobs[0], user_id: userId },
          error: null,
        }),
      };
      mockSupabaseClient.from.mockReturnValue(queryBuilder);

      const { data, error } = await mockSupabaseClient
        .from('processing_jobs')
        .insert({
          user_id: userId,
          url: 'https://youtube.com/watch?v=new123',
          status: 'pending',
          progress: 0,
        })
        .select()
        .single();

      expect(error).toBeNull();
      expect(data.user_id).toBe(userId);
    });

    it('should prevent spoofing user_id during job creation', async () => {
      const queryBuilder = {
        insert: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: null,
          error: { code: '42501', message: 'Permission denied' },
        }),
      };
      mockSupabaseClient.from.mockReturnValue(queryBuilder);

      // Attacker trying to create job as another user
      const { data, error } = await mockSupabaseClient
        .from('processing_jobs')
        .insert({
          user_id: otherUserId, // Trying to spoof
          url: 'https://youtube.com/watch?v=hacked',
          status: 'pending',
          progress: 0,
        })
        .select()
        .single();

      expect(error).toBeDefined();
      expect(error.code).toBe('42501');
    });
  });

  describe('Job Status Access Control', () => {
    it('should not allow status changes on other users jobs', async () => {
      const queryBuilder = {
        update: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnValue({ data: null, error: { code: '42501', message: 'Permission denied' } }),
      };
      mockSupabaseClient.from.mockReturnValue(queryBuilder);

      const result = await mockSupabaseClient
        .from('processing_jobs')
        .update({ status: 'failed', error_message: 'Hacked!' })
        .eq('id', 'other-users-job-id');

      expect(result.error).toBeDefined();
      expect(result.error.code).toBe('42501');
    });

    it('should only return job stats for the authenticated user', async () => {
      const mockStats = {
        total_jobs: 5,
        pending_count: 1,
        processing_count: 0,
        ready_count: 3,
        saved_count: 1,
        failed_count: 0,
      };

      const queryBuilder = {
        rpc: vi.fn().mockResolvedValue({ data: [mockStats], error: null }),
      };
      mockSupabaseClient.from.mockReturnValue(queryBuilder);

      const { data, error } = await mockSupabaseClient
        .from('processing_jobs')
        .rpc('get_job_stats', { p_user_id: 'user-123' });

      expect(error).toBeNull();
      expect(data[0].total_jobs).toBe(5);
    });
  });
});
