# System State

## Current Implementation Status

### ✅ Fully Implemented

| Feature | Location | Notes |
|---------|----------|-------|
| Frontend FSD Architecture | `apps/web/src/views/*` | Structured into slices (auth, jobs, chat). ViewTransitions active. |
| Multi-User Notion Gate | `apps/api-bun/src/infrastructure/user-notion-client.ts` | Notion is strictly per-user via auth & integration checks. |
| Multi-Provider AI (Gemini, Groq) | `apps/api-bun/src/infrastructure/ai-client.ts` | Round-robin or fixed user-preferred AI fallback paths. |
| YouTube transcription (3-layer) | `apps/worker-py/app/services/youtube_transcript_service.py` | Optimized to bypass large audio downloads: youtube_transcript_api → yt-dlp → Whisper |
| Video processing pipeline | `apps/api-bun/src/application/process-url.ts` | Full ingestion orchestration workflow |
| Semantic search (HNSW pgvector) | `apps/api-bun/src/application/semantic-search.ts` | User-isolated query matches |
| Index sync status observability | `apps/api-bun/src/index.ts` (`/index/status`) | Reports Notion source count and sync gap metrics per user context. |
| Advanced Jobs Editor | `apps/web/src/views/jobs/ui/JobEditor.tsx` | Transcript copy, AI Suggested Tags visual rendering, AI Re-summarization instruction |
| Streaming responses | `apps/api-bun/src/index.ts` | Real-time SSE endpoints |
| Debug page | `apps/web/src/pages/debug.astro` | `/debug` central dashboard |

### ⚠️ Partially Implemented

| Feature | Status | Notes |
|---------|--------|-------|
| Category sync bidirectional | One-way (Notion → Supabase) | No real-time webhooks hooked to Supabase updates |

### Indexing Sync Behavior (Notion ↔ Supabase)

- `/index/status` includes Notion source count and sync gap metrics for quick drift checks.
- Incremental detection uses user-scoped Notion credentials from each authenticated integration context.
- Status and detection paths use metadata-first sync checks to avoid unnecessary full-content reads.

### ❌ Not Implemented

| Feature | Notes |
|---------|-------|
| Batch URL processing | Handles single URL at a time per user session |
| Local file transcription | Audio files parsing local paths |

## Environment Variables & Secrets

The environment scope has evolved dramatically. Globals like `NOTION_KEY` are mostly deprecated for user data (they are obtained during login), but `NOTION_API_KEY` may be present in dev scopes. 

| Variable | Required? | Location / Target | Description |
|----------|----------|-------------|-------------|
| `SUPABASE_URL` | Yes | Backend + Frontend Dev | Project host URL |
| `SUPABASE_SERVICE_KEY` | Yes | Backend only | Bypasses RLS to establish per-user sessions or migrations |
| `PUBLIC_SUPABASE_ANON_KEY` | Yes | Frontend `client-side` | Authenticates web client UI sessions |
| `GROQ_API_KEY` | Preferred | Backend system settings | High priority system LLM for fast inference |
| `CEREBRAS_API_KEY` | Optional | Backend | Alternative LLM fallback |
| `WORKER_URL` | Yes | Backend | Local Python FastAPI interface (default `http://worker-py:8000`) |
| `COHERE_API_KEY` | Yes | Backend | Multi-lingual embeddings index |

> **Note on Deprecated Variables:** `NOTION_DATABASE_ID` and `NOTION_KEY` are now collected via `/integrations/notion` dynamically. Any global setting in `system_settings` or `.env` should act as fallback specifically for internal debugging.

## Docker & Stack Configuration

- **Frontend (`web`)**: Astro port 4322 (Local dev)
- **API (`api-bun`)**: ElysiaJS port 3000
- **Python Worker (`worker-py`)**: FastAPI port 8000

## Verification

### API Health Check
```bash
curl http://localhost:3000/health
```

### Full E2E & Jobs
Log in against `http://localhost:4322`. Connect a Test Notion Workspace in `/profile`. Submit a Youtube URL mapping to a Job queue. Explore `/jobs/:id` to check the transcript extraction UI and re-summarize.

### Worker Health
The Python environment uses `faster-whisper` and `youtube_transcript_api`. Verify its status visiting `/debug` UI tools.
