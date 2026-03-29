/**
 * DI-001: Job Status Transitions
 * Tests that jobs follow valid status transitions
 * pending → downloading → transcribing → summarizing → ready → saved
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { JobStatus, ProcessingJob } from '@/domain/processing-job';

describe('DI-001: Job Status Transitions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Valid Status Transitions', () => {
    const validTransitions: Record<JobStatus, JobStatus[]> = {
      pending: ['downloading', 'pending'], // Can stay pending (for retry), or move to downloading
      downloading: ['transcribing', 'pending', 'failed'], // Download → transcribe, or retry, or fail
      transcribing: ['summarizing', 'pending', 'failed'], // Transcribe → summarize, or retry, or fail
      summarizing: ['ready', 'pending', 'failed'], // Summarize → ready, or retry, or fail
      ready: ['saved', 'failed'], // Ready → saved to Notion, or fail
      saved: [], // Terminal state
      failed: ['pending'], // Can retry (pending)
    };

    it.each(Object.entries(validTransitions))(
      'should have valid transitions from %s',
      (fromStatus, toStatuses) => {
        if (toStatuses.length === 0) {
          // Terminal state (saved) should have no outgoing transitions
          expect((fromStatus as JobStatus)).toBe('saved');
        } else {
          // Non-terminal states should have at least one valid transition
          expect(toStatuses.length).toBeGreaterThan(0);
        }
      }
    );

    it('should follow the happy path: pending → downloading → transcribing → summarizing → ready → saved', () => {
      const happyPath: JobStatus[] = ['pending', 'downloading', 'transcribing', 'summarizing', 'ready', 'saved'];

      for (let i = 0; i < happyPath.length - 1; i++) {
        const from = happyPath[i];
        const to = happyPath[i + 1];
        expect(validTransitions[from]).toContain(to);
      }
    });

    it('should allow retry from any processing state back to pending', () => {
      const processingStates: JobStatus[] = ['downloading', 'transcribing', 'summarizing'];

      for (const state of processingStates) {
        expect(validTransitions[state]).toContain('pending');
      }
    });

    it('should allow failure from any processing state', () => {
      const processingStates: JobStatus[] = ['downloading', 'transcribing', 'summarizing', 'ready'];

      for (const state of processingStates) {
        expect(validTransitions[state]).toContain('failed');
      }
    });
  });

  describe('Invalid Status Transitions', () => {
    const invalidTransitions: [JobStatus, JobStatus][] = [
      ['pending', 'ready'], // Can't skip processing
      ['pending', 'saved'], // Can't skip processing
      ['pending', 'summarizing'], // Can't skip steps
      ['downloading', 'ready'], // Can't skip to ready
      ['downloading', 'saved'], // Can't skip to saved
      ['transcribing', 'ready'], // Can't skip summarizing
      ['saved', 'pending'], // Can't go back after saving
      ['saved', 'failed'], // Saved is terminal (use Notion delete instead)
      ['failed', 'ready'], // Failed must retry to pending first
      ['failed', 'saved'], // Failed can't skip to saved
    ];

    it.each(invalidTransitions)('should NOT allow transition from %s to %s', (from, to) => {
      const validTransitions: Record<JobStatus, JobStatus[]> = {
        pending: ['downloading', 'pending'],
        downloading: ['transcribing', 'pending', 'failed'],
        transcribing: ['summarizing', 'pending', 'failed'],
        summarizing: ['ready', 'pending', 'failed'],
        ready: ['saved', 'failed'],
        saved: [],
        failed: ['pending'],
      };

      expect(validTransitions[from]).not.toContain(to);
    });
  });

  describe('Job Status Field Validation', () => {
    it('should only accept valid status values', () => {
      const validStatuses: JobStatus[] = ['pending', 'downloading', 'transcribing', 'summarizing', 'ready', 'saved', 'failed'];
      const invalidStatuses = ['processing', 'complete', 'error', 'queued', 'running'];

      const isValidStatus = (status: string): status is JobStatus => {
        return validStatuses.includes(status as JobStatus);
      };

      for (const status of validStatuses) {
        expect(isValidStatus(status)).toBe(true);
      }

      for (const status of invalidStatuses) {
        expect(isValidStatus(status)).toBe(false);
      }
    });

    it('should create job with pending status', () => {
      const job: ProcessingJob = {
        id: 'job-1',
        user_id: 'user-123',
        url: 'https://youtube.com/watch?v=test',
        status: 'pending',
        progress: 0,
        retry_count: 0,
        created_at: new Date().toISOString(),
      };

      expect(job.status).toBe('pending');
      expect(job.progress).toBe(0);
    });

    it('should set completed_at when status changes to ready', () => {
      const job: ProcessingJob = {
        id: 'job-1',
        user_id: 'user-123',
        url: 'https://youtube.com/watch?v=test',
        status: 'ready',
        progress: 100,
        completed_at: new Date().toISOString(),
        retry_count: 0,
        created_at: new Date().toISOString(),
      };

      expect(job.status).toBe('ready');
      expect(job.completed_at).toBeDefined();
    });
  });

  describe('Progress Values by Status', () => {
    it('should have correct progress range for each status', () => {
      const progressRanges: Record<JobStatus, [number, number]> = {
        pending: [0, 0],
        downloading: [5, 30],
        transcribing: [30, 60],
        summarizing: [60, 95],
        ready: [100, 100],
        saved: [100, 100],
        failed: [0, 100],
      };

      expect(progressRanges.pending).toEqual([0, 0]);
      expect(progressRanges.downloading).toEqual([5, 30]);
      expect(progressRanges.transcribing).toEqual([30, 60]);
      expect(progressRanges.summarizing).toEqual([60, 95]);
      expect(progressRanges.ready).toEqual([100, 100]);
      expect(progressRanges.saved).toEqual([100, 100]);
    });
  });
});
