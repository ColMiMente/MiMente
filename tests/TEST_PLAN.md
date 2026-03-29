# Test Plan - mi-cerebro

> **Project Testing Strategy & Execution Plan**
> Last Updated: 2026-03-25

---

## 1. Executive Summary

This document defines the comprehensive testing strategy for the **mi-cerebro** monorepo, covering three primary services:
- **api-bun**: TypeScript/Bun backend API (ElysiaJS)
- **worker-py**: Python FastAPI worker for AI processing
- **web**: Astro/React frontend application

### Goals
1. **Fast & Deterministic**: Tests must run quickly and produce consistent results
2. **Integration-First**: Prioritize integration tests over unit tests for API boundaries
3. **CI/CD Ready**: All tests must be executable in automated pipelines
4. **Debug Replacement Ready**: `/debug` must stop being the primary manual verification surface before it is removed from the main navigation

### Mandatory Execution Mode

All test execution in this project must assume the local dev stack is already running with the real dev environment.

```bash
docker compose -f docker-compose.dev.yml --env-file .env.dev up --build -d
```

Rules:

1. Always run tests against the dev stack started with the command above.
2. Always use credentials defined in `.env.dev`.
3. Do not treat `http://localhost:4322/debug` as the acceptance surface; treat it as a temporary manual fallback while the automated suites take over.
4. The objective is to preserve and then exceed the current debug coverage before removing the `/debug` menu entry.

---

## 2. Technology Stack

| Layer | Technology | Configuration |
|-------|------------|---------------|
| **API Tests (TypeScript)** | Vitest 2.x | `test/api-bun/vitest.config.ts` |
| **Worker Tests (Python)** | pytest 8.x | `test/worker-py/pyproject.toml` |
| **E2E Tests** | Playwright | `test/e2e/playwright.config.ts` |

### Recommended Libraries For Replacing `/debug`

| Layer | Recommended Tooling | Decision |
|-------|---------------------|----------|
| **Browser + authenticated flows** | **Playwright** | Keep and expand. It is the right tool for replacing manual `/debug` clicks with real browser flows against the running dev stack. |
| **API and application logic** | **Vitest** | Keep and expand. It is already present, fast, and a good fit for Bun/TypeScript unit and focused integration coverage. |
| **Frontend component and interaction tests** | **React Testing Library + jsdom** | Recommended addition. Best fit for testing React islands extracted from debug behaviors without requiring a full browser test for every case. |
| **Network mocking for frontend tests** | **MSW** | Recommended addition. Current and appropriate for simulating API responses in component tests while keeping contracts realistic. |
| **Worker service tests** | **pytest + pytest-asyncio** | Keep. This is already the right base for Python/FastAPI service coverage. |
| **Optional Python HTTP mocking** | **httpx + respx** | Recommended when worker integration tests need deterministic outbound HTTP behavior without touching live providers. |

### Why These Choices?

| Tool | Rationale |
|------|-----------|
| **Vitest** | Native Vite integration, fast HMR in watch mode, Jest-compatible API, built-in coverage |
| **pytest** | Industry standard for Python, rich fixture system, excellent async support |
| **Playwright** | Cross-browser E2E testing, excellent debugging, built-in trace viewer |
| **React Testing Library** | Current default choice for behavior-first React component testing without coupling tests to implementation details |
| **MSW** | Keeps API contracts realistic while avoiding brittle fetch mocks scattered across component tests |

---

## 3. Test Structure

