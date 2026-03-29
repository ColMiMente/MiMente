# 09 - Jobs Editor Enhancements (Transcript, Suggested Tags, AI Rewrite)

## Context

The Jobs editor page at `/jobs/:id` already lets users edit title, summary, and categories, then save to Notion and Supabase.

Current gaps in the UX:
1. Users cannot quickly copy the full YouTube transcription from the editor.
2. Users do not get clear, visible suggested categories/tags in the editing flow, even though AI tags are already generated and stored.
3. Users cannot request an AI-driven rewrite/regeneration of the summary directly from the editor.

This creates friction in the review-and-publish step, especially when users want to iterate quickly before saving to Notion.

## Objective

Implement three improvements in the Jobs editor:
1. Add a button to copy the full transcription.
2. Show recommended tags/categories based on the video output, to guide the user before saving.
3. Add an AI action to regenerate or modify the summary from the current transcription, with an optional user instruction.

## Scope

### Frontend
1. `apps/web/src/views/jobs/ui/JobEditor.tsx`
2. `apps/web/src/views/jobs/services/jobs.service.ts`
3. `apps/web/src/views/jobs/index.ts` (if new service/type exports are needed)

### Backend
1. `apps/api-bun/src/index.ts`
2. `apps/api-bun/src/application/job-processor.ts` (only if service extraction is needed)
3. `apps/api-bun/src/domain/processing-job.ts` (only if typing contracts change)

### Tests
1. `tests/e2e/tests/**` (new or updated Playwright test)
2. `tests/api-bun/integration/**` (new integration test for new endpoint)

## Research Notes (Context7 + Internet)

### Context7 MCP
- Attempted to use Context7 (`resolve-library-id`) multiple times.
- Current status during this task: unavailable (`TypeError: fetch failed`).
- Decision: proceed with official vendor docs via web sources and include this note for traceability.

### Internet sources consulted
1. MDN Clipboard API (`Clipboard.writeText`) and web.dev async clipboard guidance
- Use `navigator.clipboard.writeText()` in secure context.
- Handle permission/NotAllowed errors with explicit user feedback.
- Trigger copy from a user gesture (button click) and provide success/error state.
- Add feature detection/fallback strategy for unsupported contexts.

2. OpenAI Prompt Engineering guide
- Use explicit task instructions and clear output constraints.
- Keep prompt structure stable and provide user-provided instruction as controlled input.
- Iterate prompts with measurable behavior and avoid hidden assumptions.

3. Playwright best practices
- Test user-visible behavior only.
- Prefer resilient locators (`getByRole`, `getByText`) over fragile selectors.
- Keep tests isolated and deterministic.

4. Notion request limits (official Notion API docs)
- Respect API rate limits and retry behavior.
- Keep tags payload practical and bounded to avoid oversized requests.

## Functional Design Decisions

1. Copy transcript UX
- Add a dedicated “Copy transcript” action in the editor.
- If transcription is missing, disable action and show a clear reason.
- Show transient success/error feedback after click.

2. Suggested tags/categories UX
- Render AI-generated tags as recommendations in a dedicated section.
- Make recommendations actionable (click to reuse) and non-destructive.
- Keep user-selected categories independent from suggested tags unless the user confirms changes.

3. AI summary regeneration/modification
- Add new endpoint: `POST /jobs/:id/resummarize`.
- Input contract:
  - `instruction?: string` for modifications like tone, length, or focus.
- Behavior:
  - Use job transcription as primary source.
  - Regenerate summary using existing AI client pipeline.
  - Optionally regenerate suggested tags from the same source for consistency.
  - Persist updated summary/tags in job draft fields.
- Security:
  - Auth required; verify job ownership.
- Compatibility:
  - Allow for jobs in `ready` and `saved` states.

## Implementation Plan

### Phase 1: Analysis and contract
- [x] Confirm current editor data flow (`/jobs/:id`) and where `transcription`, `ai_tags`, and `summary_markdown` are consumed.
- [x] Define API contract for `POST /jobs/:id/resummarize`.
- [x] Ensure no conflict with existing draft/save endpoints.

### Phase 2: Backend implementation
- [x] Implement `POST /jobs/:id/resummarize` in `apps/api-bun/src/index.ts`.
- [x] Validate user auth and job ownership.
- [x] Regenerate summary from transcription with optional instruction.
- [x] Regenerate/reuse tags and persist updates.
- [x] Return updated job payload and clear error messages.

### Phase 3: Frontend implementation
- [x] Add transcript copy button with robust clipboard handling and feedback.
- [x] Add “Suggested tags/categories” section in Job editor.
- [x] Add AI rewrite UI (optional instruction input + action button).
- [x] Update editor state with API response without full page reload.

### Phase 4: Validation with Playwright MCP
- [x] Start dev stack and authenticate with `DEV_E2E_USER_EMAIL` from `.env.dev`.
- [x] Validate copy transcript flow.
- [x] Validate suggested tags rendering.
- [x] Validate AI summary rewrite flow and updated content visibility.

### Phase 5: Automated tests
- [x] Add backend integration test for `POST /jobs/:id/resummarize`.
- [x] Add/extend E2E test for editor actions.
- [x] Keep locators user-facing and test assertions web-first.

### Phase 6: Full verification
- [x] Run relevant API tests.
- [x] Run E2E tests.
- [x] Run full test suite and confirm green.
- [x] Run requested dev command:
  - `docker compose -f docker-compose.dev.yml --env-file .env.dev up --build -d`

## Technical Details

### Backend endpoint proposal
- **Endpoint**: `/jobs/:id/resummarize`
- **Method**: `POST`
- **Body**:
  - `instruction` (optional string)
- **Response**:
  - `success`
  - `job` (updated fields: `summary_markdown`, `ai_tags`, timestamps/step if used)
  - `message` or `error`

### UI states to include
1. `isCopyingTranscript` and copy feedback
2. `isResummarizing` and AI action feedback
3. Inline errors for endpoint failures

### Risk notes
1. Clipboard API may fail outside secure context or in unsupported browsers.
2. AI regeneration latency can be high; loading state and button lock are required.
3. Saved jobs with missing transcription need graceful fallback behavior.

## Status

✅ Completed

Additional refinement delivered after initial scope:
1. Clicking a suggested tag now adds it to category selection and creates the category automatically if it does not exist.
2. Category multi-select closes when clicking outside.
3. "Ajustar resumen con IA" is now placed below "Resumen del Contenido".
