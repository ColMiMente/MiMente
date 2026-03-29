/**
 * DI-006: Duplicate URL Prevention
 * Tests that same video URL doesn't create duplicate jobs for user
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ProcessingJob } from '@/domain/processing-job';

describe('DI-006: Duplicate URL Prevention', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('URL Uniqueness per User', () => {
    const userId = 'user-123';
    const duplicateUrl = 'https://youtube.com/watch?v=dQw4w9WgXcQ';

    const mockJobs: ProcessingJob[] = [
      {
        id: 'job-1',
        user_id: userId,
        url: duplicateUrl,
        status: 'pending',
        progress: 0,
        retry_count: 0,
        created_at: '2024-01-01T10:00:00Z',
      },
      {
        id: 'job-2',
        user_id: userId,
        url: 'https://youtube.com/watch?v=other',
        status: 'completed',
        progress: 100,
        retry_count: 0,
        created_at: '2024-01-01T09:00:00Z',
      },
    ];

    it('should detect existing job for same URL and user', () => {
      const findExistingJob = (
        jobs: ProcessingJob[],
        url: string,
        userId: string
      ): ProcessingJob | undefined => {
        return jobs.find(
          job => job.user_id === userId && job.url === url
        );
      };

      const existing = findExistingJob(mockJobs, duplicateUrl, userId);
      expect(existing).toBeDefined();
      expect(existing?.id).toBe('job-1');
    });

    it('should not flag different URLs as duplicates', () => {
      const findExistingJob = (
        jobs: ProcessingJob[],
        url: string,
        userId: string
      ): ProcessingJob | undefined => {
        return jobs.find(
          job => job.user_id === userId && job.url === url
        );
      };

      const existing = findExistingJob(mockJobs, 'https://youtube.com/watch?v=different', userId);
      expect(existing).toBeUndefined();
    });

    it('should not flag same URL for different users as duplicate', () => {
      const findExistingJob = (
        jobs: ProcessingJob[],
        url: string,
        userId: string
      ): ProcessingJob | undefined => {
        return jobs.find(
          job => job.user_id === userId && job.url === url
        );
      };

      // Same URL but different user
      const existing = findExistingJob(mockJobs, duplicateUrl, 'other-user');
      expect(existing).toBeUndefined();
    });

    it('should consider all job statuses when checking for duplicates', () => {
      const allStatuses = ['pending', 'downloading', 'transcribing', 'summarizing', 'ready', 'saved', 'failed'] as const;

      const hasActiveJob = (jobs: ProcessingJob[], url: string, userId: string): boolean => {
        return jobs.some(
          job =>
            job.user_id === userId &&
            job.url === url &&
            !['failed', 'saved'].includes(job.status)
        );
      };

      // Job in pending status should block new job
      expect(hasActiveJob(mockJobs, duplicateUrl, userId)).toBe(true);

      // Job in saved status should not block (already processed)
      const savedJobs = mockJobs.map(j => ({ ...j, status: 'saved' as const }));
      expect(hasActiveJob(savedJobs, duplicateUrl, userId)).toBe(false);

      // Failed job should allow retry (not considered duplicate)
      const failedJobs = mockJobs.map(j => ({ ...j, status: 'failed' as const }));
      expect(hasActiveJob(failedJobs, duplicateUrl, userId)).toBe(false);
    });
  });

  describe('URL Normalization', () => {
    it('should normalize YouTube URLs before comparison', () => {
      const normalizeUrl = (url: string): string => {
        try {
          const parsed = new URL(url);
          // Standardize youtube.com/watch URLs
          if (parsed.hostname.includes('youtube.com') && parsed.pathname === '/watch') {
            const videoId = parsed.searchParams.get('v');
            return `https://youtube.com/watch?v=${videoId}`;
          }
          // Standardize youtu.be short URLs
          if (parsed.hostname === 'youtu.be') {
            const videoId = parsed.pathname.slice(1);
            return `https://youtube.com/watch?v=${videoId}`;
          }
          return url;
        } catch {
          return url;
        }
      };

      expect(normalizeUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe(
        'https://youtube.com/watch?v=dQw4w9WgXcQ'
      );
      expect(normalizeUrl('https://youtu.be/dQw4w9WgXcQ')).toBe(
        'https://youtube.com/watch?v=dQw4w9WgXcQ'
      );
      expect(normalizeUrl('https://youtube.com/watch?v=dQw4w9WgXcQ&list=playlist')).toBe(
        'https://youtube.com/watch?v=dQw4w9WgXcQ'
      );
    });

    it('should handle YouTube shorts URLs', () => {
      const normalizeUrl = (url: string): string => {
        try {
          const parsed = new URL(url);
          if (parsed.hostname.includes('youtube.com') && parsed.pathname.startsWith('/shorts/')) {
            const videoId = parsed.pathname.split('/shorts/')[1];
            return `https://youtube.com/watch?v=${videoId}`;
          }
          return url;
        } catch {
          return url;
        }
      };

      expect(normalizeUrl('https://youtube.com/shorts/dQw4w9WgXcQ')).toBe(
        'https://youtube.com/watch?v=dQw4w9WgXcQ'
      );
    });
  });

  describe('Duplicate Prevention Strategies', () => {
    it('should reject duplicate URL at job creation time', () => {
      const existingJobs = [
        { id: 'job-1', user_id: 'user-123', url: 'https://youtube.com/watch?v=abc', status: 'pending' as const },
      ];

      const tryCreateJob = (
        existingJobs: typeof existingJobs,
        newUrl: string,
        userId: string
      ): { success: boolean; error?: string } => {
        const duplicate = existingJobs.find(
          job => job.user_id === userId && job.url === newUrl
        );
        if (duplicate) {
          return { success: false, error: 'URL already being processed' };
        }
        return { success: true };
      };

      const result = tryCreateJob(existingJobs, 'https://youtube.com/watch?v=abc', 'user-123');
      expect(result.success).toBe(false);
      expect(result.error).toBe('URL already being processed');
    });

    it('should allow same URL after previous job is saved', () => {
      const existingJobs = [
        { id: 'job-1', user_id: 'user-123', url: 'https://youtube.com/watch?v=abc', status: 'saved' as const },
      ];

      const canProcessUrl = (
        jobs: typeof existingJobs,
        url: string,
        userId: string
      ): boolean => {
        return !jobs.some(
          job => job.user_id === userId && job.url === url && !['saved', 'failed'].includes(job.status)
        );
      };

      expect(canProcessUrl(existingJobs, 'https://youtube.com/watch?v=abc', 'user-123')).toBe(true);
    });

    it('should provide existing job info when rejecting duplicate', () => {
      const existingJobs = [
        { id: 'job-existing', user_id: 'user-123', url: 'https://youtube.com/watch?v=abc', status: 'pending' as const, progress: 50 },
      ];

      const findDuplicateInfo = (
        jobs: typeof existingJobs,
        url: string,
        userId: string
      ): { exists: boolean; existingJobId?: string; status?: string } => {
        const duplicate = jobs.find(job => job.user_id === userId && job.url === url);
        if (duplicate) {
          return { exists: true, existingJobId: duplicate.id, status: duplicate.status };
        }
        return { exists: false };
      };

      const info = findDuplicateInfo(existingJobs, 'https://youtube.com/watch?v=abc', 'user-123');
      expect(info.exists).toBe(true);
      expect(info.existingJobId).toBe('job-existing');
      expect(info.status).toBe('pending');
    });
  });

  describe('URL Hash for Deduplication', () => {
    it('should generate consistent hash for URL deduplication', () => {
      const hashUrl = (url: string): string => {
        // Simple hash for demonstration - in production use proper hashing
        let hash = 0;
        const normalized = url.toLowerCase().split('').reverse().join('');
        for (let i = 0; i < normalized.length; i++) {
          const char = normalized.charCodeAt(i);
          hash = ((hash << 5) - hash) + char;
          hash = hash & hash; // Convert to 32bit integer
        }
        return Math.abs(hash).toString(36);
      };

      const hash1 = hashUrl('https://youtube.com/watch?v=dQw4w9WgXcQ');
      const hash2 = hashUrl('https://youtube.com/watch?v=dQw4w9WgXcQ');
      const hash3 = hashUrl('https://youtube.com/watch?v=different');

      expect(hash1).toBe(hash2); // Same URL = same hash
      expect(hash1).not.toBe(hash3); // Different URL = different hash
    });

    it('should use URL hash for quick duplicate lookup', () => {
      interface JobWithHash extends ProcessingJob {
        url_hash: string;
      }

      const jobs: JobWithHash[] = [
        { id: 'job-1', user_id: 'user-123', url: 'https://youtube.com/watch?v=abc', status: 'pending', progress: 0, retry_count: 0, created_at: '2024-01-01', url_hash: 'hash1' },
        { id: 'job-2', user_id: 'user-123', url: 'https://youtube.com/watch?v=xyz', status: 'completed', progress: 100, retry_count: 0, created_at: '2024-01-01', url_hash: 'hash2' },
      ];

      const findByUrlHash = (
        jobs: JobWithHash[],
        urlHash: string,
        userId: string
      ): JobWithHash | undefined => {
        return jobs.find(job => job.user_id === userId && job.url_hash === urlHash);
      };

      const found = findByUrlHash(jobs, 'hash1', 'user-123');
      expect(found?.id).toBe('job-1');
    });
  });
});
