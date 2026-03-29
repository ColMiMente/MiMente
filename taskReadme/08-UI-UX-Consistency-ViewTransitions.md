# 08 - UI/UX Consistency & View Transitions

## Context

The application has a solid, professional visual design built on a dark theme with purple/cyan accent colors, Tailwind v4, and Astro's `ClientRouter` for SPA-style navigation. The layout hierarchy is:

```
Layout.astro (HTML shell, ClientRouter, Toaster, RouteProgress)
  └── AppLayout.astro (AuthGuard, Header sticky, 2-col grid with sidebar)
        ├── slot="header" → PageHeader.astro (static, zero JS)
        ├── slot="main"   → interactive React views
        └── slot="sidebar" → optional right column
```

Most pages follow this pattern consistently, but several do not — creating a fragmented UX where some pages have titles and proper structure while others feel incomplete.

---

## Problems Identified

### 1. Missing PageHeaders
| Page | Status | Issue |
|------|--------|-------|
| `/dashboard` | ✅ Has PageHeader | "Dashboard" + icon + subtitle |
| `/chat` | ✅ Has PageHeader | "Chat con tu Cerebro" |
| `/indexing` | ✅ Has PageHeader | "Motor de Búsqueda Semántica" |
| `/settings` | ✅ Has PageHeader | "Configuración" |
| `/profile` | ✅ Has PageHeader | "Profile" |
| `/jobs` | ❌ **Missing** | No title, no visual structure |
| `/jobs/[id]` | ❌ **Missing** | No context of what's being viewed, no back nav |
| `/debug` | ❌ **Different layout** | Uses base `Layout.astro`, no nav |

### 2. View Transition Name Mismatch
- `AppLayout.astro` uses `transition:name="main-content"` on the content div.
- `global.css` defines `::view-transition-old(page-content)` animation rules.
- **Result**: The slide animation defined in CSS for `page-content` is never applied because the actual name is `main-content`. Pages animate with the root default fade instead of the defined slide.

### 3. Nested View Transition Names (Rendering Conflict)
- `AppLayout.astro` `<style>` sets `view-transition-name: main-area` on `<main>` via scoped CSS.
- The same component also sets `transition:name="main-content"` on a child `<div>` inside that `<main>`.
- Having two nested DOM elements with explicit `view-transition-name` values causes the browser to try to take separate snapshots of a parent and its child, which can produce visual artifacts (double-animation, clipping, incorrect layering).

### 4. Empty Transition Element
- `AppLayout` always renders `<div transition:name="page-header"><slot name="header" /></div>`.
- On `/jobs` and `/jobs/[id]`, no header slot content is provided.
- The empty div with the `transition:name` still participates in the view transition as an empty element, potentially causing a subtle visual flicker.

### 5. Inconsistent Animation Durations
- `/jobs` uses `transition:animate={fade({ duration: '0.12s' })}` explicitly.
- Other pages use Astro's default animation duration (implicitly faster or slower).
- The `::view-transition-old(root)` in `global.css` is set to `0.35s` but the `jobs-main` custom animation is `160–180ms`. No unified timing token.

---

## Objective

1. **Every authenticated page** must have a consistent `PageHeader` with title, icon, and optional subtitle.
2. **Fix view transition name mismatch** so the `page-content` slide animation in `global.css` is actually used.
3. **Remove nested view-transition-name conflict** in `AppLayout`.
4. **Conditionally render the page-header wrapper** only when the slot has content.
5. **Standardize transition durations** across all pages for a cohesive feel.

---

## Scope

- `apps/web/src/layouts/AppLayout.astro`
- `apps/web/src/pages/jobs/index.astro`
- `apps/web/src/pages/jobs/[id].astro`
- `apps/web/src/views/jobs/ui/JobEditor.tsx` (check if it has its own header)
- `apps/web/src/styles/global.css`

---

## View Transitions Best Practices (Research)

Based on Astro docs and Chrome developer documentation:

### Naming Strategy
- Use `transition:name` for **shared element transitions** — elements that should morph between two pages (e.g., a thumbnail that expands to fill the editor, or a card title that becomes a page heading).
- Avoid naming elements that don't need to individually animate (let the root crossfade handle them).
- Each `view-transition-name` must be **unique per document** at any given time. Two elements with the same name on the same page causes undefined behavior.
- Group names by semantic meaning: `page-content`, `page-header`, `sidebar`, `jobs-card-{id}`.

### Animation Strategy
- **Root crossfade** (`::view-transition-old(root)`) handles the overall page swap — keep it short (200–350ms).
- **Named elements** animate independently on top of the root transition — use them for hero/shared elements.
- **DO NOT** put `view-transition-name` on both a parent and a child — only the most specific one should be named.
- Use `transition:persist` for elements that shouldn't re-render: `Header`, `Navigation`, `UserMenu`.
- Use `prefers-reduced-motion` media query to disable all transitions for accessibility (already done).

