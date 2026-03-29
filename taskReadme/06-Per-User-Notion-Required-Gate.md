# Per-User Notion Required Gate Plan

## Context
The current development environment still defines `NOTION_API_KEY` and `NOTION_DATABASE_ID` in `.env.dev`. That allows fallback behavior not aligned with multi-user architecture.

The product requirement is:
1. Every user must provide their own Notion integration token and database ID.
2. In dashboard, if the user has no active Notion integration, a blocking modal must appear.
3. The modal cannot be dismissed until credentials are provided and validated.
4. Job creation must also be guarded server-side.

## Objective
- Enforce per-user Notion credentials as mandatory for dashboard usage and job creation.
- Provide clear user guidance for obtaining token and database ID.
- Remove `.env.dev` default Notion credentials to avoid global fallback in dev.
- Add automated test coverage for the required-modal behavior.

## Scope
### Frontend
1. `apps/web/src/views/dashboard/ui/EnhancedDashboard.tsx`
2. `apps/web/src/views/dashboard/ui/NotionRequiredDialog.tsx`
3. `apps/web/src/views/settings/ui/NotionIntegration.tsx`

### Backend
1. `apps/api-bun/src/index.ts` (`POST /jobs` guard)

### Environment
1. `.env.dev` (comment Notion global credentials)

### Validation
1. Playwright UI check in `http://localhost:4322/dashboard`
2. E2E test for blocking modal behavior

## Research Notes
### Playwright MCP (current state)
- Login with dev user reaches dashboard.
- Dashboard currently does not force Notion setup.
- Processing area is accessible without Notion gate.

### Context7 (Notion docs)
- Internal integration token must be created from Notion integrations settings.
- Target page/database must be shared with integration via Add connections.
- Database/page IDs are obtained from Notion URLs.

## Implementation Plan
### Phase 1: UX Gate (Dashboard)
- [x] Detect user Notion integration status on dashboard load.
- [x] Show non-dismissible modal when integration is missing.
- [x] Reuse existing Notion connection form in required mode.
- [x] Close gate only after successful connection.

### Phase 2: Messaging & Guidance
- [x] Add clear, short steps to obtain Notion token and DB ID.
- [x] Include link to Notion integrations page.
- [x] Keep messaging consistent with official Notion docs terminology.

### Phase 3: API Enforcement
- [x] Add `POST /jobs` guard to block creation without active Notion integration.
- [x] Return explicit error message instructing user to connect Notion first.

### Phase 4: Environment Cleanup
- [x] Comment `NOTION_API_KEY` and `NOTION_DATABASE_ID` in `.env.dev`.
- [x] Rebuild stack with `docker compose -f docker-compose.dev.yml --env-file .env.dev up --build -d`.

### Phase 5: Testing
- [x] Add Playwright test to ensure modal appears when Notion is disconnected.
- [x] Run full test command and verify green status.

## Technical Details
### Files to Modify
1. `apps/web/src/views/dashboard/ui/EnhancedDashboard.tsx` - fetch Notion status and open blocking dialog.
2. `apps/web/src/views/dashboard/ui/NotionRequiredDialog.tsx` - new non-dismissible dialog wrapper.
3. `apps/web/src/views/settings/ui/NotionIntegration.tsx` - add reusable `required` mode and connection callbacks.
4. `apps/api-bun/src/index.ts` - backend guard for job creation.
5. `.env.dev` - remove global Notion credentials from active config.
6. `tests/e2e/tests/notion-required-gate.spec.ts` - automated behavior check.

## Status
✅ Completed
