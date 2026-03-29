# Mi Mente Online Blueprint

## Identity

Mi Mente Online is a system engineered to overcome the limits of short-term memory. It allows users to practically store every video they want to remember by transforming YouTube content into structured notes in Notion. By extracting semantic structures (tags, categories, summaries) via diverse AI Providers, it guarantees quick and easy access to all stored information, thereby ending the reliance on volatile human memory.

## Status

| Area | Status | Notes |
|------|--------|-------|
| Multi-User Auth | ✅ Implemented | JWT-based, per-user RLS, Supabase Auth |
| Per-User Notion | ✅ Implemented | Each user connects their own Notion workspace; Required Gates implemented |
| User Settings | ✅ Implemented | Per-user overrides with system fallback |
| Dynamic AI Providers| ✅ Implemented | Multi-model support (Gemini, Groq, Cerebras) managed per-user |
| UI/UX Architecture| ✅ Implemented | Refactored to Feature-Sliced Design (FSD) with ViewTransitions & responsive width |
| YouTube Transcript| ✅ Implemented | 3-layer fallback: `youtube_transcript_api` → `yt-dlp` → Whisper (highly optimized) |
| Notion Integration| ✅ Implemented | Syncs notes with categories/tags via Job Accordion panels |
| Semantic Search   | ✅ Implemented | Supabase pgvector (HNSW) for isolated RAG queries |
| Job Queue & Editor| ✅ Implemented | Queue with draft/edit workflow, strict AI Re-summarize & transcript copy |
| Research Topic Summaries | ✅ Implemented | Dashboard research mode creates jobs from topic prompts with multi-source evidence and references |
| Debug Interface   | ✅ Implemented | `/debug` page for testing |

## Architecture

### High-Level Structure

```text
┌─────────────────────────────────────────────────────────────────┐
│                         BROWSER                                 │
│              (Astro Frontend + React/SolidJS Islands)           │
│         [Architected with Feature-Sliced Design / FSD]          │
└─────────────────────────┬───────────────────────────────────────┘
                          │ HTTP (Authentication via JWT Bearer)
                          ▼
┌─────────────────────────────────────────────────────────────────┐
│                    API ORCHESTRATOR (Bun)                       │
│                    apps/api-bun:3000                            │
│  ┌────────────────────────────────────────────────────────────┐ │
│  │ ElysiaJS Routes                                            │ │
│  │  • /process/* — Video processing workflow                  │ │
│  │  • /jobs/* — Job queue management + AI resummario          │ │
│  │  • /ask/* — RAG chat endpoints                             │ │
│  │  • /index/* — Semantic indexing                            │ │
│  │  • /notes/* — Notion operations                            │ │
│  └────────────────────────────────────────────────────────────┘ │
│  ┌────────────────────────────────────────────────────────────┐ │
│  │ Use Cases (Clean Architecture)                             │ │
│  │  • processUrl, askBrain, notionIndexer, semanticSearch     │ │
│  └────────────────────────────────────────────────────────────┘ │
│  ┌────────────────────────────────────────────────────────────┐ │
│  │ Infrastructure                                             │ │
│  │  • auth-middleware — JWT validation, derives userId        │ │
│  │  • user-notion-client (Per-user Notion configs)            │ │
│  │  • aiClient (Dynamic providers: Gemini/Groq/Cerebras)      │ │
│  │  • workerClient (Python FastAPI calls)                     │ │
│  └────────────────────────────────────────────────────────────┘ │
└────────┬──────────────────┬───────────────────────┬────────────┘
         │ HTTP             │ HTTP                  │ SQL
         ▼                  ▼                       ▼
┌─────────────────┐  ┌─────────────────┐  ┌─────────────────────────┐
│  WORKER (Python)│  │    NOTION API   │  │    SUPABASE (pgvector)  │
│  apps/worker-py │  │                 │  │  • auth & per-user RLS  │
│  :8000          │  │  Per-User Keys  │  │  • profiles & jobs      │
└─────────────────┘  └─────────────────┘  └─────────────────────────┘
```

### Frontend Architecture (FSD)

```text
apps/web/src/
├── app/              # Global initialization, routing layouts
├── views/            # Vistas aisladas (Feature-sliced: auth, jobs, chat...)
│   ├── auth/         # Autenticación, registro, recuperación
│   ├── chat/         # Interfaces de RAG y Stream
│   ├── jobs/         # Edición avanzada de trabajos e IA
│   └── categories/   # Sincronización de taxonomía con Notion
├── shared/           # Elementos agnósticos (UI global, cliente API)
│   ├── ui/           # Diseño responsivo y ViewTransitions
│   └── api/          # Cliente API global (JWT interceptors)
└── pages/            # Astro "Shells" (Enrutamiento delegando en Vistas)
```

## Implemented Core Features

- **Video Processing Pipeline**: URL extraction without full audio download → Subtitle extraction → Transcribe → Summarize via User Preferred AI → Jobs Queue Draft.
- **Research Summary Pipeline**: Topic prompt → Source aggregation (Crossref, OpenAlex, Wikipedia) → Citation-oriented summary generation → Jobs Queue Draft.
- **Advanced Jobs Editor**: Enables direct clipboard copying of full transcripts, previews AI-suggested categories/tags visually, and exposes an AI Re-summarize instruction field.
- **Feature-Sliced Design UI**: Solves the previous monolithic spaghetti architecture, enforcing modular views that handle their own states and APIs. 
- **ViewTransitions & Flexibility**: Full-width container capabilities enhancing the mobile-first CSS architecture for desktop density.

## API Endpoints (Highlighted)

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/process/stream-preview` | GET | Stream processing with SSE |
| `/jobs/research` | POST | Create a research job from topic + optional custom prompt |
| `/jobs/:id/save` | POST | Save processed job specifically to user's Notion |
| `/jobs/:id/resummarize` | POST | Instruction-driven AI rewrite utilizing transcript |
| `/ask/stream` | GET | RAG chat streaming mode |
| `/index/trigger` | POST | Trigger Notion → Supabase sync |
| `/me`, `/account`, `/settings` | GET/PUT/DEL | Secure User states & properties |
| `/integrations/notion` | POST/DELETE | Connect/disconnect Per-User Notion workspace |

## Future Direction

- Batch URL processing (Task Queues)
- Multi-format audio processing offline
- Advanced prompt personalization in Settings

## Key Decisions

| Decision | Rationale |
|----------|-----------|
| **FSD Frontend Refactor** | Scalability. A flat `components/`, `stores/`, `services/` broke when adding complex job modules. (ADR-005) |
| **Per-User Integrations** | A global Notion and global AI provider blocked true multi-user functionality. Moving keys to Database fixed this. (ADR-006) |
| **3-Layer Transcription** | Maximizes success rate using free APIs (`youtube_transcript_api`) first, saving expensive local Whisper tasks for edge cases. (ADR-001) |
| **SSE for Streaming** | Gives responsive UI/UX feedback easily without WebSocket state overhead. (ADR-003) |
| **ViewTransitions** | Preserves state visual continuity across Astro MPA logic. |

## Multi-User Architecture Deep Dive

### Data Isolation
- RLS enforced globally with `TO authenticated` and `(select auth.uid())`.
- User overrides are scoped into `user_settings` and `user_integrations` (which handles dynamic Notion keys securely).
- The vector index has been updated to HNSW (m=16, ef_construction=64) for robust cross-user query speed.

### Integration Gates
- Navigation routes strictly require a linked Notion to execute `Jobs/Save` pipelines, blocking malformed logic.
