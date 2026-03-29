# Implementation Log

## 2026-03-28: Research Summaries from Topic Prompt

### Changes
- **Feature**: Added Dashboard Research mode for topic-based summary creation.
- **Feature**: Added `POST /jobs/research` with `topic` + optional `customPrompt` payload.
- **Feature**: Added research source aggregation service using Crossref, OpenAlex, and Wikipedia.
- **Feature**: Added `ai.prompt.research` system setting migration for citation-oriented summary policy.
- **Behavior**: Research jobs reuse the same queue and `/jobs/:id` editor lifecycle as YouTube jobs.

### Impact
- Adds a second creation path without a YouTube URL dependency.
- Preserves UX consistency by reusing the existing jobs editor and save workflow.
- Improves grounding by using multi-source evidence and explicit references in generated summaries.

## 2026-03-28: Gemini Mode Hardening (Quota Isolation + Prompt Reliability)

### Changes
- **Fix**: Hardened `apps/api-bun/src/infrastructure/ai-client.ts` so free-tier quota is skipped whenever provider mode is effectively `gemini` for the user.
- **Fix**: Added strict execution path for per-user Gemini summary calls (`streamSummarizeForUser` and `summarizeForUser`) to avoid silent fallback to round-robin providers.
- **Refactor**: Centralized summary prompt composition in reusable helpers (`getSummarySystemPrompt`, `composeSummaryPrompt`, `buildSummaryMessages`).
- **Behavior**: Summary prompt now consistently uses effective settings (`ai.prompt.summary` and `ai.summary.gem_instruction`) and merges optional user instructions while preserving professional tone constraints.

### Impact
- Prevents unintended free quota consumption when users are in Gemini mode.
- Reduces risk of non-Gemini routing for summary generation in jobs and resummarize flows.
- Improves consistency and maintainability of prompt construction logic.

## Q1 2026: FSD, Multi-User, and AI Routing Refactors

### Changes
- **Refactor**: Re-architected frontend application from a monolithic components folder to a Feature-Sliced Design (`src/views/*`).
- **Feature**: Multi-Provider AI (Gemini, Groq, Cerebras) defined per-user as fallbacks.
- **Feature**: Per-User integrations routing (eliminating global `.env` Notion configs).
- **Feature**: Advanced Jobs Editor with AI Transcript Re-Summarization, Transcription direct copying, and AI tag visualization.
- **UX**: Implemented ViewTransitions across Astro MPA shells and responsive full-width containers.

---

## 2026-03-27: Notion-Supabase Indexing Sync Status and Detection Update

### Changes
- **Feature**: `/index/status` now reports Notion source count and sync gap metrics to expose indexing drift against Supabase.
- **Behavior**: Incremental detection now uses user-scoped Notion credentials, aligned with per-user integrations.
- **Optimization**: Metadata-first sync checks are used for status and incremental detection, avoiding full-content reads during detection flows.

### Impact
- Faster status/detection checks with lower Notion read volume.
- Better observability of per-user indexing sync health.

---

## 2026-01-26: Refactorización de Transcripciones YouTube

### Changes
- **Fix**: Solucionado error "Requested format is not available" en yt-dlp
- **Fix**: Corregido manejo de excepciones de `youtube_transcript_api`
- **Feature**: Nuevo método `get_video_info_safe()` que no falla si no puede obtener metadatos
- **Feature**: Mejor logging con emojis para debugging

### Files Changed
- `apps/worker-py/app/services/youtube_transcript_service.py` - Refactored fallback logic
- `apps/worker-py/app/services/youtube_downloader.py` - Added `get_video_info_safe()`

### Testing
- YouTube transcription tested with multiple videos
- Fallback chain verified

---

## Earlier Development

See `YOUTUBE_TRANSCRIPTS_PLAN.md` in the project root for the original design document.
