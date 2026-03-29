/**
 * Global Test Setup for api-bun
 * Shared fixtures and mocks for all test suites
 */
import { vi } from 'vitest';

// Mock environment variables
process.env.SUPABASE_URL = 'https://test.supabase.co';
process.env.SUPABASE_KEY = 'test-key';
process.env.GROQ_API_KEY = 'test-groq-key';
process.env.NOTION_KEY = 'test-notion-key';
process.env.WORKER_URL = 'http://localhost:8001';

// Mock fetch globally
global.fetch = vi.fn();

// Global test timeout
const TEST_TIMEOUT = 30000;

beforeAll(() => {
  // Setup timeout
}, TEST_TIMEOUT);

afterAll(() => {
  // Cleanup
});

// Reset mocks between tests
beforeEach(() => {
  vi.clearAllMocks();
});

/**
 * Mock Transcript Data
 */
export const mockTranscript = {
  id: 'test-transcript-123',
  url: 'https://youtube.com/watch?v=dQw4w9WgXcQ',
  platform: 'youtube' as const,
  title: 'Test Video',
  channel: 'Test Channel',
  duration: 3600,
  language: 'en',
  text: 'This is the transcript text for testing purposes.',
  segments: [
    { start: 0, end: 10, text: 'Segment 1' },
    { start: 10, end: 20, text: 'Segment 2' }
  ],
  createdAt: new Date('2024-01-01')
};

/**
 * Mock Note Data
 */
export const mockNote = {
  id: 'test-note-123',
  transcriptId: 'test-transcript-123',
  title: 'Test Note',
  summary: 'This is a test summary',
  keyPoints: ['Point 1', 'Point 2', 'Point 3'],
  tags: ['test', 'sample'],
  sentiment: 'positive' as const,
  originalUrl: 'https://youtube.com/watch?v=dQw4w9WgXcQ',
  notionPageId: 'notion-page-123',
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-02')
};

/**
 * Mock Processing Job Data
 */
export const mockProcessingJob = {
  id: 'test-job-123',
  url: 'https://youtube.com/watch?v=dQw4w9WgXcQ',
  status: 'processing' as const,
  currentStep: 'transcribing' as const,
  progress: 50,
  createdAt: new Date()
};

/**
 * Mock Worker Response
 */
export const mockWorkerResponse = {
  success: true,
  text: 'This is the transcribed text.',
  segments: [
    { start: 0, end: 5, text: 'This is' },
    { start: 5, end: 10, text: 'the transcribed' }
  ],
  language: 'en',
  duration: 10,
  wordCount: 5,
  videoInfo: {
    id: 'dQw4w9WgXcQ',
    title: 'Test Video',
    duration: 600,
    channel: 'Test Channel'
  },
  processingTime: 1500,
  method: 'youtube_transcript_api'
};
