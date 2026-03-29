# 11 - Indexing: Notion-Supabase Synchronization for Accurate Page Counts

## Context

The indexing dashboard currently reports only what exists in Supabase indexed tables. This creates an incorrect state when Notion still contains pages but Supabase rows were deleted, cleaned, or not yet re-synced. The user-facing impact is:

1. The dashboard can show 0 indexed pages while Notion still has content.
2. Re-index operations may not reflect a full source-of-truth sync lifecycle.
3. Multi-user Notion credentials can be bypassed in parts of the indexing flow if a global reader is used.

## Objective

Make indexing status and indexing execution aware of Notion as source of truth, and ensure Supabase is synchronized against Notion for each authenticated user.

Expected behavior:

1. Indexing status includes both local index stats and Notion-source stats.
2. Reindex/full and incremental flows use user-scoped Notion credentials consistently.
3. Missing Supabase rows for existing Notion pages are identified as pending sync.
4. Incremental sync repopulates missing rows and deletes stale rows no longer present in Notion.

## Scope

### Backend (API Bun)
1. apps/api-bun/src/application/notion-indexer.ts
2. apps/api-bun/src/infrastructure/notion-reader.ts
3. apps/api-bun/src/index.ts

### Frontend (Astro/React)
1. apps/web/src/views/indexing/ui/IndexingDashboard.tsx

### Tests
1. tests/indexing/indexing.spec.ts
2. tests/TEST_PLAN.md

## Research Notes (Context7 + Internet)

### Context7 MCP
- Attempted to retrieve Notion SDK and Supabase docs via Context7 MCP (`resolve-library-id` and `get-library-docs`).
- Current execution status: unavailable (`TypeError: fetch failed`).
- Decision: proceed with official online docs and repository constraints while recording this limitation.

### Internet sources consulted
1. Notion API query and pagination
- https://developers.notion.com/reference/query-a-data-source
- https://developers.notion.com/reference/post-database-query
- https://developers.notion.com/reference/pagination

Findings:
- Query responses are cursor-based (`has_more`, `next_cursor`) and should be iterated until completion for correctness.
- Modern Notion API guidance favors data source query semantics and explicit API versioning.
- Notion requires resilient handling for `429 rate_limited` and `503 service_unavailable` responses with retry/backoff and adaptive page size/filtering.

2. Notion API request limits
- https://developers.notion.com/reference/request-limits

Findings:
- Average request limit per integration is around 3 requests/sec with burst tolerance.
- Integrations should honor `Retry-After` and apply exponential backoff with jitter.

3. Supabase JavaScript upsert and API behavior
- https://supabase.com/docs/reference/javascript/upsert

Findings:
- `upsert(..., { onConflict })` is the canonical idempotent write pattern.
- Returning rows after write should be explicit with `.select()` where needed.
- Deterministic conflict keys are required for reliable synchronization.

## Technical Design Decisions

1. Source-of-truth model
- Notion remains source of truth for page existence.
- Supabase indexed tables are a projection/cache for semantic retrieval.

2. Synchronization model
- Full sync: fetch Notion pages, upsert indexed rows/chunks, remove stale rows absent from Notion.
- Incremental sync: detect new/modified/deleted against Notion snapshot per user.

3. Credential isolation
- All Notion reads in indexing/diff paths must use user-specific credentials from `user_integrations`, never only global env credentials.

4. Status contract
- `/index/status` will include Notion totals and out-of-sync indicators to avoid misleading "0 indexed" interpretations.

5. Operational resilience
- Keep existing behavior stable while improving consistency; avoid broad schema migrations for this fix.

## Implementation Plan

### Phase 1: Analysis
- [x] Inspect current `/index/status`, `/index/pages`, and trigger endpoints.
- [x] Identify global-reader usages bypassing per-user Notion credentials.
- [x] Define status payload extension for Notion-vs-index visibility.

### Phase 2: Backend synchronization fix
- [x] Refactor indexing change detection to always use per-user `NotionReader`.
- [x] Add helper to fetch all Notion pages via pagination-friendly loop.
- [x] Compute sync gaps (`missingInSupabase`, `staleInSupabase`) safely per user.
- [x] Extend index status response with Notion counters and sync health.

### Phase 3: Frontend indexing dashboard
- [x] Render Notion source counters and sync gap indicators.
- [x] Show explicit message when Notion has pages but index projection is empty.
- [x] Keep current actions (`Re-indexar Todo`, incremental sync) unchanged.

### Phase 4: Validation in dev environment
- [x] Rebuild containers with dev compose.
- [x] Validate flow from `/indexing` with DEV E2E credentials.
- [x] Verify that reindex converges Supabase state to Notion state.

### Phase 5: Automated testing
- [x] Extend indexing test coverage for new status fields and sync semantics.
- [x] Run targeted indexing tests.
- [x] Run complete requested test suite.

### Phase 6: Documentation update
- [x] Update project documentation to capture indexing sync behavior and operational expectations.

## Technical Details

### Files to Modify
1. `apps/api-bun/src/infrastructure/notion-reader.ts`
- Ensure page listing uses client-bound auth and complete pagination handling.

2. `apps/api-bun/src/application/notion-indexer.ts`
- Use per-user reader consistently in `detectChanges` and incremental paths.
- Add sync-state computation from Notion snapshot vs indexed rows.

3. `apps/api-bun/src/index.ts`
- Extend `/index/status` response contract with sync visibility metrics.

4. `apps/web/src/views/indexing/ui/IndexingDashboard.tsx`
- Display new sync visibility metrics and improve zero-state messaging.

5. `tests/indexing/indexing.spec.ts`
- Validate status payload shape includes Notion-aware sync metadata.

6. `tests/TEST_PLAN.md`
- Track test coverage id updates for this feature.

### API Details
- Endpoint: `/index/status`
- Method: `GET`
- New response fields (planned):
  - `source.notionTotalPages`
  - `sync.missingInSupabase`
  - `sync.staleInSupabase`
  - `sync.inSync`

## Status

✅ Completed
