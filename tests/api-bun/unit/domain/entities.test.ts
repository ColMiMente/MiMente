/**
 * Domain Entity Tests - entities.ts
 * Unit tests for domain entities and types
 */
import { describe, it, expect, type Mock, vi } from 'vitest';
import type {
  Transcript,
  Note,
  ProcessingJob,
  ProcessingStatus,
  ProcessingStep,
  AIProcessingResult,
  WorkerTranscribeResponse,
  TranscriptSegment
} from '@/domain/entities';

describe('Domain Entities', () => {
  describe('Transcript', () => {
    it('should create a valid Transcript object', () => {
      const transcript: Transcript = {
        id: 'transcript-123',
        url: 'https://youtube.com/watch?v=test123',
        platform: 'youtube',
        title: 'Test Video',
        channel: 'Test Channel',
        duration: 3600,
        language: 'en',
        text: 'This is the transcript text',
        segments: [
          { start: 0, end: 10, text: 'Segment 1' },
          { start: 10, end: 20, text: 'Segment 2' }
        ],
        createdAt: new Date('2024-01-01')
      };

      expect(transcript.id).toBe('transcript-123');
      expect(transcript.platform).toBe('youtube');
      expect(transcript.segments).toHaveLength(2);
      expect(transcript.segments?.[0].text).toBe('Segment 1');
    });

    it('should allow optional fields to be omitted', () => {
      const transcript: Transcript = {
        id: 'transcript-456',
        url: 'https://youtube.com/watch?v=test456',
        platform: 'youtube',
        title: 'Minimal Transcript',
        duration: 0,
        language: 'en',
        text: 'Text without optional fields',
        createdAt: new Date()
      };

      expect(transcript.channel).toBeUndefined();
      expect(transcript.segments).toBeUndefined();
    });
  });

  describe('Note', () => {
    it('should create a valid Note object', () => {
      const note: Note = {
        id: 'note-123',
        transcriptId: 'transcript-123',
        title: 'Test Note',
        summary: 'This is a summary',
        keyPoints: ['Point 1', 'Point 2', 'Point 3'],
        tags: ['tag1', 'tag2'],
        sentiment: 'positive',
        originalUrl: 'https://youtube.com/watch?v=test123',
        notionPageId: 'notion-page-123',
        createdAt: new Date('2024-01-01'),
        updatedAt: new Date('2024-01-02')
      };

      expect(note.keyPoints).toHaveLength(3);
      expect(note.sentiment).toBe('positive');
      expect(note.notionPageId).toBeDefined();
    });
  });

  describe('ProcessingJob', () => {
    it('should create a ProcessingJob with pending status', () => {
      const job: ProcessingJob = {
        id: 'job-123',
        url: 'https://youtube.com/watch?v=test123',
        status: 'pending',
        currentStep: 'downloading',
        progress: 0,
        createdAt: new Date()
      };

      expect(job.status).toBe('pending');
      expect(job.progress).toBe(0);
      expect(job.error).toBeUndefined();
    });

    it('should create a ProcessingJob with completed status', () => {
      const job: ProcessingJob = {
        id: 'job-456',
        url: 'https://youtube.com/watch?v=test456',
        status: 'completed',
        currentStep: 'completed',
        progress: 100,
        result: {
          id: 'note-789',
          transcriptId: 'transcript-789',
          title: 'Completed Note',
          summary: 'Summary',
          keyPoints: [],
          tags: [],
          sentiment: 'neutral',
          originalUrl: 'https://youtube.com/watch?v=test456',
          createdAt: new Date(),
          updatedAt: new Date()
        },
        createdAt: new Date(),
        completedAt: new Date()
      };

      expect(job.status).toBe('completed');
      expect(job.progress).toBe(100);
      expect(job.completedAt).toBeDefined();
      expect(job.result).toBeDefined();
    });

    it('should create a ProcessingJob with failed status', () => {
      const job: ProcessingJob = {
        id: 'job-789',
        url: 'https://youtube.com/watch?v=test789',
        status: 'failed',
        currentStep: 'transcribing',
        progress: 25,
        error: 'Failed to download video',
        createdAt: new Date()
      };

      expect(job.status).toBe('failed');
      expect(job.error).toBe('Failed to download video');
    });
  });

  describe('ProcessingStatus', () => {
    it.each([
      ['pending', 'pending'],
      ['processing', 'processing'],
      ['completed', 'completed'],
      ['failed', 'failed']
    ])('should accept valid status: %s', (input, expected) => {
      const status: ProcessingStatus = input as ProcessingStatus;
      expect(status).toBe(expected);
    });
  });

  describe('ProcessingStep', () => {
    const validSteps: ProcessingStep[] = [
      'downloading',
      'transcribing',
      'summarizing',
      'extracting_keypoints',
      'generating_tags',
      'saving_to_notion',
      'completed'
    ];

    it.each(validSteps)('should accept valid step: %s', (step) => {
      expect(validSteps).toContain(step);
    });
  });

  describe('AIProcessingResult', () => {
    it('should create a valid AIProcessingResult', () => {
      const result: AIProcessingResult = {
        summary: 'Test summary',
        keyPoints: ['Point 1', 'Point 2'],
        tags: ['ai', 'test'],
        sentiment: 'positive',
        tokensUsed: 1500,
        provider: 'groq'
      };

      expect(result.summary).toBeDefined();
      expect(result.keyPoints).toHaveLength(2);
      expect(result.tokensUsed).toBeGreaterThan(0);
      expect(result.provider).toBe('groq');
    });
  });

  describe('WorkerTranscribeResponse', () => {
    it('should create a valid WorkerTranscribeResponse', () => {
      const response: WorkerTranscribeResponse = {
        success: true,
        text: 'Transcribed text',
        segments: [
          { start: 0, end: 5, text: 'Hello' },
          { start: 5, end: 10, text: 'World' }
        ],
        language: 'en',
        duration: 10,
        wordCount: 2,
        videoInfo: {
          id: 'video123',
          title: 'Test Video',
          duration: 600,
          channel: 'Test Channel'
        },
        processingTime: 1500,
        method: 'youtube_transcript_api'
      };

      expect(response.success).toBe(true);
      expect(response.wordCount).toBe(2);
      expect(response.videoInfo.channel).toBe('Test Channel');
      expect(response.method).toBe('youtube_transcript_api');
    });

    it('should allow minimal response without optional fields', () => {
      const response: WorkerTranscribeResponse = {
        success: false,
        text: '',
        language: 'unknown',
        duration: 0,
        wordCount: 0,
        videoInfo: {
          id: '',
          title: '',
          duration: 0,
          channel: ''
        },
        processingTime: 0
      };

      expect(response.success).toBe(false);
      expect(response.segments).toBeUndefined();
    });
  });

  describe('TranscriptSegment', () => {
    it('should create a valid TranscriptSegment', () => {
      const segment: TranscriptSegment = {
        start: 0,
        end: 10,
        text: 'Test segment text'
      };

      expect(segment.start).toBe(0);
      expect(segment.end).toBe(10);
      expect(segment.text).toBeDefined();
    });

    it('should enforce ordering (start < end)', () => {
      const segment: TranscriptSegment = {
        start: 5,
        end: 15,
        text: 'Middle segment'
      };

      expect(segment.start).toBeLessThan(segment.end);
    });
  });
});
