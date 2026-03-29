# 10 - Free AI APIs Daily Rate Limit (10 requests/day)

## Context

The backend currently supports multiple AI providers:
1. Platform free providers (round-robin): Groq + Cerebras.
2. User-provided provider (Gemini integration with user key).

There is currently no strict per-user daily quota for free provider usage. This allows unlimited requests against free platform providers, which can increase cost/risk and reduce fairness.

## Objective

Enforce a per-user daily quota of 10 requests when requests are served by platform free AI providers.

Expected behavior:
1. If a request uses free providers, consume one daily quota unit.
2. If quota is exhausted, return HTTP 429 with clear payload and retry metadata.
3. If request uses user-owned Gemini key, do not consume free quota.
4. Quota resets automatically every day (UTC-based day boundary).

## Scope

### Backend
1. apps/api-bun/src/infrastructure/ai-client.ts
2. apps/api-bun/src/application/ask-brain.ts
3. apps/api-bun/src/application/process-url.ts
4. apps/api-bun/src/application/job-processor.ts
5. apps/api-bun/src/index.ts
6. apps/api-bun/src/application/free-ai-daily-quota-service.ts (new)

### Database (Supabase)
1. supabase/migrations/<new_migration>.sql

### Tests
1. tests/api-bun/unit/application/free-ai-daily-quota-service.test.ts (new)
2. Existing API/unit/e2e suites relevant to AI and jobs routes

## Research Notes (Context7 + Internet)

### Context7 MCP
- Attempted to query Context7 library docs (`resolve-library-id`) for `express-rate-limit`.
- Current status during this task: unavailable (`TypeError: fetch failed`).
- Decision: continue with official docs via web fetch and implement with repository constraints.

### Internet sources consulted
1. express-rate-limit docs (Mintlify + npm + GitHub)
- Modern options include `standardHeaders: 'draft-8'`, `legacyHeaders: false`, async `limit`, and custom stores.
- Memory store is not suitable for multi-instance or restart-persistent enforcement.
- Production recommendation: use external persistent/centralized store.

2. Express behind proxies guide
- Correct client identity depends on trusted proxy configuration.
- Relevant for IP-based limiters, but this project is JWT user-based, so user-id keying is preferred.

3. MDN 429 semantics
- 429 should include user-readable message and may include `Retry-After`.

## Technical Design Decisions

1. Limiter strategy
- Keep provider-level flow in current AI client.
- Enforce free-tier quota using persistent Supabase-backed counter (not in-memory limiter).
- Use authenticated `user_id` as key (not IP), consistent with existing multi-user architecture.

2. Atomicity and consistency
- Add SQL function to consume quota atomically and avoid race conditions under parallel requests.
- Store daily counters by `(user_id, usage_date)` with unique primary key.

3. Quota configuration
- Add system setting `ai.free.daily_limit` default `10`.
- Backend reads effective setting so the default can be changed later without code changes.

4. Error contract
- On exhaustion, return status `429` with structured error including:
  - message
  - limit
  - remaining
  - reset timestamp
- Include `Retry-After` response header based on next UTC day boundary.

## Implementation Plan

### Phase 1: Analysis
- [x] Identify all free-provider call sites in API routes/use-cases/jobs processor.
- [x] Confirm provider selection behavior for per-user Gemini vs free providers.
- [x] Define quota unit policy (1 consumed per free-provider AI call).

### Phase 2: Database
- [x] Create migration for `free_ai_daily_usage` table.
- [x] Create atomic SQL function `consume_free_ai_daily_quota(...)`.
- [x] Add index and RLS policy alignment (service role/admin usage).
- [x] Seed system setting `ai.free.daily_limit = 10`.

### Phase 3: Backend service
- [x] Create reusable quota service in application layer.
- [x] Add typed quota-exceeded error class.
- [x] Expose `consumeOrThrow(userId)` helper with reset metadata.

### Phase 4: Integration in AI flow
- [x] Integrate quota checks in free-provider execution paths in `ai-client`.
- [x] Propagate `userId` through ask/process/jobs AI call chains.
- [x] Ensure user-owned Gemini path does not consume free quota.

### Phase 5: API response behavior
- [x] Update central error handler to return HTTP 429 for quota exhaustion.
- [x] Add `Retry-After` header when quota is exhausted.
- [x] Keep existing error payload shape consistent.

### Phase 6: Validation
- [x] Add focused unit test for quota service behavior.
- [x] Run API/unit tests and fix regressions.
- [x] Run Playwright E2E with `.env.dev` credentials and validate blocked/free behavior.

### Phase 7: Full test pass
- [x] Execute full requested test run.
- [x] Confirm green status before closing task.

## Status

✅ Completed
