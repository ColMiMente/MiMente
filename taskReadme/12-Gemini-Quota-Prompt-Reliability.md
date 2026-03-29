# 12 - Gemini Mode: No Free Quota Consumption + Professional Summary Prompt Reliability

## Context

The current behavior in Gemini mode is inconsistent with product expectations:

1. Free daily quota usage can still increase while Gemini is selected.
2. Summary quality in Gemini mode is unstable, suggesting prompt composition and/or provider routing is not being enforced consistently.
3. The user-facing quota indicators (dashboard and jobs) become misleading when Gemini requests accidentally fall back into free-tier execution paths.

## Objective

Guarantee that Gemini mode is truly isolated from free-tier quota accounting and that summary generation in Gemini mode always uses the configured professional system prompt with correct provider routing.

Expected behavior:

1. When provider mode is `gemini`, free daily quota is not consumed by summary, resummary, key points, or tags.
2. Gemini mode routes requests to Gemini provider deterministically (no silent free-tier fallback that impacts quota).
3. Summary generation in Gemini mode always applies the effective summary instruction settings and optional user instruction coherently.
4. Dashboard and job editor reflect non-changing free quota while Gemini mode is active.

## Scope

### Backend (API Bun)
1. apps/api-bun/src/infrastructure/ai-client.ts
2. apps/api-bun/src/application/job-processor.ts
3. apps/api-bun/src/index.ts
4. apps/api-bun/src/application/settings-service.ts (read-only usage alignment)

### Frontend validation
1. apps/web/src/views/dashboard/ui/AiProviderCard.tsx (runtime verification only)
2. apps/web/src/views/jobs/ui/JobEditor.tsx (runtime verification only)

### Documentation
1. docs/03-logs/implementation-log.md
2. docs/03-logs/validation-log.md
3. docs/03-logs/decisions-log.md (only if architectural decision needs explicit record)

## Implementation Plan

### Phase 1: Analysis & Reproduction
- [x] Reproduce issue with Playwright using DEV E2E user.
- [x] Confirm Gemini mode is active and integration connected.
- [x] Capture baseline free quota before processing.
- [x] Trigger job/resummary flow under Gemini mode.
- [x] Confirm quota increments unexpectedly and collect evidence.

### Phase 2: Backend Fixes
- [x] Refactor Gemini execution path to avoid free-tier quota consumption in all Gemini-mode branches.
- [x] Remove/guard silent fallback paths that can reroute Gemini-mode requests into free providers with quota charging.
- [x] Centralize Gemini summary prompt composition for consistency.
- [x] Ensure effective per-user settings are used for summary prompts.

### Phase 3: Runtime Validation
- [x] Rebuild and run stack with docker compose dev command.
- [x] Re-run Playwright scenario in Gemini mode.
- [x] Verify free quota counters remain unchanged in dashboard and jobs.
- [x] Verify summary output quality improves with configured professional prompt.

### Phase 4: Documentation
- [x] Update affected logs/docs with root cause, solution, and validation evidence.
- [x] Record any behavior changes in provider fallback policy.

### Phase 5: Guest-Mode Gemini Reliability (New)
- [x] Reproduce guest-mode jobs for paid Gemini model failure and free Gemini model success using provided job URLs.
- [x] Ensure processing jobs persist explicit Google API rejection reason when Gemini paid model is not allowed.
- [x] Prevent silent "ready with empty summary" outcomes when summary generation fails.
- [x] Ensure configured summary prompt (`ai.prompt.summary`) is applied in Gemini mode (including TL;DR instructions).
- [x] Validate end-to-end in guest mode with Playwright by creating new jobs in paid vs free Gemini model scenarios.

### Phase 6: Automated Regression Coverage
- [x] Add unit tests to enforce selected Gemini provider usage across summary, key points, tags, and sentiment generation.
- [x] Add unit tests to validate `ai.prompt.summary` propagation for both dashboard and jobs summary paths.
- [x] Add unit tests to verify exact failed-job text `❌ Gemini no esta disponible por limite de cuota.` when provider quota is exceeded.

## Technical Details

### Files to Modify
1. `apps/api-bun/src/infrastructure/ai-client.ts`
- Enforce Gemini-mode no-quota path for streaming and non-streaming operations.
- Consolidate summary prompt builder using effective settings and optional instruction merge.

2. `apps/api-bun/src/index.ts`
- Keep resummarize behavior aligned with new Gemini path and consistent error propagation.

3. `apps/api-bun/src/application/job-processor.ts`
- Validate downstream calls align with updated AI client contract.

### API/Runtime Contracts
- `/ai/free-quota` remains source for free-tier counters.
- `/jobs/:id/resummarize` must preserve quota error semantics in free mode and avoid false quota impact in Gemini mode.

## Status

✅ Completed
