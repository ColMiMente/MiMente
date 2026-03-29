import { describe, expect, it } from 'vitest';
import {
  formatJobFailureBadgeMessage,
  formatJobProcessingError,
} from '../../../../apps/web/src/views/jobs/lib/formatJobProcessingError';

describe('Jobs error message formatting', () => {
  it('returns the exact failed job line for Gemini quota exceeded', () => {
    const rawError = 'Error: Google Gemini API rechazó la petición (HTTP 429): [{"error":{"code":429,"message":"You exceeded your current quota"}}]';

    const result = formatJobFailureBadgeMessage(rawError);

    expect(result).toBe('❌ Gemini no esta disponible por limite de cuota.');
  });

  it('returns professional detailed message for Gemini quota exceeded', () => {
    const rawError = 'Error: Google Gemini API rechazó la petición (HTTP 429): [{"error":{"code":429,"message":"You exceeded your current quota"}}]';

    const result = formatJobProcessingError(rawError, 'detailed');

    expect(result).toContain('No hemos podido procesar este video con Gemini');
    expect(result).toContain('limite de cuota');
  });
});
