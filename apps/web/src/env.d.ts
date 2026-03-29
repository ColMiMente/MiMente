/// <reference path="../.astro/types.d.ts" />
/// <reference types="astro/client" />

interface ImportMetaEnv {
  // Variables PUBLIC_* (disponibles en cliente y servidor, se "congelan" en build)
  readonly PUBLIC_SUPABASE_URL: string;
  readonly PUBLIC_SUPABASE_ANON_KEY: string;

  // Variables privadas (solo servidor, runtime)
  readonly API_INTERNAL_URL: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

