# 14 - Research-Driven Summaries

## Context

The platform currently focuses on YouTube ingestion and AI summarization. We need a second creation path where users can request AI-generated summaries from a research topic prompt (without a YouTube URL), then continue editing in the same job editor flow (manual markdown editing + iterative AI prompt refinement).

This must prioritize factual grounding and references, with source collection strategy biased toward scientific, academic, and historical material.

## Objective

Enable users to create and refine research-based summaries from the dashboard, using the existing jobs pipeline and editor UX, while adding a dedicated AI configuration prompt for deep-source research behavior.

## Scope

- Add a new dashboard creation mode for research prompts.
- Add API endpoint and backend processing path for research jobs.
- Reuse existing job editor for manual markdown edits and AI resummarization.
- Add a new configurable prompt key for research-style summarization quality.
- Keep current YouTube flow intact.

## Implementation Plan

### Phase 1: Analysis
- [x] Confirm dashboard insertion point and UX parity with current “Procesar Nuevo Contenido” card.
- [x] Confirm job editor already supports manual markdown edits and iterative resummarize.
- [x] Confirm where AI prompt settings are read and merged (effective system + user overrides).
- [x] Define data model strategy without breaking existing processing_jobs schema.

### Phase 2: Backend implementation
- [x] Add research-source aggregation service with multi-source lookup and normalized references.
- [x] Add AI client method for grounded research summary generation from curated sources.
- [x] Add research job creation endpoint (`POST /jobs/research`).
- [x] Add research processing branch in job processor (no worker transcription dependency).
- [x] Persist generated summary, key points, tags, and research corpus text for future resummarize in editor.

### Phase 3: Frontend implementation
- [x] Add dashboard mode selector (YouTube vs Research).
- [x] Add research topic input + optional AI instruction input.
- [x] Wire research mode submission to new jobs service call.
- [x] Keep success/error UX aligned with current job queue behavior.

### Phase 4: Settings & prompt quality
- [x] Add new system setting key `ai.prompt.research` in Supabase migration.
- [x] Ensure settings page automatically exposes it under AI category.
- [x] Define default prompt to require broad source retrieval and references, prioritizing papers/scientific/historical sources.

### Phase 5: Validation
- [x] Rebuild stack with Docker Compose dev command.
- [x] Validate dashboard guest flow placement with Playwright.
- [x] Validate research job creation and editor loading with Playwright.
- [ ] Validate setting visibility and update path in Settings UI.

## Technical Details

### Files to Modify
1. `apps/web/src/views/dashboard/ui/EnhancedDashboard.tsx` - Add mode switch and research submission UX.
2. `apps/web/src/views/jobs/services/jobs.service.ts` - Add `createResearch` API call.
3. `apps/web/src/views/jobs/hooks/useJobs.ts` - Expose research creation action.
4. `apps/api-bun/src/application/job-processor.ts` - Add research job create/process path.
5. `apps/api-bun/src/infrastructure/ai-client.ts` - Add research summary method and prompt composition.
6. `apps/api-bun/src/index.ts` - Add research endpoint and payload validation.
7. `apps/api-bun/src/domain/processing-job.ts` - Extend input contract for research job creation.
8. `supabase/migrations/*` - New migration to seed `ai.prompt.research` setting.
9. `docs/` - Update feature and architecture docs for new research summary workflow.

### API Details
- Endpoint: `/jobs/research`
- Method: `POST`
- Auth: Required
- Body:
  - `topic`: string (required)
  - `customPrompt`: string (optional)
- Response:
  - `success`: boolean
  - `job`: ProcessingJob
  - `message`: string

### Translation / Content updates
- Dashboard labels for mode selector and research input helper text.
- User-facing explanatory text for citation-first research generation.

## Status
✅ Completed (with one pending runtime migration visibility check)
