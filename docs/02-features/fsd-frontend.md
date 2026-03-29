# Feature-Sliced Design (FSD) in Frontend

## Context
The Astro+SolidJS+React frontend migrated from a flat architecture (`src/components`, `src/services`, `src/stores`) to a view-oriented Feature-Sliced Design (`src/views`). This shift isolates domains and provides predictable locations for API states, preventing spaghetti code as outlined in `taskReadme/01-FSD-Refactor-Plan.md`.

## Architecture Guidelines

Our FSD implementation splits the web app into core layers:
1. **`src/app/`**: Global initialization and wrapper layouts (e.g. `layout.astro`).
2. **`src/views/`**: The distinct business features of the system.
3. **`src/shared/`**: UI fragments and APIs completely decoupled from specific business context (buttons, global http clients with JWT bearer logic).
4. **`src/pages/`**: Only Astro routing "shells" that delegate behavior to the `views/`.

## Anatomy of a View

A view (e.g., `/jobs`) must encapsulate everything it needs to function:
```text
src/views/jobs/
├── ui/                 # React/Solid components directly tied to jobs
│   ├── JobEditor.tsx
│   ├── JobsList.tsx
├── stores/             # Local state management for jobs
│   ├── jobs.store.ts
├── services/           # Data fetching and mutation directly targeting /jobs endpoints
│   ├── jobs.service.ts
└── index.ts            # Public API (Export only what consuming Shells need)
```

## Rules of FSD
1. **Colocation**: Everything related to a feature stays in its folder. Avoid cross-view deep dependencies.
2. **Public APIs**: A view exposes an `index.ts`. Other views or pages must ONLY import from this barrel file, never directly from internal files (`src/views/jobs/ui/JobEditor`).
3. **Shell Routing**: Astro pages under `src/pages` are intentionally stupid. They do not calculate complex reactivities. They simply parse url params, import from `src/views/...` and mount the Islands.
4. **ViewTransitions UX**: The project leverages full-width responsiveness and `ViewTransitions` enabled across layouts to prevent SPA jumpiness. State should gracefully persist or rehydrate on boundary loads.
