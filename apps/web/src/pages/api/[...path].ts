/**
 * API Proxy Catch-All
 * 
 * Este endpoint maneja TODAS las peticiones a /api/* y las redirige
 * al backend interno (api-bun). Funciona en:
 * 
 * - Desarrollo local: http://localhost:3000 (o API_INTERNAL_URL)
 * - Producción Docker: http://api-bun:3000 (red interna de Docker)
 * - mimente.online: Mismo comportamiento via red Docker
 * 
 * Método: Catch-All con [...path].ts
 * SSR Mode: Requerido (no prerenderizar)
 */

import type { APIRoute } from 'astro';

// URL del backend - usa process.env para variables privadas en SSR
// En Docker: API_INTERNAL_URL=http://api-bun:3000
// En local sin Docker: http://localhost:3000
const getBackendUrls = () => {
  const envUrl = process.env.API_INTERNAL_URL;
  const defaults = ['http://localhost:3000', 'http://api-bun:3000'];

  const urls = [envUrl, ...defaults].filter((url): url is string => Boolean(url));
  return [...new Set(urls)];
};

/**
 * Headers que NO deben ser copiados del request original
 */
const EXCLUDED_HEADERS = new Set([
  'host',
  'connection',
  'keep-alive',
  'transfer-encoding',
  'upgrade',
  'expect',
  'content-length', // Lo recalculamos si hay body
]);

/**
 * Copia los headers relevantes del request original
 */
function copyHeaders(originalHeaders: Headers): Record<string, string> {
  const headers: Record<string, string> = {};

  originalHeaders.forEach((value, key) => {
    if (!EXCLUDED_HEADERS.has(key.toLowerCase())) {
      headers[key] = value;
    }
  });

  return headers;
}

function getProxyTimeoutMs(path: string, method: string): number {
  if (path.startsWith('ask/stream')) return 0;
  if (path.startsWith('worker/preload')) return 10 * 60 * 1000;
  if (path.startsWith('index/trigger') && method === 'POST') return 5 * 60 * 1000;
  if (path.startsWith('index/status')) return 8_000;
  if (path.startsWith('index/pages')) return 12_000;
  return 20_000;
}

/**
 * Maneja el proxy de la petición al backend
 */
async function proxyRequest(request: Request, path: string): Promise<Response> {
  const backendUrls = getBackendUrls();
  const url = new URL(request.url);

  // Construir URL del backend: /api/health -> /health
  const backendPath = path || '';
  let timeoutId: ReturnType<typeof setTimeout> | null = null;
  let lastError: unknown = null;
  let lastTargetUrl = '';

  console.log(`[API Proxy] ${request.method} /api/${backendPath} -> [${backendUrls.join(', ')}]`);

  for (const backendUrl of backendUrls) {
    const targetUrl = `${backendUrl}/${backendPath}${url.search}`;
    lastTargetUrl = targetUrl;

    try {
    // Preparar headers
    const headers = copyHeaders(request.headers);

    // Preparar body (solo para métodos que lo soportan)
    let body: BodyInit | null = null;
    const hasBody = ['POST', 'PUT', 'PATCH'].includes(request.method);

    if (hasBody) {
      const contentType = request.headers.get('content-type') || '';

      if (contentType.includes('application/json')) {
        // JSON body
        body = await request.text();
        headers['content-type'] = 'application/json';
      } else if (contentType.includes('multipart/form-data')) {
        // Form data - mantener original
        body = await request.arrayBuffer();
      } else if (contentType.includes('application/x-www-form-urlencoded')) {
        // URL encoded form
        body = await request.text();
      } else {
        // Default: intentar como texto
        body = await request.text();
      }
    }

    const acceptsSse = (request.headers.get('accept') || '').includes('text/event-stream');
    const isStreamingRoute = path.endsWith('ask/stream');

    const controller = (!acceptsSse && !isStreamingRoute) ? new AbortController() : undefined;
    const timeoutMs = getProxyTimeoutMs(backendPath, request.method);
    timeoutId = controller
      ? setTimeout(() => controller.abort(), timeoutMs)
      : null;

    // Hacer la petición al backend
    const response = await fetch(targetUrl, {
      method: request.method,
      headers,
      body,
      signal: controller?.signal,
    });

    if (timeoutId) {
      clearTimeout(timeoutId);
    }

    // Copiar headers de respuesta (excepto algunos problemáticos)
    const responseHeaders = new Headers();
    response.headers.forEach((value, key) => {
      // Evitar headers problemáticos
      if (!['transfer-encoding', 'connection', 'keep-alive'].includes(key.toLowerCase())) {
        responseHeaders.set(key, value);
      }
    });

    // Manejar streaming (SSE) - importante para /ask/stream
    const contentType = response.headers.get('content-type') || '';

    if (contentType.includes('text/event-stream')) {
      // SSE: Pasar el stream directamente
      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers: responseHeaders,
      });
    }

    // Respuesta normal: buffer completo
    const responseBody = await response.arrayBuffer();

    return new Response(responseBody, {
      status: response.status,
      statusText: response.statusText,
      headers: responseHeaders,
    });
    } catch (error) {
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
      lastError = error;
      console.error(`[API Proxy] Error proxying to ${targetUrl}:`, error);
      continue;
    }
  }

  const isTimeout = lastError instanceof Error && lastError.name === 'AbortError';

  return new Response(
    JSON.stringify({
      error: isTimeout ? 'Backend timeout' : 'Backend unavailable',
      message: isTimeout
        ? 'El backend tardó demasiado en responder'
        : (lastError instanceof Error ? lastError.message : 'Unknown error'),
      target: lastTargetUrl,
      triedTargets: backendUrls,
    }),
    {
      status: isTimeout ? 504 : 502,
      headers: { 'Content-Type': 'application/json' },
    }
  );
}

// Extraer el path de los params
const getPath = (params: Record<string, string | undefined>): string => {
  const pathParam = params.path;
  if (Array.isArray(pathParam)) {
    return pathParam.join('/');
  }
  return pathParam || '';
};

// GET /api/*
export const GET: APIRoute = async ({ params, request }) => {
  return proxyRequest(request, getPath(params));
};

// POST /api/*
export const POST: APIRoute = async ({ params, request }) => {
  return proxyRequest(request, getPath(params));
};

// PUT /api/*
export const PUT: APIRoute = async ({ params, request }) => {
  return proxyRequest(request, getPath(params));
};

// PATCH /api/*
export const PATCH: APIRoute = async ({ params, request }) => {
  return proxyRequest(request, getPath(params));
};

// DELETE /api/*
export const DELETE: APIRoute = async ({ params, request }) => {
  return proxyRequest(request, getPath(params));
};

// OPTIONS /api/* (para CORS preflight)
export const OPTIONS: APIRoute = async ({ params, request }) => {
  return proxyRequest(request, getPath(params));
};

// Asegurar que este endpoint sea SSR (no prerenderizado)
export const prerender = false;
