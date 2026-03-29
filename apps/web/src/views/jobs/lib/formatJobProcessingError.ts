export type JobErrorMessageVariant = 'detailed' | 'compact';

function normalizeError(errorMessage?: string | null): string {
  if (!errorMessage) {
    return '';
  }

  return errorMessage.replace(/^Error:\s*/i, '').trim();
}

function looksLikeGeminiRejection(error: string): boolean {
  return /Google Gemini API rechaz[oó] la petici[oó]n|gemini/i.test(error);
}

function looksLikeRateLimit(error: string): boolean {
  return /HTTP\s*429|quota exceeded|rate limit|RESOURCE_EXHAUSTED/i.test(error);
}

function looksLikeBillingIssue(error: string): boolean {
  return /billing|plan and billing|facturaci[oó]n|plan/i.test(error);
}

export function formatJobProcessingError(
  errorMessage?: string | null,
  variant: JobErrorMessageVariant = 'detailed',
): string {
  const normalized = normalizeError(errorMessage);

  if (!normalized) {
    return variant === 'compact'
      ? 'No se pudo completar el procesamiento.'
      : 'No se pudo completar el procesamiento del video. Intentalo de nuevo en unos minutos.';
  }

  if (looksLikeGeminiRejection(normalized) && looksLikeRateLimit(normalized)) {
    return variant === 'compact'
      ? 'Gemini no esta disponible por limite de cuota.'
      : 'No hemos podido procesar este video con Gemini porque la API alcanzo su limite de cuota. Revisa tu plan y facturacion en Google AI, o cambia temporalmente a un modelo gratuito y vuelve a intentarlo.';
  }

  if (looksLikeGeminiRejection(normalized) && looksLikeBillingIssue(normalized)) {
    return variant === 'compact'
      ? 'Gemini requiere revisar plan o facturacion.'
      : 'Gemini rechazo la solicitud por configuracion de plan o facturacion. Verifica la cuenta de Google AI y vuelve a ejecutar el procesamiento.';
  }

  if (/Daily free AI quota exceeded/i.test(normalized)) {
    return variant === 'compact'
      ? 'Cuota diaria gratuita agotada.'
      : 'La cuota diaria de IA gratuita se ha agotado. Espera al siguiente reinicio diario o cambia a Gemini para continuar.';
  }

  if (normalized.length > 220) {
    return variant === 'compact'
      ? 'No se pudo procesar el video. Reintenta en unos minutos.'
      : 'No se pudo completar el procesamiento por un error temporal del proveedor de IA. Intenta de nuevo en unos minutos.';
  }

  return variant === 'compact' ? normalized : `No se pudo completar el procesamiento del video: ${normalized}`;
}

export function formatJobFailureBadgeMessage(errorMessage?: string | null): string {
  return `❌ ${formatJobProcessingError(errorMessage, 'compact')}`;
}
