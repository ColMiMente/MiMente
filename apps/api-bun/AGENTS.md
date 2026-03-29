# ⚡ Backend API Orchestrator (Bun + ElysiaJS)

This layer operates as the primary state gateway, authenticating the frontend, writing to the Supabase database, and polling the Python Worker for complex AI media ingestion tasks.

## 🛠️ Core Technology
- **Runtime**: `Bun` (v1.x)
- **API Framework**: `ElysiaJS`
- **Data Backend**: Supabase PostgreSQL + `pgvector`

## 🗂️ Architectural Rules
1. **Clean Architecture Matrix (`src/`)**:
   - `/domain`: Pure data models and entities mapping. Zero external dependencies here.
   - `/application`: Business orchestration strategies and Use Cases (e.g. `process-url.ts`).
   - `/infrastructure`: Adapters bridging third-parties (Notion APIs, LLMs, Supabase Clients, Python APIs).
   
2. **Strict Multi-User Database Context**:
   - Endpoints are gated by `auth-middleware.ts` resolving `userId` strictly from the JWT Bearer token.
   - Always instantiate the isolated `create-user-client` Supabase factory so the query runs inheriting Postgres Row Level Security `(select auth.uid())` permissions. Do not trust client payloads for user identification.

3. **Per-User Integration Gate**:
   - `NOTION_KEY` and LLM configurations are fetched dynamically from `user_integrations` and `user_settings` respectively per user. Do not utilize static or hardcoded `.env` files for production application state.

## 💻 Dev Environment
Execute within `apps/api-bun`:
- Install / Update Deps: `bun install`
- Run Server: `bun run dev`
