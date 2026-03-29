# Gemini Gem Integration — Summary Provider

## Context
Mi Mente Online uses a round-robin AI provider system (Groq, Cerebras, OpenAI) for generating summaries of YouTube transcriptions. The user wants to add Gemini as a dedicated provider for summaries, leveraging a custom "Gem" (system instruction) that produces higher-quality, structured knowledge summaries.

## Objective
- Add Google Gemini as a new AI provider via its OpenAI-compatible endpoint (zero new dependencies)
- Allow forcing Gemini as the exclusive provider for summaries via settings
- Support a custom "Gem instruction" (rich system prompt) stored in settings

## Scope
- `apps/api-bun/src/infrastructure/ai-client.ts` — add Gemini provider + dedicated provider logic
- `.env.dev` — add `GEMINI_API_KEY`
- `docker-compose.dev.yml` — pass env var
- `supabase/migrations/` — new settings migration

## Implementation Plan

### Phase 1: Environment & Provider Registration
- [x] Add `GEMINI_API_KEY` to `.env.dev`
- [x] Register Gemini in `initializeProviders()` using OpenAI-compat endpoint
- [x] Pass env var through docker-compose

### Phase 2: Dedicated Provider for Summaries
- [x] Add `getProviderByName()` method
- [x] Add `streamChatWithProvider()` / `chatWithProvider()` methods
- [x] Modify `streamSummarize()` and `summarize()` to check `ai.summary.provider` setting
- [x] Use `ai.summary.gem_instruction` as system prompt when Gemini is selected

### Phase 3: Database
- [x] Migration with `ai.summary.provider`, `ai.summary.model`, `ai.summary.gem_instruction`

### Phase 4: Verification
- [x] Docker rebuild and verify Gemini appears in provider stats (when key is set)
- [x] Test `/ai/test` with dedicated provider (Gem Mode log confirmed)
- [x] Verify settings override works via system_settings
- [x] Verify fallback to round-robin when dedicated provider fails
- [x] Model override only applies to gemini provider (not others)

## Status
✅ Completed
