# YouTube Transcript-Only Stability Plan

## Context
The dev environment is running with Docker Compose, but the dashboard system card shows Worker in red intermittently and YouTube processing sometimes ends up in local download + Whisper flow.

The new requirement is strict:
1. Worker must be green in the system status card.
2. For YouTube, processing must always use native YouTube transcript retrieval.
3. Local audio download + local Whisper transcription must be disabled for YouTube jobs.

## Objective
- Make Worker connectivity stable from `api-bun` to `worker-py` for health checks.
- Enforce transcript-only policy for YouTube in `worker-py`.
- Keep job lifecycle transparent: fail fast with explicit reason if native transcript is unavailable.
- Validate behavior from UI and logs using Playwright + Docker.

## Scope
### Components
1. `apps/worker-py/app/main.py`
2. `apps/worker-py/app/services/youtube_transcript_service.py`
3. `apps/api-bun/src/infrastructure/worker-client.ts`
4. `apps/api-bun/src/index.ts`
5. `apps/api-bun/src/application/job-processor.ts`

### Runtime Validation
1. `docker compose -f docker-compose.dev.yml --env-file .env.dev up --build -d`
2. `docker compose ... logs api-bun`
3. `docker compose ... logs worker-py`
4. Playwright checks on `http://localhost:4322/dashboard` and `http://localhost:4322/jobs`

## Research Notes
### Web research (completed)
- Source reviewed: `youtube-transcript-api` GitHub README
- Key findings:
1. Native transcript retrieval supports manual and generated transcripts.
2. Cloud/IP blocking can happen (`RequestBlocked` / `IpBlocked`) and usually requires proxy strategy.
3. Cookie authentication is currently limited in upstream README notes.

- Source reviewed: `yt-dlp` GitHub README
- Key findings:
1. Subtitle-only extraction options exist (`--write-subs`, `--write-auto-subs`, `--skip-download`) and can be used as native subtitle fallback.
2. Keeping `yt-dlp` updated is critical for YouTube extractor reliability.

### Context7 MCP research (attempted)
- Attempted for `/jdepoix/youtube-transcript-api` and `/yt-dlp/yt-dlp`.
- Current result: tool error (`fetch failed`).
- Action: continue implementation with verified web sources; retry Context7 later in this task if service recovers.

## Implementation Plan
### Phase 1: Connectivity and Health
- [x] Add timeout guards in `/health` aggregation to avoid endpoint hangs.
- [x] Harden `worker-client` URL policy (no localhost fallback when `WORKER_URL` is set).
- [x] Tune worker health check retry/timeout so dashboard card is stable green when worker is alive.
- [x] Validate worker status from dashboard and API response consistency.

### Phase 2: YouTube Transcript-Only Policy
- [x] Remove YouTube fallback to local download + Whisper in `/transcribe` flow.
- [x] Return explicit policy error when native transcript is unavailable.
- [x] Ensure jobs move to failed state with clear reason instead of hanging/transcribing locally.

### Phase 3: UX/Observability
- [x] Make job progress texts neutral (avoid implying Whisper path by default).
- [x] Add clear user-facing message for transcript-only failures.
- [x] Verify status card and jobs page behavior with real dev user.

### Phase 4: Validation
- [x] Docker log verification for successful native transcript path.
- [x] Playwright login with `DEV_E2E_USER_EMAIL` and dashboard status check.
- [x] Process at least one video that has native transcript and confirm no local-download path is used.
- [x] Process one video without transcript and confirm fast fail with policy message.

## Technical Decision Log
1. Keep strict YouTube policy: native transcript only.
2. Do not auto-fallback to local audio download for YouTube.
3. Preserve worker model endpoints for now, but they are no longer part of the YouTube processing path.

## Current Status
✅ Completed

## Next Immediate Actions
1. Monitor health metrics for 24h in dev to confirm no transient regressions.
2. Optionally align remaining UI copy that still references Whisper in static helper text.