```
tests/
├── api-bun/                      # TypeScript/Bun API tests
│   ├── unit/
│   │   ├── domain/              # Domain entity tests
│   │   ├── application/         # Application service tests
│   │   └── infrastructure/      # Infrastructure mock tests
│   ├── integration/             # API endpoint integration tests
│   ├── setup/
│   │   └── setup.ts             # Global test setup
│   ├── vitest.config.ts         # Vitest configuration
│   ├── tsconfig.json            # TypeScript config for tests
│   └── package.json
│
├── worker-py/                    # Python FastAPI worker tests
│   ├── unit/
│   │   └── test_youtube_transcript_service.py
│   ├── integration/
│   ├── test/
│   │   └── conftest.py          # pytest fixtures
│   └── pyproject.toml
│
├── web/                          # Web component tests (future)
├── health-status/                # Debug section migration target
├── notion/                       # Debug section migration target
├── ai/                           # Debug section migration target
├── indexing/                     # Debug section migration target
├── search/                       # Debug section migration target
├── youtube/                      # Debug section migration target
├── categories/                   # Debug section migration target
├── tags/                         # Debug section migration target
│
└── e2e/                          # End-to-end Playwright tests
    ├── pages/                    # Page object models
  ├── tests/                    # Test specifications
    └── playwright.config.ts
```

### Target Organization Rule

The section folders under `tests/` are the business-facing coverage map that replaces the mental model currently concentrated in `/debug`.

- `tests/health-status` covers service health, Notion connectivity, and embeddings smoke validation.
- `tests/notion` covers note listing, Notion read/write verification, and serialization constraints.
- `tests/ai` covers `/ai/test`, `/ask`, and streaming semantic chat behavior.
- `tests/indexing` covers trigger, status, and indexed page retrieval.
- `tests/search` covers semantic search and debug chunk-only search.
- `tests/youtube` covers metadata, transcription, stream preview, worker health, preload, and process/job flows.
- `tests/categories` covers list, tree, create, update, delete, and ownership rules.
- `tests/tags` covers list, create, delete, deduplication, and ownership rules.

---

## 4. Test Categories & Priorities

### Priority 1: Critical Path Tests (Must Pass)

| Test | Target | Description |
|------|--------|-------------|
| `entities.test.ts` | Domain | All entity types and interfaces compile correctly |
| `test_youtube_transcript_service.py` | Worker | Video ID extraction, URL parsing |
| `settings-service.test.ts` | API | Configuration retrieval |

### Priority 2: Integration Tests (API Boundaries)

| Test | Target | Description |
|------|--------|-------------|
| Supabase Client | Infrastructure | Query execution, error handling |
| Worker Client | Infrastructure | Health check, transcription request |
| Notion Client | Infrastructure | Page creation, content updates |

### Priority 3: E2E Tests (User Flows)

| Test | Description |
|------|-------------|
| `/debug` page health | Debug endpoint loads without errors |
| YouTube pipeline | URL submission → transcription → storage |

### Debug Surface Replacement Matrix

The current `/debug` dashboard exposes 8 categories and 23 endpoint-driven manual checks. The table below defines what must exist in `tests/` before the page can be removed from the menu.

| Debug Section | Debug Endpoints | Current Automated Status | Required Automated Coverage Target |
|---------------|-----------------|--------------------------|------------------------------------|
| **Health & Status** | `/health`, `/check-notion`, `/embeddings/test` | Covered (green) | API health success/failure paths, Notion connectivity smoke, embeddings smoke, and auth/public-route assertions |
| **Notion** | `/notes` | Covered (green) | Read-path integration, schema shape assertions, pagination/limit coverage, and failure handling |
| **IA** | `/ai/test`, `/ask`, `/ask/semantic/stream` | Covered (green) | AI summary/key points/tags/sentiment endpoint coverage, RAG answer coverage, SSE stream assertions |
| **Indexación** | `/index/trigger`, `/index/status`, `/index/pages` | Covered (green) | Trigger authorization, happy-path status inspection, indexed-page list coverage, and multi-user isolation |
| **Búsqueda** | `/search`, `/search/debug` | Covered (green) | Semantic search results, chunk-only debug search, threshold/limit handling, empty-result behavior |
| **YouTube** | `/video/info`, `/worker/transcribe`, `/process`, `/process/stream-preview`, `/worker/health`, `/worker/preload` | Covered (green) | Full metadata/transcription/process flow, SSE assertions, worker health/load checks, job creation and retry coverage |
| **Categorías** | `/categories`, `/categories/tree`, `/categories` POST | Covered (green) | CRUD endpoint coverage, tree shape validation, RLS, and ownership rules |
| **Tags** | `/tags`, `/tags` POST | Covered (green) | CRUD endpoint coverage, duplicate handling, RLS, and ownership rules |

