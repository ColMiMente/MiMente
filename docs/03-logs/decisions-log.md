# Architectural Decisions

## ADR-001: 3-Layer Transcription Fallback

### Context
We need to maximize transcription success rate for YouTube videos while minimizing API costs and processing time.

### Decision
Implement a 3-layer fallback system:
1. `youtube_transcript_api` (fastest, free)
2. `yt-dlp` subtitles (robust fallback)
3. `faster-whisper` (ML transcription, local)

### Consequences
- ✅ High success rate (>90%)
- ✅ Most videos use free/fast methods without downloading huge `.webm` audio parts.
- ✅ Whisper only for difficult cases
- ❌ More complex code path

---

## ADR-002: Clean Architecture for API

### Context
The API needs to be testable, maintainable, and ready for future microservices extraction.

### Decision
Apply Clean Architecture principles:
- `domain/` - Pure interfaces, no dependencies
- `application/` - Business logic use cases
- `infrastructure/` - External service clients

### Consequences
- ✅ Easy to test business logic in isolation
- ✅ Ready for future extraction to microservices

---

## ADR-003: SSE for Streaming Responses

### Context
Users need real-time feedback during long-running transcription tasks.

### Decision
Use Server-Sent Events (SSE) for streaming responses:
- `/process/stream-preview` - Full processing pipeline
- `/ask/stream` - RAG chat streaming

### Consequences
- ✅ Real-time progress updates
- ✅ Simpler than WebSockets

---

## ADR-004: Job Queue with Draft/Edit/Save

### Context
Video processing is long-running and users may want to edit summaries before saving.

### Decision
Implement a job queue with explicit draft/edit/save workflow:
1. Create job → Processing starts
2. Job completes → Status = "ready" with draft content
3. User edits draft through the `/jobs/:id` editor UI.
4. User saves to Notion → Status = "saved"

### Consequences
- ✅ Users can review and enforce AI transcript modification before committing
- ✅ Persistent state survives page refreshes

---

## ADR-005: Feature-Sliced Design (FSD) in Frontend

### Context
The frontend was previously a flat structure (`src/components`, `src/services`), which created implicit dependencies and made new features hard to implement.

### Decision
Adopt Feature-Sliced Design (FSD) customized for Astro. Components, state, and services are colocated inside `apps/web/src/views/<feature-name>`.

### Consequences
- ✅ Eradicates spaghetti code.
- ✅ Highly modular view code that handles its own specific APIs.
- ❌ Initial learning curve for folder discovery. 

---

## ADR-006: Multi-User Per-Account Notion Gates

### Context
A global `.env` configuration for `NOTION_KEY` meant only a single workspace could be linked, bottlenecking the system as an actual multi-user app.

### Decision
Deprecate the `.env` Notion setup. Implement an `/integrations` API utilizing `user_integrations` and restrict navigation/saving using Auth Contexts.

### Consequences
- ✅ Actual SaaS-scale multi-user functionality.
- ✅ Higher security with encrypted keys per user.
- ❌ Requires a check middleware to throw 403s when Notion is absent.

---

## ADR-007: Dynamic Multi-Provider AI (Gemini, Groq)

### Context
Summarization relied only on Groq, which could reach token limits. Users also want to run their own preferred models depending on their tasks.

### Decision
Migrate the static Groq API client to a Dynamic LLM Factory in `infrastructure/ai-client.ts`. Support round-robin fallbacks starting with user-provided `Gemini` or `Groq` keys stored in database.

### Consequences
- ✅ Higher availability during mass jobs ingestion.
- ✅ Empowers user to define logic costs.

---

## ADR-008: Strict Gemini Summary Routing and No-Quota Consumption

### Context
Users selecting Gemini mode expect two guarantees:
1. Free daily quota must not be consumed.
2. Summary generation must actually run through Gemini with consistent prompt instructions.

### Decision
For per-user Gemini summary paths (`summarizeForUser` and `streamSummarizeForUser`), enforce strict Gemini provider execution without silent fallback to round-robin providers. Also centralize summary prompt building and use effective settings for `ai.prompt.summary` and `ai.summary.gem_instruction`.

### Consequences
- ✅ Eliminates accidental free-tier quota usage in Gemini summary flows.
- ✅ Improves predictability of provider routing for dashboard/jobs summary generation.
- ✅ Reduces prompt drift by unifying prompt composition.
- ❌ If Gemini is unavailable, strict paths now return provider errors instead of silently falling back.

---

## ADR-009: Reuse Jobs Editor for Research-Topic Summaries

### Context
We introduced a new topic-based research summary workflow. Creating a parallel editor would duplicate UX and increase maintenance complexity.

### Decision
Use `POST /jobs/research` and keep the existing jobs queue + `/jobs/:id` editor lifecycle. Research jobs use a `research://topic/...` URL marker and aggregate sources from Crossref, OpenAlex, and Wikipedia before summary generation.

### Consequences
- ✅ Faster implementation with a consistent editing UX across source types.
- ✅ Single editor surface for manual markdown edits, AI re-summarize, tags, and Notion save.
- ❌ Some editor affordances (for example transcript copy) are less intuitive for non-video jobs and may need contextual polish later.
