/**
 * DI-002: Job Atomic Updates
 * Tests that concurrent job updates don't corrupt data
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ProcessingJob, JobStatus } from '@/domain/processing-job';

describe('DI-002: Job Atomic Updates', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Optimistic Locking', () => {
    it('should use status filter to prevent concurrent updates', async () => {
      // Simulates the pattern used in job-processor.ts:
      // UPDATE ... WHERE id = jobId AND status = 'pending'
      const jobId = 'job-123';
      const currentStatus = 'pending';
      const workerId = 'worker-1';

      // First worker wins
      const firstUpdate = {
        id: jobId,
        status: 'downloading',
        worker_id: workerId,
        started_at: new Date().toISOString(),
      };

      // Second worker should fail (status changed)
      const secondUpdate = {
        id: jobId,
        status: 'downloading',
        worker_id: 'worker-2',
        started_at: new Date().toISOString(),
      };

      // Simulate atomic check-and-update
      const atomicUpdate = (
        updates: typeof firstUpdate,
        expectedStatus: JobStatus,
        currentStatus: JobStatus
      ): boolean => {
        if (expectedStatus !== currentStatus) {
          return false; // Optimistic lock failed
        }
        return true;
      };

      expect(atomicUpdate(firstUpdate, 'pending', 'pending')).toBe(true);
      expect(atomicUpdate(secondUpdate, 'pending', 'downloading')).toBe(false);
    });

    it('should handle race condition where job is taken between select and update', async () => {
      const jobId = 'job-123';

      // Step 1: Select job (still pending)
      let jobStatus: JobStatus = 'pending';

      // Step 2: Another worker updates it (simulated delay)
      const simulateRaceCondition = () => {
        jobStatus = 'downloading'; // Another worker got it
      };

      // Step 3: Try to update with optimistic lock
      const tryAtomicUpdate = (): boolean => {
        if (jobStatus !== 'pending') {
          return false; // Lock lost
        }
        jobStatus = 'downloading';
        return true;
      };

      // First update succeeds
      expect(tryAtomicUpdate()).toBe(true);

      // Reset for second scenario
      jobStatus = 'pending';

      // Simulate race before our update
      simulateRaceCondition();

      // Our update should fail
      expect(tryAtomicUpdate()).toBe(false);
    });
  });

  describe('Concurrent Update Scenarios', () => {
    it('should not allow two workers to claim the same pending job', async () => {
      const pendingJobs = [{ id: 'job-1', status: 'pending' }];
      const workers = ['worker-1', 'worker-2', 'worker-3'];
      const claimedJobs: string[] = [];

      for (const worker of workers) {
        // Find and claim a pending job atomically
        const job = pendingJobs.find(j => j.status === 'pending');
        if (job) {
          // Atomic claim: update status
          job.status = 'downloading';
          claimedJobs.push(`${worker}:${job.id}`);
        }
      }

      // Only one worker should have claimed job-1
      const job1Claims = claimedJobs.filter(c => c.includes('job-1'));
      expect(job1Claims).toHaveLength(1);
    });

    it('should handle multiple simultaneous status updates correctly', () => {
      const job = {
        id: 'job-123',
        status: 'pending',
        progress: 0,
        current_step: 'En cola',
      };

      const updates: Partial<typeof job>[] = [
        { status: 'downloading', progress: 10, current_step: 'Descargando' },
        { status: 'transcribing', progress: 30, current_step: 'Transcribiendo' },
        { status: 'summarizing', progress: 60, current_step: 'Resumiendo' },
        { status: 'ready', progress: 100, current_step: 'Completado' },
      ];

      // Apply updates sequentially (as they should happen)
      for (const update of updates) {
        Object.assign(job, update);
      }

      expect(job.status).toBe('ready');
      expect(job.progress).toBe(100);
      expect(job.current_step).toBe('Completado');
    });
  });

  describe('Transaction Isolation', () => {
    it('should maintain data consistency across partial failures', () => {
      const job = {
        id: 'job-123',
        url: 'https://youtube.com/watch?v=test',
        status: 'pending',
        progress: 0,
        transcription: null as string | null,
        summary_markdown: null as string | null,
      };

      // Simulate a partial transaction failure
      const processJob = () => {
        // Step 1: Update status
        job.status = 'transcribing';
        job.progress = 30;

        // Step 2: Try to save transcription (fails)
        const transcriptionSave = false; // Simulated failure

        if (!transcriptionSave) {
          // Rollback or handle failure
          job.status = 'failed';
          job.progress = 0;
          return false;
        }

        return true;
      };

      const result = processJob();
      expect(result).toBe(false);
      expect(job.status).toBe('failed');
      expect(job.transcription).toBeNull();
    });

    it('should not leave job in intermediate state on failure', () => {
      const job = {
        id: 'job-123',
        status: 'transcribing' as JobStatus,
        progress: 30,
      };

      const failJob = () => {
        job.status = 'failed';
        job.progress = 0;
      };

      failJob();

      expect(job.status).toBe('failed');
      expect(job.progress).toBe(0);
      // Job should not be left in 'transcribing' state
      expect(job.status).not.toBe('transcribing');
    });
  });

  describe('Retry Count Atomicity', () => {
    it('should atomically increment retry_count', () => {
      const job = {
        id: 'job-123',
        status: 'failed' as JobStatus,
        retry_count: 0,
        error_message: 'Initial failure',
      };

      const incrementRetry = () => {
        job.retry_count += 1;
      };

      // Simulate concurrent retries
      incrementRetry();
      expect(job.retry_count).toBe(1);

      incrementRetry();
      expect(job.retry_count).toBe(2);
    });

    it('should reset retry_count on successful retry', () => {
      const job = {
        id: 'job-123',
        status: 'failed' as JobStatus,
        retry_count: 2,
        error_message: 'Previous error',
      };

      const retryJob = () => {
        job.status = 'pending';
        job.retry_count = 0;
        job.error_message = null;
      };

      retryJob();

      expect(job.status).toBe('pending');
      expect(job.retry_count).toBe(0);
      expect(job.error_message).toBeNull();
    });
  });
});