### Current Position Summary

- **Already implemented strongly**: RLS and multi-user protections, worker transcription fallback units, AI helper units, stream-preview protocol shape, category tree integrity, duplicate URL prevention.
- **Implemented and validated in E2E**: health-status, notion, ai, indexing, search, categories, tags (non-YouTube debug surface).
- **Main missing area**: None in Phase 0.5. All debug replacement checks (`DBG-001` to `DBG-023`) are covered and green.
- **Main structural gap**: tests are organized by technical layer, but the debug mental model is organized by business section. The new section folders address this gap.

### Debug Menu Removal Gate

`/debug` can be removed from the menu only when all `DBG-001` through `DBG-023` are green.

Current gate status: **Ready. All `DBG-001` through `DBG-023` are green**.

---

## 5. Running Tests

### Mandatory Prerequisite

Before any test command, start the local dev environment with the real dev credentials:

```bash
docker compose -f docker-compose.dev.yml --env-file .env.dev up --build -d
```

Use the users declared in `.env.dev`:

- `DEV_E2E_USER_EMAIL`
- `DEV_E2E_USER_PASSWORD`
- `DEV_E2E_USER2_EMAIL`
- `DEV_E2E_USER2_PASSWORD`

### API (api-bun)

```bash
# Install dependencies
cd tests/api-bun && bun install

# Run all tests (non-watch, CI-friendly)
bun run vitest run

# Run unit tests only
bun run test:unit

# Run with coverage
bun run test:coverage

# Watch mode
bun run test:watch

# UI mode
bun run test:ui
```

### Worker (worker-py)

```bash
# Install dependencies
cd tests/worker-py && pip install -e ".[dev]"

# Run all tests
pytest

# Run with coverage
pytest --cov=app --cov-report=html

# Run specific marker
pytest -m unit
pytest -m integration
pytest -m youtube
```

### E2E

```bash
# Install dependencies
cd tests/e2e && bun install

# Run E2E tests
bun playwright test

# Open UI
bun playwright test --ui
```

### One-Shot Full Matrix (Recommended)

```bash
# From repository root
./scripts/run-all-tests-dev.sh
```

This command runs the full DEV test matrix in order:
1. Starts Docker DEV stack with `.env.dev`
2. Runs API tests with Vitest run mode
3. Runs Worker tests with `PYTHONPATH` set to `apps/worker-py`
4. Runs E2E Playwright tests

### Execution Policy

1. Playwright browser and API smoke tests must target `http://localhost:4322` by default.
2. E2E auth flows must use the `.env.dev` users, not ad-hoc credentials or external environments.
3. The external hosted environment must not be the default source of truth for debug-replacement coverage.

---

## 6. Mocking Strategy

### API (Vitest)

| Dependency | Mock Approach |
|------------|---------------|
| Supabase client | Mock entire `@/infrastructure/supabase-client` module |
| AI clients (Groq) | Mock `@/infrastructure/ai-client` with predefined responses |
| Worker client | Mock HTTP calls with `fetch` mock |

### Worker (pytest)

| Dependency | Mock Approach |
|------------|---------------|
| `youtube_transcript_api` | Mock `YouTubeTranscriptApi` class |
| `yt_dlp` | Mock `yt_dlp.YoutubeDL` class |
| `faster-whisper` | Mock Whisper model inference |

---

## 7. CI/CD Integration

### GitHub Actions Workflow

