import { expect, type APIRequestContext } from '@playwright/test';

export type AuthState = {
  accessToken: string;
  userId: string;
};

export type JsonResponse<T = unknown> = {
  status: number;
  ok: boolean;
  data: T;
  rawText: string;
};

function parseResponseBody<T>(rawText: string): T {
  if (!rawText) {
    return {} as T;
  }

  try {
    return JSON.parse(rawText) as T;
  } catch {
    return rawText as T;
  }
}

function buildHeaders(auth?: AuthState, headers?: Record<string, string>) {
  return {
    ...(auth ? { Authorization: `Bearer ${auth.accessToken}` } : {}),
    ...headers,
  };
}

export async function getJson<T = unknown>(request: APIRequestContext, path: string, auth?: AuthState, headers?: Record<string, string>) {
  const response = await request.get(`/api${path}`, {
    headers: buildHeaders(auth, headers),
  });

  const rawText = await response.text();
  const data = parseResponseBody<T>(rawText);

  return { status: response.status(), ok: response.ok(), data, rawText } satisfies JsonResponse<T>;
}

export async function sendJson<T = unknown>(request: APIRequestContext, method: 'POST' | 'PUT' | 'DELETE', path: string, body?: unknown, auth?: AuthState) {
  const response = await request.fetch(`/api${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...buildHeaders(auth),
    },
    data: body,
  });

  const rawText = await response.text();
  const data = parseResponseBody<T>(rawText);

  return { status: response.status(), ok: response.ok(), data, rawText } satisfies JsonResponse<T>;
}

export async function getSseEvents(request: APIRequestContext, path: string, auth?: AuthState) {
  const response = await request.get(`/api${path}`, {
    timeout: 180000,
    headers: buildHeaders(auth, { Accept: 'text/event-stream' }),
  });

  const rawText = await response.text();
  const events = rawText
    .split('\n')
    .filter((line) => line.startsWith('data: '))
    .map((line) => JSON.parse(line.slice(6)));

  return {
    status: response.status(),
    ok: response.ok(),
    rawText,
    events,
  };
}

export function expectSuccess(result: JsonResponse<{ success?: boolean; error?: string }>) {
  expect(result.ok, result.rawText).toBe(true);
  if (typeof result.data === 'object' && result.data !== null && 'success' in result.data) {
    expect(result.data.success, result.rawText).not.toBe(false);
  }
}
