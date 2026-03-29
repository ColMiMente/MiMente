/**
 * useStreamingChat Hook
 * Hook para manejar chat con streaming SSE
 */

import { useState, useCallback, useRef } from 'react';
import { API_URL as GLOBAL_API_URL } from '../lib/config';
import { getAuthHeaders } from '../lib/api-client';

interface StreamSource {
  id: string;
  title: string;
  url?: string;
  notionUrl?: string;
  jobId?: string;
  jobHref?: string;
  similarity?: number;
  excerpt?: string;
  excerpts?: string[];
}

interface StreamMetadata {
  tokensUsed?: number;
  provider?: string;
  method?: 'semantic' | 'notion_direct';
  chunksUsed?: number;
}

interface UseStreamingChatOptions {
  apiUrl?: string;
  useSemantic?: boolean;
  threshold?: number;
}

export type StreamPhase = 'searching' | 'found' | 'generating' | null;

function dedupeSourcesById(sources: StreamSource[]): StreamSource[] {
  return Array.from(new Map(sources.map(source => [source.id, source])).values());
}

export function useStreamingChat(options: UseStreamingChatOptions = {}) {
  const {
    apiUrl = GLOBAL_API_URL,
    useSemantic = true,
    threshold = 0.5
  } = options;

  const [isStreaming, setIsStreaming] = useState(false);
  const [streamedContent, setStreamedContent] = useState('');
  const [sources, setSources] = useState<StreamSource[]>([]);
  const [metadata, setMetadata] = useState<StreamMetadata | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [streamPhase, setStreamPhase] = useState<StreamPhase>(null);

  const abortControllerRef = useRef<AbortController | null>(null);

  const startStream = useCallback(async (
    question: string,
    categoryId?: string,
    customThreshold?: number
  ) => {
    // Cancelar stream anterior si existe
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    // Reset state
    setIsStreaming(true);
    setStreamedContent('');
    setSources([]);
    setMetadata(null);
    setError(null);
    setStreamPhase('searching');

    abortControllerRef.current = new AbortController();

    try {
      const params = new URLSearchParams();
      params.append('question', question);
      if (categoryId) params.append('categoryId', categoryId);

      let endpoint: string;
      if (useSemantic) {
        params.append('threshold', String(customThreshold ?? threshold));
        endpoint = `${apiUrl}/ask/semantic/stream?${params}`;
      } else {
        endpoint = `${apiUrl}/ask/stream?${params}`;
      }

      const authHeaders = await getAuthHeaders();

      const response = await fetch(endpoint, {
        signal: abortControllerRef.current.signal,
        headers: {
          'Accept': 'text/event-stream',
          ...authHeaders,
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error('No response body');
      }

      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();

        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;

          try {
            const data = JSON.parse(line.slice(6));

            switch (data.type) {
              case 'token':
                setStreamPhase('generating');
                setStreamedContent(prev => prev + data.content);
                break;

              case 'sources':
                setSources(dedupeSourcesById(data.sources || []));
                setStreamPhase(prev => prev === 'searching' ? 'found' : prev);
                break;

              case 'done':
                setMetadata({
                  tokensUsed: data.tokensUsed,
                  provider: data.provider,
                  method: data.method,
                  chunksUsed: data.chunksUsed,
                });
                break;

              case 'error':
                setError(data.error);
                break;
            }
          } catch {
            // Ignorar líneas JSON inválidas
          }
        }
      }

    } catch (err) {
      if ((err as Error).name === 'AbortError') {
        // Stream cancelado, no es error
        return;
      }
      setError((err as Error).message);
    } finally {
      setIsStreaming(false);
      setStreamPhase(null);
      abortControllerRef.current = null;
    }
  }, [apiUrl, useSemantic, threshold]);

  const stopStream = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsStreaming(false);
  }, []);

  const reset = useCallback(() => {
    stopStream();
    setStreamedContent('');
    setSources([]);
    setMetadata(null);
    setError(null);
    setStreamPhase(null);
  }, [stopStream]);

  return {
    isStreaming,
    streamedContent,
    sources,
    metadata,
    error,
    streamPhase,
    startStream,
    stopStream,
    reset,
  };
}