```yaml
name: Tests
on: [push, pull_request]

jobs:
  api-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: oven-sh/setup-bun@v2
        with:
          bun-version: latest
      - run: cd test/api-bun && bun install
      - run: cd test/api-bun && bun test --coverage

  worker-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with:
          python-version: '3.10'
      - run: cd test/worker-py && pip install -e ".[dev]"
      - run: cd test/worker-py && pytest --cov=app

  e2e-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: oven-sh/setup-bun@v2
        with:
          bun-version: latest
      - run: cd test/e2e && bun install
      - run: cd test/e2e && bun playwright install
      - run: cd test/e2e && bun playwright test
```

---

## 8. Test Data Management

### Fixtures

| Fixture | Purpose | Location |
|---------|---------|----------|
| `mockTranscript` | Valid transcript object | `api-bun/setup/setup.ts` |
| `mockNote` | Valid note object | `api-bun/setup/setup.ts` |
| `mockProcessingJob` | Processing job in various states | `api-bun/setup/setup.ts` |
| `mockWorkerResponse` | Worker API response | `api-bun/setup/setup.ts` |
| `sample_youtube_urls` | Various YouTube URL formats | `worker-py/test/conftest.py` |

### Environment Variables

Tests must use test-specific environment variables:

```bash
# test/api-bun/.env.dev
SUPABASE_URL=https://test.supabase.co
SUPABASE_KEY=test-key
GROQ_API_KEY=test-groq-key
NOTION_KEY=test-notion-key
WORKER_URL=http://localhost:8001
```

---

## 9. Coverage Targets

| Component | Current | Target |
|-----------|---------|--------|
| Domain entities | 0% | 90% |
| Application services | 0% | 80% |
| Infrastructure clients | 0% | 70% |
| Worker services | 0% | 80% |
| E2E (critical paths) | 0% | 100% |

---

## 10. Known Limitations

1. **External APIs**: Tests for Supabase, Notion, Groq require mocking in unit tests
2. **YouTube API**: Integration tests may be rate-limited; use mocks by default
3. **Whisper Inference**: GPU-dependent tests marked as `slow` or skipped in CI

---

## 11. Maintenance

### Adding New Tests

1. **Unit Tests**: Add `.test.ts` (TypeScript) or `test_*.py` (Python) files
2. **Fixtures**: Add to `setup/` or `conftest.py`
3. **Documentation**: Update this TEST_PLAN.md

### Test Naming Conventions

| Type | Pattern | Example |
|------|---------|---------|
| TypeScript | `*.test.ts` | `entities.test.ts` |
| Python | `test_*.py` | `test_youtube_transcript_service.py` |
| E2E Specs | `*.spec.ts` | `debug-page.spec.ts` |

---

## 12. Troubleshooting

### Common Issues

| Issue | Solution |
|-------|----------|
| `Module not found` in Vitest | Check `tsconfig.json` paths and `vitest.config.ts` aliases |
| Python import errors | Ensure `sys.path` includes app directory |
| Supabase mock not working | Verify mock is applied before module import |
| Playwright timeout | Increase `testTimeout` in config |

### Debug Commands

```bash
# Verbose Vitest output
bun test --reporter=verbose

# Python traceback
pytest --tb=long -v

# Playwright debug
PWDEBUG=1 bun playwright test
```

---

## 13. Detailed Test Specifications

### Priority 0: Critical (Security & Data Integrity)

#### 0.1 Authentication & Authorization