### Astro-Specific
- `transition:name` directive is equivalent to setting `view-transition-name` via inline style but integrated into the Astro build.
- `Astro.slots.has('header')` can conditionally decide whether to render a slot wrapper.
- `::view-transition-old/new` CSS rules in `global.css` must match the exact `transition:name` values used in templates.
- `RouteProgress` component with `transition:persist` provides loading feedback during navigation.

### Recommended Timing Tokens
| Element | Duration | Easing |
|---------|----------|--------|
| Root crossfade | 250ms | ease-in-out |
| Page content slide | 300ms | cubic-bezier(0.4, 0, 0.2, 1) |
| Page header fade | 200ms | ease-out |
| Card morph (jobs) | 200ms | cubic-bezier(0.4, 0, 0.2, 1) |

---

## Implementation Plan

### Phase 1: Fix AppLayout View Transition Architecture
- [ ] Remove `view-transition-name: main-area` from `main` in scoped `<style>` (prevent nested conflict)
- [ ] Remove `view-transition-name: sidebar-area` from `aside` in scoped `<style>`
- [ ] Rename `transition:name="main-content"` to `transition:name="page-content"` to match CSS rules
- [ ] Use `Astro.slots.has('header')` to conditionally render the page-header wrapper div
- [ ] Standardize the main content animation duration to 250ms

### Phase 2: Add PageHeader to Jobs Pages
- [ ] `jobs/index.astro`: Add `<Fragment slot="header"><PageHeader ... /></Fragment>` with appropriate title/icon/subtitle
- [ ] `jobs/[id].astro`: Add `<Fragment slot="header"><PageHeader ... /></Fragment>` with back breadcrumb to `/jobs`
- [ ] Check `JobEditor.tsx` — if it renders its own internal title, decide which approach to keep

### Phase 3: CSS View Transition Cleanup
- [ ] Verify `::view-transition-old(page-content)` in `global.css` matches the renamed transition
- [ ] Add `::view-transition-old(page-header)` / `::view-transition-new(page-header)` quick fade rule
- [ ] Standardize timing across all named transitions to use consistent durations
- [ ] Keep `jobs-main` custom animation as-is (it's the shared element hero transition)

### Phase 4: Visual Verification
- [ ] Run Playwright to navigate to every page and screenshot
- [ ] Verify `/jobs` shows title header
- [ ] Verify `/jobs/[id]` shows header with breadcrumb
- [ ] Verify transitions between pages are smooth and consistent
- [ ] Verify no flicker on empty header slot
- [ ] Verify shared element transition works: click a job card → smooth morph to editor

---

## Technical Details

### Files to Modify

1. `apps/web/src/layouts/AppLayout.astro`
   - Remove CSS `view-transition-name` declarations from scoped `<style>`
   - Rename `main-content` → `page-content` on the content div
   - Use `Astro.slots.has('header')` for conditional rendering

2. `apps/web/src/pages/jobs/index.astro`
   - Add `PageHeader` import
   - Add `slot="header"` Fragment with "Cola de Procesamiento" title, 🎬 icon

3. `apps/web/src/pages/jobs/[id].astro`
   - Add `PageHeader` import
   - Add `slot="header"` Fragment with "Detalle del Video" title, breadcrumbs to `/jobs`

4. `apps/web/src/styles/global.css`
   - Update `page-content` transition rules (already correct name)
   - Add `page-header` transition rule
   - Normalize timing tokens

### PageHeader Config for Jobs Pages

```astro
<!-- jobs/index.astro -->
<PageHeader
  title="Cola de Procesamiento"
  subtitle="Gestiona tus videos procesados, en progreso y guardados en Notion."
  icon="🎬"
/>

<!-- jobs/[id].astro -->
<PageHeader
  title="Detalle del Video"
  subtitle="Revisa el resumen generado y guarda el contenido en Notion."
  icon="📄"
  breadcrumbs={[{ label: "Cola", href: "/jobs" }]}
/>
```

### AppLayout Conditional Header Slot

```astro
---
const hasHeader = Astro.slots.has('header');
---

{hasHeader && (
  <div transition:name="page-header">
    <slot name="header" />
  </div>
)}
```

### Transition Name Rename

In `AppLayout.astro` change:
```astro
<!-- Before -->
<div transition:name="main-content" class="space-y-12 md:space-y-8">

<!-- After -->
<div transition:name="page-content" class="space-y-12 md:space-y-8">
```

This makes the `::view-transition-old(page-content)` slide animation in `global.css` activate correctly.

---

## Status
🚧 In Progress
