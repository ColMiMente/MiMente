/**
 * useDashboard Hook
 * Maneja la lógica de procesamiento síncrono de videos
 * 
 * REGLA: Los hooks son el ÚNICO lugar donde se conectan stores y services
 */

import { useState, useCallback } from 'react';
import { apiFetch } from '@/lib/api-client';

// ============ TYPES ============

export type ProcessingStep =
  | 'idle'
  | 'downloading'
  | 'transcribing'
  | 'summarizing'
  | 'analyzing'
  | 'saving'
  | 'indexing'
  | 'done'
  | 'error';

export interface NoteResult {
  id: string;
  title: string;
  summary: string;
  keyPoints: string[];
  tags: string[];
  sentiment: 'positive' | 'negative' | 'neutral';
  originalUrl: string;
  notionPageId?: string;
}

export interface UseDashboardResult {
  // Estado
  currentStep: ProcessingStep;
  progress: number;
  error: string | undefined;
  result: NoteResult | null;
  isProcessing: boolean;

  // Acciones
  processVideo: (url: string) => Promise<void>;
  reset: () => void;
}

// ============ HOOK ============

export function useDashboard(): UseDashboardResult {
  const [currentStep, setCurrentStep] = useState<ProcessingStep>('idle');
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | undefined>();
  const [result, setResult] = useState<NoteResult | null>(null);

  const isProcessing =
    currentStep !== 'idle' && currentStep !== 'done' && currentStep !== 'error';

  const processVideo = useCallback(async (url: string) => {
    setError(undefined);
    setResult(null);
    setCurrentStep('downloading');
    setProgress(0);

    try {
      const progressSteps: ProcessingStep[] = [
        'downloading',
        'transcribing',
        'summarizing',
        'analyzing',
        'saving',
        'indexing',
      ];

      let stepIndex = 0;
      const progressInterval = setInterval(() => {
        if (stepIndex < progressSteps.length - 1) {
          stepIndex++;
          setCurrentStep(progressSteps[stepIndex]);
          setProgress(Math.min((stepIndex / progressSteps.length) * 100, 95));
        }
      }, 8000);

      const response = await apiFetch('/process', {
        method: 'POST',
        body: JSON.stringify({ url, saveToNotion: true }),
      });

      clearInterval(progressInterval);

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Error procesando el video');
      }

      setResult({
        id: data.note.id,
        title: data.note.title,
        summary: data.note.summary,
        keyPoints: data.note.keyPoints,
        tags: data.note.tags,
        sentiment: data.note.sentiment,
        originalUrl: data.note.originalUrl,
        notionPageId: data.note.notionPageId,
      });
      setProgress(100);
      setCurrentStep('done');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error desconocido');
      setCurrentStep('error');
    }
  }, []);

  const reset = useCallback(() => {
    setCurrentStep('idle');
    setProgress(0);
    setError(undefined);
    setResult(null);
  }, []);

  return {
    // Estado
    currentStep,
    progress,
    error,
    result,
    isProcessing,

    // Acciones
    processVideo,
    reset,
  };
}