| Test ID | Test Name | Type | Description |
|---------|-----------|------|-------------|
| SEC-001 | Supabase Auth Flow | E2E | Complete sign-in/sign-up/guest-mode/sign-out flow |
| SEC-002 | Session Persistence | E2E | Session persists across page reloads |
| SEC-003 | Auth State Guards | E2E | Protected routes redirect unauthenticated users |
| SEC-004 | RLS Policies - Categories | Integration | Users can only access own categories |
| SEC-005 | RLS Policies - Jobs | Integration | Users can only access own jobs |
| SEC-006 | RLS Policies - Tags | Integration | Users can only access own tags |
| SEC-007 | RLS Policies - Notion Pages | Integration | Chunk access via page ownership |
| SEC-008 | API Auth Middleware | Unit | All /api/* endpoints validate auth token |
| SEC-009 | Worker Auth | Integration | Worker health check accessible, protected ops need auth |
| SEC-010 | CORS Configuration | Security | Only allowed origins can access API |

#### 0.2 Data Integrity

| Test ID | Test Name | Type | Description |
|---------|-----------|------|-------------|
| DI-001 | Job Status Transitions | Integration | Jobs follow valid status: pending → downloading → transcribing → summarizing → ready → saved |
| DI-002 | Job Atomic Updates | Integration | Concurrent job updates don't corrupt data |
| DI-003 | Category Tree Integrity | Integration | Parent-child relationships maintained correctly |
| DI-004 | Notion Page Sync | Integration | notion_pages reflects actual Notion state |
| DI-005 | Chunk Pagination | Integration | Large pages split correctly into chunks |
| DI-006 | Duplicate URL Prevention | Integration | Same video URL doesn't create duplicate jobs for user |

### Priority 1: High (Core Business Logic)

#### 1.1 Video Processing Pipeline

| Test ID | Test Name | Type | Description |
|---------|-----------|------|-------------|
| VPP-001 | YouTube URL Detection | Unit | Correctly identifies youtube.com, youtu.be, shorts, live URLs |
| VPP-003 | Video Info Extraction | Integration | Retrieves title, duration, channel, thumbnail |
| VPP-004 | Transcription - Native API | Integration | Uses youtube_transcript_api when available |
| VPP-005 | Transcription - yt-dlp Fallback | Integration | Falls back to yt-dlp subtitles when native fails |
| VPP-006 | Transcription - Whisper Fallback | Integration | Falls back to Whisper when no subtitles |
| VPP-007 | Transcription Language Detection | Integration | Auto-detects or uses specified language |
| VPP-008 | Audio Download | Integration | Downloads audio without video, cleanup after |
| VPP-009 | Stream Preview SSE | Integration | Server-sent events deliver progressive updates |
| VPP-010 | Job Retry Logic | Integration | Failed jobs retry up to MAX_RETRIES |

#### 1.2 AI Processing (RAG Pipeline)

| Test ID | Test Name | Type | Description |
|---------|-----------|------|-------------|
| AI-001 | Summary Generation | Integration | AI generates coherent 150-300 word summaries |
| AI-002 | Key Points Extraction | Integration | Extracts up to 7 key points from content |
| AI-003 | Tag Generation | Integration | Generates up to 5 relevant tags |
| AI-004 | Sentiment Analysis | Integration | Classifies content as positive/negative/neutral |
| AI-005 | Chat with Context | Integration | RAG chat retrieves relevant Notion pages |
| AI-006 | Chat Streaming | Integration | SSE streams AI response token-by-token |
| AI-007 | Semantic Search | Integration | Vector search returns relevant chunks |
| AI-008 | Embedding Generation | Integration | Cohere/OpenAI embeddings are 1536-dim |
| AI-009 | Multi-Provider Fallback | Integration | Groq → Cerebras → OpenAI fallback works |
| AI-010 | Rate Limit Handling | Integration | Respects API rate limits, retries appropriately |

#### 1.3 Jobs Queue System

| Test ID | Test Name | Type | Description |
|---------|-----------|------|-------------|
| JOB-001 | Create Job | Integration | Jobs created with pending status |
| JOB-002 | Job Polling | Integration | Background processor polls every 5s |
| JOB-003 | Job Status Updates | Integration | Progress updates visible during processing |
| JOB-004 | Job Completion | Integration | Ready jobs contain transcription + summary |
| JOB-005 | Job Save to Notion | Integration | Creates Notion page with markdown content |
| JOB-006 | Job Deletion | Integration | Users can delete own jobs |
| JOB-007 | Job Retry | Integration | Failed jobs can be retried |
| JOB-008 | Stuck Job Reset | Integration | Emergency reset marks stuck jobs as failed |
| JOB-009 | Job Draft Save | Integration | Users can save/edit draft before Notion save |
| JOB-010 | Job Ownership | Integration | Users cannot access other users' jobs |

#### 1.4 Notion Integration

| Test ID | Test Name | Type | Description |
|---------|-----------|------|-------------|
| NOT-001 | Create Note | Integration | Creates page in Notion database |
| NOT-002 | Markdown to Blocks | Integration | Converts markdown to Notion blocks |
| NOT-003 | Category Assignment | Integration | Sets category multi-select in Notion |
| NOT-004 | Tag Assignment | Integration | Sets tags multi-select in Notion |
| NOT-005 | Note Metadata | Integration | Includes source URL, timestamps |
| NOT-006 | Block Pagination | Integration | Handles >100 blocks via chunked API |
| NOT-007 | Inline Formatting | Integration | Bold, italic, code parsed correctly |

### Priority 2: Medium (API Endpoints & Components)

#### 2.1 API Endpoints (api-bun)

| Test ID | Test Name | Type | Description |
|---------|-----------|------|-------------|
| API-001 | GET /health | Unit | Returns all service statuses |
| API-002 | GET /health with failures | Unit | Returns partial status when services down |
| API-003 | POST /video/info | Integration | Returns video metadata |
| API-004 | POST /process | Integration | Full processing pipeline |
| API-005 | POST /process/save | Integration | Saves processed content to Notion |
| API-006 | GET /categories | Integration | Returns user categories |
| API-007 | GET /categories/tree | Integration | Returns hierarchical tree |
| API-008 | POST /categories | Integration | Creates new category |
| API-009 | PUT /categories/:id | Integration | Updates category |
| API-010 | DELETE /categories/:id | Integration | Deletes category (reparents children) |
| API-011 | GET /tags | Integration | Returns user tags |
| API-012 | POST /tags | Integration | Creates new tag (handles duplicates) |
| API-013 | DELETE /tags/:id | Integration | Deletes tag |
| API-014 | GET /jobs | Integration | Lists user jobs with pagination |
| API-015 | GET /jobs/:id | Integration | Returns single job details |
| API-016 | DELETE /jobs/:id | Integration | Deletes job |
| API-017 | GET /search | Integration | Semantic search returns results |
| API-018 | GET /ask/stream | Integration | SSE chat streaming |
| API-019 | GET /settings | Integration | Returns app settings |
| API-020 | PUT /settings/:key | Integration | Updates setting value |
| API-021 | POST /jobs/research | Integration | Creates research job with topic validation |

#### 2.2 Worker Endpoints (worker-py)

| Test ID | Test Name | Type | Description |
|---------|-----------|------|-------------|
| WRK-001 | GET /health | Unit | Returns worker status and Whisper model |
| WRK-002 | POST /transcribe | Integration | Full transcription with fallback |
| WRK-003 | POST /video/info | Integration | Returns video metadata without download |
| WRK-004 | POST /model/load | Unit | Preloads Whisper model |
| WRK-005 | POST /model/unload | Unit | Releases Whisper model memory |
| WRK-006 | DELETE /cleanup | Unit | Removes temp files older than specified |

#### 2.3 Frontend Components

| Test ID | Test Name | Type | Description |
|---------|-----------|------|-------------|
| UI-001 | AuthForm Validation | Unit | Validates email/password inputs |
| UI-002 | ChatInterface Streaming | E2E | Renders streaming AI responses |
| UI-003 | JobCard States | Unit | Displays correct icons/colors per status |
| UI-004 | CategoryTree Rendering | Unit | Renders hierarchical tree correctly |
| UI-005 | MarkdownPreview | Unit | Renders markdown as styled HTML |
| UI-006 | UrlInput Validation | Unit | Validates YouTube URLs |
| UI-007 | IndexingDashboard | E2E | Full indexing workflow UI |
| UI-008 | ProcessingProgress | Unit | Shows progress bar with step info |

### Priority 3: Low (Code Quality)

| Test ID | Test Name | Type | Description |
|---------|-----------|------|-------------|
| CQ-001 | TypeScript Strict Mode | Linting | No `any` types, strict null checks |
| CQ-002 | ESLint Compliance | Linting | No linting errors or warnings |
| CQ-003 | Python Type Hints | Linting | All functions have type annotations |
| CQ-004 | Import Sorting | Linting | isort/organize imports correctly |
| CQ-005 | Test Coverage - API | Coverage | >80% coverage on application layer |
| CQ-006 | Test Coverage - Worker | Coverage | >80% coverage on services |

---

## 14. Test Tracking (Checkboxes)

### Phase 0.5: Replace `/debug` With Automated Coverage

- [x] **DBG-001** Health & Status: `/health` success path
- [x] **DBG-002** Health & Status: `/health` degraded/failure path
- [x] **DBG-003** Health & Status: `/check-notion` connectivity smoke
- [x] **DBG-004** Health & Status: `/embeddings/test` smoke
- [x] **DBG-005** Notion: `/notes` list and limit behavior
- [x] **DBG-006** IA: `/ai/test` end-to-end response shape
- [x] **DBG-007** IA: `/ask` authenticated RAG response
- [x] **DBG-008** IA: `/ask/semantic/stream` SSE token stream
- [x] **DBG-009** Indexing: `/index/trigger` authenticated trigger
- [x] **DBG-010** Indexing: `/index/status` current state
- [x] **DBG-011** Indexing: `/index/pages` page listing
- [x] **DBG-012** Search: `/search` semantic results
- [x] **DBG-013** Search: `/search/debug` chunk-only results
- [x] **DBG-014** YouTube: `/video/info` metadata
- [x] **DBG-015** YouTube: `/worker/transcribe` fallback chain
- [x] **DBG-016** YouTube: `/process` job creation
- [x] **DBG-017** YouTube: `/process/stream-preview` SSE output
- [x] **DBG-018** YouTube: `/worker/health` worker readiness
- [x] **DBG-019** YouTube: `/worker/preload` model preload
- [x] **DBG-020** Categorías: `/categories` list
- [x] **DBG-021** Categorías: `/categories/tree` tree shape
- [x] **DBG-022** Categorías: `/categories` create path
- [x] **DBG-023** Tags: `/tags` list/create path
- [x] **DBG-024** Indexing: `/index/status` Notion-Supabase sync visibility fields

### Phase 0: Critical Security & Data Integrity

- [x] **SEC-001** Supabase Auth Flow
- [ ] **SEC-002** Session Persistence
- [ ] **SEC-003** Auth State Guards
- [x] **SEC-001** Supabase Auth Flow (E2E - needs deployment)
- [ ] **SEC-002** Session Persistence (E2E - needs deployment)
- [ ] **SEC-003** Auth State Guards (E2E - needs deployment)
- [x] **SEC-004** RLS Policies - Categories
- [x] **SEC-005** RLS Policies - Jobs
- [x] **SEC-006** RLS Policies - Tags
- [x] **SEC-007** RLS Policies - Notion Pages
- [x] **SEC-008** API Auth Middleware
- [x] **SEC-009** Worker Auth
- [x] **SEC-010** CORS Configuration
- [x] **DI-001** Job Status Transitions
- [x] **DI-002** Job Atomic Updates
- [x] **DI-003** Category Tree Integrity
- [x] **DI-004** Notion Page Sync
- [x] **DI-005** Chunk Pagination
- [x] **DI-006** Duplicate URL Prevention

### Phase 1: High Priority - Video Processing

- [x] **VPP-001** YouTube URL Detection
- [x] **VPP-003** Video Info Extraction
- [x] **VPP-004** Transcription - Native API
- [x] **VPP-005** Transcription - yt-dlp Fallback
- [x] **VPP-006** Transcription - Whisper Fallback
- [x] **VPP-007** Transcription Language Detection
- [x] **VPP-008** Audio Download
- [x] **VPP-009** Stream Preview SSE
- [x] **VPP-010** Job Retry Logic

### Phase 1: High Priority - AI Processing

- [x] **AI-001** Summary Generation
- [x] **AI-002** Key Points Extraction
- [x] **AI-003** Tag Generation
- [x] **AI-004** Sentiment Analysis
- [x] **AI-005** Chat with Context
- [x] **AI-006** Chat Streaming
- [x] **AI-007** Semantic Search
- [ ] **AI-008** Embedding Generation
- [ ] **AI-009** Multi-Provider Fallback
- [ ] **AI-010** Rate Limit Handling

### Phase 1: High Priority - Jobs Queue

- [x] **JOB-001** Create Job
- [ ] **JOB-002** Job Polling
- [ ] **JOB-003** Job Status Updates
- [x] **JOB-004** Job Completion
- [ ] **JOB-005** Job Save to Notion
- [ ] **JOB-006** Job Deletion
- [ ] **JOB-007** Job Retry
- [ ] **JOB-008** Stuck Job Reset
- [ ] **JOB-009** Job Draft Save
- [ ] **JOB-010** Job Ownership

### Phase 1: High Priority - Notion Integration

- [ ] **NOT-001** Create Note
- [ ] **NOT-002** Markdown to Blocks
- [ ] **NOT-003** Category Assignment
- [ ] **NOT-004** Tag Assignment
- [ ] **NOT-005** Note Metadata
- [ ] **NOT-006** Block Pagination
- [ ] **NOT-007** Inline Formatting

### Phase 2: Medium Priority - API Endpoints

- [ ] **API-001** GET /health
- [ ] **API-002** GET /health with failures
- [ ] **API-003** POST /video/info
- [ ] **API-004** POST /process
- [ ] **API-005** POST /process/save
- [ ] **API-006** GET /categories
- [ ] **API-007** GET /categories/tree
- [ ] **API-008** POST /categories
- [ ] **API-009** PUT /categories/:id
- [ ] **API-010** DELETE /categories/:id
- [ ] **API-011** GET /tags
- [ ] **API-012** POST /tags
- [ ] **API-013** DELETE /tags/:id
- [ ] **API-014** GET /jobs
- [ ] **API-015** GET /jobs/:id
- [ ] **API-016** DELETE /jobs/:id
- [ ] **API-017** GET /search
- [ ] **API-018** GET /ask/stream
- [ ] **API-019** GET /settings
- [ ] **API-020** PUT /settings/:key
- [x] **API-021** POST /jobs/research

### Phase 2: Medium Priority - Worker Endpoints

- [ ] **WRK-001** GET /health
- [ ] **WRK-002** POST /transcribe
- [ ] **WRK-003** POST /video/info
- [ ] **WRK-004** POST /model/load
- [ ] **WRK-005** POST /model/unload
- [ ] **WRK-006** DELETE /cleanup

### Phase 2: Medium Priority - Frontend Components

- [ ] **UI-001** AuthForm Validation
- [ ] **UI-002** ChatInterface Streaming
- [ ] **UI-003** JobCard States
- [ ] **UI-004** CategoryTree Rendering
- [ ] **UI-005** MarkdownPreview
- [ ] **UI-006** UrlInput Validation
- [ ] **UI-007** IndexingDashboard
- [ ] **UI-008** ProcessingProgress

### Phase 3: Low Priority - Code Quality

- [ ] **CQ-001** TypeScript Strict Mode
- [ ] **CQ-002** ESLint Compliance
- [ ] **CQ-003** Python Type Hints
- [ ] **CQ-004** Import Sorting
- [ ] **CQ-005** Test Coverage - API
- [ ] **CQ-006** Test Coverage - Worker

---

*Document maintained by: Testing Specialist*
*Next review: After initial CI integration*
