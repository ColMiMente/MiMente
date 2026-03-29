# 🎨 Frontend Application (Astro & View-Oriented FSD)

This boundary represents the UI interactive layer connecting to the API orchestrator.

## 🛠️ Stack & Required Skills
When modifying or reviewing code in this directory (`apps/web`), you **MUST** explicitly understand and apply these active skills:
- **Design Architecture**: `@[c:\Users\cuadr\Desktop\mi_cerebro\.agents\skills\fsd-architecture\SKILL.md]` (Strict Feature-Sliced Design adherence)
- **CSS Strategy**: `@[c:\Users\cuadr\Desktop\mi_cerebro\.agents\skills\tailwindcss-mobile-first\SKILL.md]` (Tailwind CSS v4 guidelines)
- **Framework Strategy**: `@[c:\Users\cuadr\Desktop\mi_cerebro\.agents\skills\astro-framework\SKILL.md]` (Astro Shells, Islands logic, and SSR adapters)

## 🗂️ Core Architectural Rules
1. **Feature-Sliced Design (`src/views`)**: Ensure absolute Colocation. No monolithic global stores or cross-dependencies. Everything a feature requires (UI, stores, services, APIs) must belong to its isolated view folder.
2. **Astro Shells (`src/pages`)**: Astro documents act solely as declarative routing shells loading components (Islands). Complex logic lives in the `views/`.
3. **State Management**: Scoped strictly to local view logic stores. Avoid traversing globals.
4. **Authentication Runtime**: JWTs acquired from Supabase Auth are mapped locally and intercepted by `shared/api/api-client.ts` as Bearer tokens automatically.

## 💻 Dev Environment
Execute within `apps/web`:
- Install / Update Deps: `bun install`
- Start SSR Server: `bun run dev`
