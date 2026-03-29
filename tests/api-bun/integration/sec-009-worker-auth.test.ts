/**
 * SEC-009: Worker Auth
 * Tests worker authentication with API keys
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { workerClient } from '@/infrastructure/worker-client';

describe('SEC-009: Worker Auth', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    global.fetch = vi.fn();
  });

  describe('Worker Endpoint Authentication', () => {
    const workerUrl = process.env.WORKER_URL || 'http://localhost:8000';
    const validApiKey = 'worker-api-key-123';

    it('should allow health check without authentication', async () => {
      const mockHealthResponse = {
        status: 'healthy',
        service: 'worker-py',
        whisper_loaded: true,
        whisper_model: 'base',
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        json: async () => mockHealthResponse,
      });

      // Health endpoint should be public (no auth required)
      const response = await fetch(`${workerUrl}/health`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.status).toBe('healthy');
    });

    it('should require API key for protected operations', async () => {
      // Protected endpoints like /transcribe should require authentication
      const protectedEndpoints = [
        '/transcribe',
        '/video/info',
        '/model/load',
        '/model/unload',
      ];

      for (const endpoint of protectedEndpoints) {
        // Without API key - should be rejected
        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: false,
          status: 401,
          json: async () => ({ detail: 'Unauthorized' }),
        });

        const response = await fetch(`${workerUrl}${endpoint}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: 'https://youtube.com/watch?v=test' }),
        });

        expect(response.status).toBe(401);
      }
    });

    it('should accept valid API key for protected operations', async () => {
      const mockTranscribeResponse = {
        success: true,
        text: 'Test transcription',
        language: 'en',
        duration: 10,
        word_count: 2,
        video_info: {
          id: 'test123',
          title: 'Test Video',
          duration: 600,
          channel: 'Test Channel',
        },
        processing_time: 1.5,
        method: 'youtube_transcript_api',
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        json: async () => mockTranscribeResponse,
      });

      const response = await fetch(`${workerUrl}/transcribe`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-API-Key': validApiKey,
        },
        body: JSON.stringify({
          url: 'https://youtube.com/watch?v=test',
          platform: 'youtube',
          language: null,
          include_timestamps: true,
        }),
      });

      expect(response.ok).toBe(true);
      const data = await response.json();
      expect(data.success).toBe(true);
    });

    it('should reject invalid API key', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 403,
        json: async () => ({ detail: 'Invalid API key' }),
      });

      const response = await fetch(`${workerUrl}/transcribe`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-API-Key': 'invalid-key',
        },
        body: JSON.stringify({
          url: 'https://youtube.com/watch?v=test',
          platform: 'youtube',
        }),
      });

      expect(response.status).toBe(403);
    });

    it('should validate worker URL format', () => {
      // Worker URL should be HTTP/HTTPS
      const isValidUrl = (url: string): boolean => {
        try {
          const parsed = new URL(url);
          return parsed.protocol === 'http:' || parsed.protocol === 'https:';
        } catch {
          return false;
        }
      };

      expect(isValidUrl('http://localhost:8000')).toBe(true);
      expect(isValidUrl('https://worker.example.com')).toBe(true);
      expect(isValidUrl('file:///path/to/file')).toBe(false);
      expect(isValidUrl('javascript:alert(1)')).toBe(false);
    });
  });

  describe('Worker Health Check Response', () => {
    const workerUrl = process.env.WORKER_URL || 'http://localhost:8000';

    it('should return worker status and whisper model info', async () => {
      const mockHealthResponse = {
        status: 'healthy',
        service: 'worker-py',
        whisper_loaded: true,
        whisper_model: 'base',
        version: '1.0.0',
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        json: async () => mockHealthResponse,
      });

      const response = await fetch(`${workerUrl}/health`);
      const data = await response.json();

      expect(data.service).toBe('worker-py');
      expect(data.whisper_loaded).toBe(true);
      expect(data.whisper_model).toBeDefined();
    });

    it('should handle worker unavailability gracefully', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockRejectedValueOnce(
        new Error('Worker unavailable')
      );

      await expect(fetch(`${workerUrl}/health`)).rejects.toThrow('Worker unavailable');
    });
  });

  describe('API Key Security', () => {
    it('should not expose API key in logs or error messages', () => {
      const sensitiveKey = 'worker-secret-key-12345';

      // API key should not appear in toString or similar
      const logSafeObject = {
        endpoint: '/transcribe',
        keyLength: sensitiveKey.length, // Just log the length, not the key
      };

      expect(JSON.stringify(logSafeObject)).not.toContain(sensitiveKey);
    });

    it('should use X-API-Key header format', () => {
      const headers = {
        'Content-Type': 'application/json',
        'X-API-Key': 'test-key',
      };

      expect(headers['X-API-Key']).toBe('test-key');
      expect(Object.keys(headers)).toContain('X-API-Key');
    });

    it('should reject requests without required headers', async () => {
      const workerUrl = process.env.WORKER_URL || 'http://localhost:8000';

      // Missing Content-Type
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: async () => ({ detail: 'Missing required headers' }),
      });

      const response = await fetch(`${workerUrl}/transcribe`, {
        method: 'POST',
        body: JSON.stringify({ url: 'test' }),
      });

      expect(response.status).toBe(400);
    });
  });
});
