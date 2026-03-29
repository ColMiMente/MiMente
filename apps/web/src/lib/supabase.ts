/**
 * Supabase Client
 * Cliente base de Supabase - solo configuración
 * 
 * NOTA: Las operaciones de auth y CRUD están en src/services/
 */

import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.PUBLIC_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.PUBLIC_SUPABASE_ANON_KEY;

type SupabaseClientInstance = ReturnType<typeof createClient>;

let client: SupabaseClientInstance | null = null;

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn('⚠️ Supabase no configurado. Añade PUBLIC_SUPABASE_URL y PUBLIC_SUPABASE_ANON_KEY al .env');
}

function getSupabaseClient(): SupabaseClientInstance {
  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error('Supabase env vars are not configured');
  }

  if (!client) {
    client = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
      },
    });
  }

  return client;
}

/**
 * Cliente Supabase configurado
 * Solo debe ser importado desde src/services/
 */
export const supabase = new Proxy({} as SupabaseClientInstance, {
  get(_target, property, receiver) {
    const resolvedClient = getSupabaseClient();
    return Reflect.get(resolvedClient, property, receiver);
  },
});
