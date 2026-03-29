import { supabase } from './supabase';

let sessionReady: Promise<void> | null = null;

function waitForSessionReady(): Promise<void> {
  if (sessionReady) return sessionReady;

  sessionReady = new Promise<void>((resolve) => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'INITIAL_SESSION') {
        subscription.unsubscribe();
        resolve();
      }
    });

    setTimeout(() => {
      subscription.unsubscribe();
      resolve();
    }, 5000);
  });

  return sessionReady;
}

export async function getAuthHeaders(): Promise<Record<string, string>> {
  await waitForSessionReady();
  const { data: { session } } = await supabase.auth.getSession();
  if (session?.access_token) {
    return { Authorization: `Bearer ${session.access_token}` };
  }
  return {};
}

export async function apiFetch(path: string, options: RequestInit = {}): Promise<Response> {
  const headers = await getAuthHeaders();
  const response = await fetch(`/api${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...headers,
      ...options.headers,
    },
  });

  if (response.status === 401) {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      window.location.href = '/login';
    }
    throw new Error('Unauthorized');
  }

  return response;
}
