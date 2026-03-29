# Configuration Reference

## Environment Variables

### Required Variables

| Variable | Description | Example |
|----------|-------------|---------|
| `SUPABASE_URL` | Supabase project URL | `https://xxx.supabase.co` |
| `SUPABASE_SERVICE_KEY` | Supabase service role key (enables system RLS bypass)| `eyJ...` |
| `PUBLIC_SUPABASE_URL` | Public Supabase URL (for frontend) | `https://xxx.supabase.co` |
| `PUBLIC_SUPABASE_ANON_KEY` | Public anon key | `eyJ...` |
| `WORKER_URL` | Worker service URL | `http://worker-py:8000` |

### System Fallbacks & Optionals

| Variable | Default | Description |
|----------|---------|-------------|
| `GROQ_API_KEY` | - | Global AI used as a system-fallback if a user has no tokens |
| `CEREBRAS_API_KEY` | - | Secondary fallback AI endpoint |
| `COHERE_API_KEY` | - | Vector Embedding operations |
| `FRONTEND_PORT` | `4322` | Frontend UI port mapping |

> **DEPRECATION WARNING:** `NOTION_KEY`, `NOTION_DATABASE_ID`, and static `USER_ID` keys are strictly deprecated. They have been migrated to the Supabase database. Each user establishes their Notion integrations directly in the frontend `/profile` component.

## Database & Multi-User Architecture

### Notion Interactions (Per-User)
A dedicated `user_integrations` table securely manages each independent user's API tokens. The backend queries this table internally when constructing `NotionClient`, dropping the need to check `.env` values.

### Categories Table (RLS Enabled)
```sql
CREATE TABLE categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);
```

### Tags Table
```sql
CREATE TABLE tags (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);
```

### Jobs Table
```sql
CREATE TABLE processing_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  url TEXT NOT NULL,
  status TEXT DEFAULT 'pending',
  video_title TEXT,
  summary_markdown TEXT,
  ai_tags JSONB,
  notion_page_id TEXT,
  error TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);
```

## System Settings for Research Summaries

The research summary flow is configured through database settings (not environment variables).

### Key: `ai.prompt.research`

- Scope: `system_settings` default, overridable in `user_settings`
- Purpose: baseline instruction policy for topic-based research summaries
- Used by: `POST /jobs/research` processing pipeline

Notes:
- This prompt should enforce evidence-first writing, explicit uncertainty, and references.
- Per-job `customPrompt` refines behavior but should not replace the base policy.
