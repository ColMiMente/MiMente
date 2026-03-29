---
name: fsd-architecture
description: Enforces the mandatory Feature-Sliced Design (FSD) / View-oriented architecture rules for the frontend. Use this skill WHENEVER generating, refactoring, or modifying frontend code (Astro, SolidJS components, stores, or services) to ensure strict compliance with project architecture.
---

# Frontend Architecture Rules (FSD)

This project strictly follows a **View-oriented Architecture (Feature-Sliced Design)** for its frontend (Astro + SolidJS). When writing, refactoring, or moving front-end code, you MUST follow these 5 mandatory rules. 

Failure to follow these rules will break the project's architectural integrity, creating "God Objects", circular dependencies, and unscalable spaghetti code.

---

## The 5 Strict Rules

### 1. Cohesive Grouping (Colocation)
All components, stores, services, and hooks that belong exclusively to a specific functional view (e.g., `dashboard`, `project`, `login`) MUST live together inside `src/views/<name>/`.

- **Source / Rationale:** [Astro Documentation: Project Structure](https://docs.astro.build/en/basics/project-structure/). Astro explicitly states: *"You are free to organize your components however you like."* Instead of a flat `/components` directory, FSD groups by feature. If you delete a feature, you delete a single folder without leaving abandoned code in global `/services` or `/stores` folders.
- 🔴 **Bad Practice (Flat & Monolithic):**
  - `src/components/dashboard/DashboardStats.tsx`
  - `src/stores/dashboard.store.ts`
  - `src/services/dashboard.service.ts`
- ✅ **Good Practice (FSD / Colocation):**
  - `src/views/dashboard/ui/DashboardStats.tsx`
  - `src/views/dashboard/stores/dashboard.store.ts`
  - `src/views/dashboard/services/dashboard.service.ts`

### 2. Strict Boundaries (Isolation)
A module/view MUST NEVER import deep relative paths from another module's internal structure. It must only interact with other modules via their Public API.

- **Source / Rationale:** Prevents "spaghetti code" and circular dependencies. It enables future micro-frontend extractions and keeps domain contexts isolated.
- 🔴 **Bad Practice (Deep internal import crossing domain lines):**
  - `import { EnvironmentPanel } from '../../project/ui/tabs/EnvironmentPanel'`
- ✅ **Good Practice (Consuming the public API boundary):**
  - `import { EnvironmentPanel } from '@views/project'`

### 3. Mandatory Public API (Barrel Files)
Every view directory in `src/views/` MUST have an `index.ts` file at its root. This file acts as the public API boundary for the module.

- **Source / Rationale:** Modern bundlers like Vite (which Astro uses) have excellent Tree-Shaking, rendering historical performance concerns about large barrel files obsolete. Barrel files hide implementation complexity. If the internal structure of `views/dashboard/ui/` changes, the consumer importing from `@views/dashboard` never breaks.
- 🔴 **Bad Practice (No barrel file, forcing consumers to guess internal paths):**
  - `<view directory has no index.ts>`
- ✅ **Good Practice (Clear Public Interface):**
  - `export { DashboardPage as DashboardView } from './ui/DashboardPage';`
  - `export type { DashboardConfig } from './types.ts';`

### 4. Relative & Delegated State
SolidJS stores (`createStore`) and signals that belong to a single view MUST reside inside that view. Global state (`src/shared/stores/`) is ONLY permitted if two or more completely independent domains require the exact same state.

- **Source / Rationale:** [SolidJS Complex State Management Guide](https://docs.solidjs.com/guides/complex-state-management). SolidJS reactivity works best when colocated near the components that consume it. A massive global state object is an anti-pattern in modern reactive frameworks. Keep reactivity scoped locally.
- 🔴 **Bad Practice (Globalizing isolated state):**
  - Storing the selected tab state of the "Project Settings" in `src/stores/global.store.ts`.
- ✅ **Good Practice (Localized state proxy):**
  - Storing the selected tab state in `src/views/project/stores/tabs.store.ts`.

### 5. Minimal Astro Shells
The `src/pages/` directory is strictly for Astro file-based routing. Astro pages (`.astro` files) MUST be minimal shells.

- **Source / Rationale:** Decouples Astro's routing mechanics from your SolidJS business logic. If Astro deprecates API features or changes its routing engine, your core SolidJS logic remains completely untouched in `/views`.
- 🔴 **Bad Practice (Thick Routing Files):**
  - Calling the backend API mapping data, computing state, and writing 500 lines of logic directly inside `src/pages/dashboard.astro`.
- ✅ **Good Practice (Thin Routing Shells):**
  - ONLY doing: `import { DashboardView } from '@views/dashboard';` and rendering `<DashboardView client:load />` inside a Layout.

---

## Practical Reference Example

When working on a feature like "Project Settings", the ultimate structure MUST look exactly like this:

```text
frontend/src/
├── pages/
│   └── project/
│       └── [id].astro           -> Minimal shell (Rule 5): `import { ProjectSettings } from '@views/project'`
│
├── views/                       -> Colocation by Feature (Rule 1)
│   └── project/                 
│       ├── ui/                  -> Internal SolidJS components
│       │   ├── ProjectSettings.tsx
│       │   └── EnvironmentPanel.tsx
│       ├── services/            -> Local API fetchers
│       │   └── project.service.ts
│       ├── stores/              -> Local SolidJS state (Rule 4)
│       │   └── environment.store.ts
│       └── index.ts             -> Barrel file Public API (Rule 3)
│
└── shared/                      -> Only truly generic cross-domain utilities
    ├── api/                     
    └── ui/                      
```

**CRITICAL DIRECTIVE FOR ALL AGENTS:** 
Whenever asked to "create a new component", "add state to a view", or "fetch new data", you must FIRST identify which *View* (Domain) it belongs to, and then place it according to these structural rules.
