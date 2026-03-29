# Jobs Notion Sync Accordion Plan

## Context
The current /jobs page only renders records persisted in Supabase (`processing_jobs`). This causes a visibility gap: users lose direct access to Notion pages unless they search through chat or those pages are already represented in local job rows.

Required UX flow:
1. User opens /jobs.
2. User sees pending/processable jobs first.
3. Below, user sees a closed accordion with all Notion files/pages.
4. When expanded, user can browse all saved videos/pages and open them in Notion.

This is a synchronization visibility problem between Notion (source of truth for saved knowledge pages) and Supabase (processing + indexing state).

## Objective
- Keep current jobs queue behavior as primary in /jobs.
- Add a secondary, initially collapsed section that lists all Notion pages for the authenticated user.
- Allow opening each listed page directly in Notion.
- Define a professional sync strategy (Notion -> Supabase) so /jobs stays trustworthy as an operational page.

## Scope
### Frontend
1. apps/web/src/views/jobs/services/jobs.service.ts
2. apps/web/src/views/jobs/hooks/useJobs.ts
3. apps/web/src/views/jobs/ui/JobsListPage.tsx

### Backend
1. apps/api-bun/src/index.ts

### Validation
1. Playwright validation against dev stack (`docker-compose -f docker-compose.dev.yml --env-file .env.dev up --build -d`)

## Research Notes
### Context7
- Context7 endpoint was attempted for Notion/Supabase docs, but the service returned `TypeError: fetch failed` during this task.

### Official Notion documentation (web)
1. https://developers.notion.com/reference/intro#pagination
- Cursor-based pagination with `has_more` + `next_cursor`.
- `page_size` max is 100 and should be used for controlled batching.

2. https://developers.notion.com/reference/post-database-query
- Querying database/data source is the correct way to list user pages.
- Integration must be shared with target database or API returns access errors.

3. https://developers.notion.com/reference/request-limits
- Notion rate limit guidance: average ~3 requests/second per integration.
- 429 handling must respect `Retry-After` and apply backoff/queueing.

### Professional synchronization approach (recommended)
1. Source-of-truth split by concern:
- Notion for canonical content/pages.
- Supabase for processing pipeline, indexing metadata, and app-specific operational state.

2. Read path in /jobs:
- Keep pending jobs from Supabase.
- Fetch Notion pages directly (read model) for full visibility.

3. Write path:
- Job save/update writes to Notion first (canonical).
- Then upsert linkage and metadata in Supabase (`processing_jobs`, `notion_pages`, index queue).

4. Reconciliation loop:
- Use incremental sync via `last_edited_time` checkpoints.
- Idempotent upserts keyed by `(user_id, notion_page_id)`.
- Soft-delete/mark stale Supabase rows when Notion pages disappear.

5. Reliability controls:
- Pagination + retry with exponential backoff on 429/5xx.
- Small request bursts to respect Notion limits.
- Observability: sync counters, drift metrics, and last successful sync per user.

## Implementation Plan
### Phase 1: API support for Notion listing
- [x] Add authenticated endpoint to list user Notion pages with pagination support.
- [x] Normalize response fields (id/title/url/last edited).
- [x] Ensure safe fallback when Notion is not connected.

### Phase 2: Frontend data integration
- [x] Extend jobs service to fetch Notion pages.
- [x] Extend `useJobs` to hold Notion pages state and loading/error handling.

### Phase 3: /jobs UX
- [x] Keep jobs list as first section.
- [x] Add closed-by-default accordion below with Notion pages list.
- [x] Add open-in-Notion action for each row.

### Phase 4: Validation
- [x] Validate manually with Playwright MCP in dev environment.
- [x] Confirm accordion default state and list behavior.

## Technical Details
### Files to Modify
1. `apps/api-bun/src/index.ts`
- Add `GET /jobs/notion-pages` endpoint using per-user Notion credentials.
- Return paginated list and integration status.

2. `apps/web/src/views/jobs/services/jobs.service.ts`
- Add `NotionPageSummary` type.
- Add `getNotionPages()` service method.

3. `apps/web/src/views/jobs/hooks/useJobs.ts`
- Add local state + fetch routine for Notion pages.
- Trigger fetch together with jobs refresh.

4. `apps/web/src/views/jobs/ui/JobsListPage.tsx`
- Add accordion section and Notion pages rendering under jobs.

## Validation Notes
### Playwright MCP checks (dev stack)
1. Logged in with `DEV_E2E_USER_EMAIL` in `.env.dev`.
2. Opened `/jobs` and verified the section `Todos los archivos de Notion` is visible.
3. Verified accordion is initially closed.
4. Expanded accordion and verified Notion entries are rendered with `Abrir Notion ↗` links.

Observed run result:
- `accordionInitiallyOpen: false`
- `isOpenAfterClick: true`
- `notionButtons: 8`

## Status
✅ Completed

## Follow-up Improvements
### Jobs Editor Flicker Stabilization
- Removed broad layout fade transitions that were repainting the full shell during `/jobs` -> `/jobs/:id` navigation.
- Kept navigation render stable by removing hydration skeleton fallback in the menu component.
- Added page-scoped view transitions for jobs list and jobs editor wrappers so only the content area animates.

### Result
- Header/menu stays visually stable while opening editor.
- Only the jobs content area transitions.
- Edit navigation feels smoother and more professional.

### Final Hardening (Hydration + Navigation)
- Replaced `window.location.href` with Astro `navigate()` in jobs edit flows to avoid full page reloads.
- Enabled `ClientRouter fallback="animate"` for smoother transition fallback behavior.
- Unified transition name between `/jobs` and `/jobs/:id` main wrappers (`jobs-main`) for visible scoped transitions.
- Added dedicated `::view-transition-*` animation tuning for `jobs-main`.
- Fixed navigation hydration mismatch by rendering deterministic pre-hydration markup in the menu component.
