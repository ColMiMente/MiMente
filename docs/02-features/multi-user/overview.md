# Multi-User Architecture

## Overview

Mi Mente Online supports multiple users with full data isolation. Each user authenticates via Supabase Auth, and all data access is scoped to the authenticated user through JWT validation and PostgreSQL Row-Level Security (RLS).

## Authentication

1. User can register from `/register` (linked from `/login`) with full name, email, and password
2. User logs in via Supabase Auth → receives JWT
3. Frontend `api-client.ts` attaches JWT as `Bearer` token on every request
4. Backend `auth-middleware.ts` validates JWT and derives `userId` from the token
5. `create-user-client.ts` creates a Supabase client scoped to that user
6. No API route accepts client-supplied userId — always derived from JWT

Guest access is also available from `/login` via `Modo invitado`, which signs in with a fixed demo account managed by the backend.

Guest mode flow:
- The login view sends a request to a public endpoint that ensures the demo account exists.
- The backend creates the demo account on first use and reuses it on subsequent logins.
- After ensure succeeds, frontend signs in with the fixed guest credentials and redirects to dashboard.

## Data Isolation

- All tables enforce RLS with `TO authenticated` and `(select auth.uid())`
- `notion_page_chunks` has denormalized `user_id` for direct vector filtering (avoids JOIN in hot path)
- `match_chunks_v2` filters on `npc.user_id` instead of joining through `notion_pages`
- Vector index: HNSW (m=16, ef_construction=64)

## Settings

- `system_settings` — global defaults, writable only by `service_role`
- `user_settings` — per-user overrides (PK: user_id + key)
- `get_effective_setting(user_id, key)` — returns user override or system default

## Per-User Notion Integration

- Credentials stored encrypted in `user_integrations` table (one row per user+provider)
- `UserNotionService`: connect, disconnect, test, getClientForUser, getCredentials
- Indexing and save operations use per-user Notion API keys at runtime
- No global Notion config — each user manages their own workspace connection

## Profile Management

- `profiles` table extended with: timezone, language, onboarding_completed, last_active_at
- `GET /me`, `PUT /me` — read/update profile
- `DELETE /account` — cascading delete of all user data
- Frontend `/profile` page with integrations overview

## Key Files

| File | Purpose |
|------|---------|
| `apps/web/src/lib/api-client.ts` | Shared HTTP client, attaches Bearer JWT |
| `apps/web/src/views/auth/services/auth.service.ts` | Login/register/guest auth orchestration |
| `apps/api-bun/src/infrastructure/auth-middleware.ts` | JWT validation, derives userId |
| `apps/api-bun/src/infrastructure/create-user-client.ts` | User-scoped Supabase client factory |
| `apps/api-bun/src/index.ts` | Public auth endpoints (`/auth/register`, `/auth/guest/ensure`) |
| `apps/api-bun/src/infrastructure/user-notion-client.ts` | Per-user Notion credential service |

## Database Tables

| Table | Purpose |
|-------|---------|
| `profiles` | User identity + preferences |
| `user_settings` | Per-user config overrides |
| `user_integrations` | Encrypted provider credentials |
| `system_settings` | Global system defaults |

## Security Tests

`test/api-bun/integration/sec-010-multiuser-isolation.test.ts` covers 12 isolation scenarios:
- Cross-user data isolation for jobs, tags, categories, pages, settings, integrations, profiles
- Authentication enforcement on protected routes
- Account deletion cascade verification
