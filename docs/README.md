# 🧠 Mi Mente Online Documentation

> Your automated "second brain" for ingesting, processing, and organizing multimedia knowledge.

## Documentation Structure

This documentation is organized following the Diátaxis framework:

### [00-context/](./00-context/) — WHY and WHAT EXISTS
Contextual information about the project:
- **[Blueprint](./00-context/blueprint.md)** — High-level project overview, architecture, and status
- **[Vision](./00-context/vision.md)** — Product purpose, goals, and boundaries
- **[Assumptions](./00-context/assumptions.md)** — Constraints, risks, and technical decisions
- **[System State](./00-context/system-state.md)** — Current implementation status

### [01-product/](./01-product/) — WHAT the product must do
Product requirements and specifications:
- **[PRD](./01-product/prd.md)** — Product requirements document

### [02-features/](./02-features/) — HOW features are designed & built
Feature-specific documentation:
- **[YouTube Transcription](./02-features/youtube-transcription/)** — 3-layer transcription system

### [03-logs/](./03-logs/) — MEMORY (what changed over time)
Historical records:
- **[Implementation Log](./03-logs/implementation-log.md)** — Development history
- **[Decisions Log](./03-logs/decisions-log.md)** — Architectural decisions
- **[Bug Log](./03-logs/bug-log.md)** — Known issues and solutions
- **[Validation Log](./03-logs/validation-log.md)** — Testing and validation results
- **[Insights](./03-logs/insights.md)** — Lessons learned

### [04-process/](./04-process/) — HOW to work with this system
Operational guides:
- **[Development Setup](./04-process/dev-workflow.md)** — Local development guide
- **[Deployment](./04-process/deployment.md)** — Production deployment guide
- **[Configuration](./04-process/configuration.md)** — Environment variables reference

## Quick Links

| Topic | Description |
|-------|-------------|
| [Architecture](./00-context/blueprint.md#architecture) | System components and data flow |
| [YouTube Transcription](./02-features/youtube-transcription/) | How video transcription works |
| [API Reference](../apps/api-bun/src/index.ts) | Backend API endpoints |
| [Debug Page](../apps/web/src/pages/debug.astro) | Test interface at `/debug` |

## Project Overview

Mi Mente Online is a monorepo for ingesting, processing (AI), and organizing multimedia personal knowledge. It features:

- **📥 Universal Ingestion**: Download and process YouTube content
- **🗣️ Local Transcription**: Faster-Whisper for free, fast transcription
- **🤖 Hybrid Intelligence**: AI orchestration for summarization and key point extraction
- **🧠 Semantic Search**: Vector indexing in Supabase for RAG-based queries
- **⚡ Streaming UX**: Real-time responses with progress feedback

## Technology Stack

| Layer | Technology |
|-------|------------|
| Frontend | Astro 5 + React + TailwindCSS |
| API Orchestrator | Bun + ElysiaJS |
| AI Worker | Python 3.10 + FastAPI + Faster-Whisper |
| Database | Supabase (PostgreSQL + pgvector) |
| Memory | Notion API |
| Infrastructure | Docker Compose |
