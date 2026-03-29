# 🖥️ Full-Width Responsive Refactor — Mobile-First + Desktop Full-Width

## Context

The application currently constrains content width to `max-w-5xl` (1024px) or `max-w-7xl` (1280px) via `AppLayout.astro`. On wide desktop screens (1440px+), this leaves significant empty space on both sides. Additionally, responsive patterns are inconsistent across views: some use `sm:` breakpoints, others `md:`, and most lack `lg:`/`xl:` breakpoints entirely. Spacing, heights, and grid columns are often hardcoded without responsive variants.

**Goal**: Make the application use full viewport width on desktop while maintaining a professional mobile-first responsive design. Each view must be self-contained, reusable, and follow the existing FSD architecture.

## Objective

1. Remove artificial max-width constraints — desktop should use full available width
2. Standardize responsive breakpoints across all views (consistent `sm:` → `md:` → `lg:` → `xl:` progression)
3. Fix broken mobile UX (hidden elements, hardcoded heights, missing touch targets)
4. Apply fluid spacing and typography from the existing custom theme
5. Ensure every view/component is reusable and scalable following FSD rules

## Scope

### Core Layout System
- `AppLayout.astro` — Remove `max-w-5xl`/`max-w-7xl`, use full-width with responsive padding
- `Header.astro` — Remove `max-w-7xl`, full-width header with responsive padding
- `Layout.astro` — No changes (already full-width base)
- `AuthLayout.astro` — Keep centered narrow layout (auth-specific)

### All App Views (9 views)
- Dashboard, Chat, Jobs, Categories, Indexing, Settings, Profile, Debug, Auth

### Shared Components
- `Navigation.tsx`, `PageHeader.astro`, `TipsCard.astro`, `QuickActions.astro`, `StatusIndicator.tsx`

---

## Diagnosis: Current Issues

| Issue | Impact | Location |
|-------|--------|----------|
| `max-w-5xl` / `max-w-7xl` constraints | Unused screen space on desktop | `AppLayout.astro`, `Header.astro` |
| Inconsistent breakpoint usage (`sm:` vs `md:`) | Layout shifts at different sizes | `JobCard`, `PageHeader`, `Navigation` |
| No `lg:` / `xl:` breakpoints | Views don't adapt to wide screens | All views |
| Hidden mobile elements (`sm:opacity-0`, `hidden sm:inline-flex`) | Content never visible on small phones | `JobCard` actions, `PageHeader` badge |
| Hardcoded min-heights (`min-h-[600px]`, `min-h-[400px]`) | Content too tall on mobile | `ContentEditor`, `ChatInterface` |
| Fixed spacing (no responsive) | Cramped on mobile, sparse on desktop | `Settings`, `Categories`, `TipsCard` |
| Grid jumps (2→4 cols) without intermediate | Abrupt layout changes | Dashboard stats grid |
| No fluid typography usage | Text doesn't scale with viewport | All views |

---

## Responsive Strategy

### Breakpoint Standard (all views MUST follow)
| Prefix | Width | Target |
|--------|-------|--------|
| (none) | 0px+ | Mobile phones (base) |
| `sm:` | 640px+ | Large phones |
| `md:` | 768px+ | Tablets |
| `lg:` | 1024px+ | Laptops |
| `xl:` | 1280px+ | Desktops |
| `2xl:` | 1536px+ | Wide desktops |

### Full-Width Layout Pattern
```
Mobile:   px-4        → 16px each side
Tablet:   px-6        → 24px each side  
Laptop:   px-8        → 32px each side
Desktop:  px-12       → 48px each side
Wide:     px-16       → 64px each side
```

### Grid Progression Standard
```
1 col  → 2 cols (sm:) → 2-3 cols (md:) → 3-4 cols (lg:) → 4+ cols (xl:)
```

---

## Implementation Plan

### Phase 0: Layout Foundation
> Core layout system that affects ALL views.

- [ ] **0.1** `AppLayout.astro` — Remove `max-w-5xl`/`max-w-7xl` container constraint. Replace with full-width + responsive horizontal padding (`px-4 sm:px-6 lg:px-8 xl:px-12 2xl:px-16`)
- [ ] **0.2** `AppLayout.astro` — Update grid system: keep `grid-cols-1 lg:grid-cols-4` for sidebar pages, but use `lg:grid-cols-[1fr_320px]` for better proportional sidebar
- [ ] **0.3** `AppLayout.astro` — Add responsive vertical spacing: `pt-4 sm:pt-6 md:pt-8 pb-24 md:pb-8`
- [ ] **0.4** `Header.astro` — Remove `max-w-7xl mx-auto` constraint. Full-width header with responsive padding matching AppLayout
- [ ] **0.5** `PageHeader.astro` — Fix badge visibility (remove `hidden sm:inline-flex`, use `inline-flex` always). Add responsive margins: `mb-4 md:mb-6 lg:mb-8`
- [ ] **0.6** `TipsCard.astro` + `QuickActions.astro` — Add responsive padding `p-4 md:p-5 lg:p-6`. Fix chevron visibility on mobile

### Files to Modify
1. `apps/web/src/layouts/AppLayout.astro`
2. `apps/web/src/components/Header.astro`
3. `apps/web/src/components/ui/PageHeader.astro`
4. `apps/web/src/components/ui/TipsCard.astro`
5. `apps/web/src/components/ui/QuickActions.astro`

---

### Phase 1: Dashboard View
> `src/views/dashboard/` — The main entry point, most visible view.

- [ ] **1.1** `EnhancedDashboard.tsx` — Remove internal `max-w-5xl mx-auto` constraint. Content should fill parent width
- [ ] **1.2** Stats grid — Change from `grid-cols-2 md:grid-cols-4` to `grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4` for smoother progression
- [ ] **1.3** `ContentEditor` / Input section — Adjust `min-h-[600px]` to `min-h-[300px] md:min-h-[400px] lg:min-h-[600px]` for responsive heights
- [ ] **1.4** Review all card components inside dashboard — Standardize padding to `p-4 md:p-6` pattern
- [ ] **1.5** `AiProviderCard` — Verify responsive behavior in sidebar context with new proportional layout
- [ ] **1.6** `dashboard.astro` — Update page to use `showSidebar=true` (keep sidebar) — sidebar will now use proportional width instead of fixed cols

### Files to Modify
1. `apps/web/src/views/dashboard/ui/EnhancedDashboard.tsx`
2. `apps/web/src/views/dashboard/ui/ContentEditor.tsx` (if exists separately)
3. `apps/web/src/views/dashboard/ui/AiProviderCard.tsx`
4. `apps/web/src/pages/dashboard.astro` (only if props change)

---

### Phase 2: Chat View
> `src/views/chat/` — Full-height interactive chat.

- [ ] **2.1** `ChatInterface.tsx` — Replace hardcoded height `h-[calc(100dvh-130px)]` with a more flexible approach: `h-[calc(100dvh-8rem)] lg:h-[calc(100dvh-10rem)]`
- [ ] **2.2** Message container — Ensure messages use full available width, with responsive padding inside bubbles
- [ ] **2.3** Chat input area — Responsive padding and height adjustments
- [ ] **2.4** `ChatHeader.tsx` — Standardize breakpoints to use consistent `sm:` → `md:` → `lg:` pattern
- [ ] **2.5** Chat should expand to full width on desktop, not constrained by old `max-w-5xl`

### Files to Modify
1. `apps/web/src/views/chat/ui/ChatInterface.tsx`
2. `apps/web/src/views/chat/ui/ChatHeader.tsx`
3. `apps/web/src/views/chat/ui/ChatInput.tsx`
4. `apps/web/src/views/chat/ui/ChatMessages.tsx`
5. `apps/web/src/views/chat/ui/MessageBubble.tsx`

---

### Phase 3: Jobs View
> `src/views/jobs/` — List and detail views for processing queue.

- [ ] **3.1** `JobsListPage.tsx` — Already uses `fullWidth=true`. Verify filter bar uses consistent responsive pattern: `flex flex-col md:flex-row gap-3 md:gap-4`
- [ ] **3.2** `JobCard.tsx` — **Critical fix**: Standardize breakpoints from `sm:` to `md:` to match rest of app. Fix action buttons visibility — remove `sm:opacity-0 sm:group-hover:opacity-100`, make always visible on mobile, hover-reveal on desktop: `md:opacity-0 md:group-hover:opacity-100`
- [ ] **3.3** `JobCard.tsx` — Thumbnail responsive: `w-full md:w-44 h-28 md:h-24` (use `md:` consistently)
- [ ] **3.4** `JobCard.tsx` — Title truncation: use `line-clamp-2` on all sizes (remove `sm:truncate`)
- [ ] **3.5** `JobsList.tsx` — Add `xl:` grid option if list view has a grid mode
- [ ] **3.6** `JobEditor.tsx` — Review form responsive patterns, standardize padding
- [ ] **3.7** `jobs/[id].astro` — Verify detail page uses full width properly

### Files to Modify
1. `apps/web/src/views/jobs/ui/JobsListPage.tsx`
2. `apps/web/src/views/jobs/ui/JobCard.tsx`
3. `apps/web/src/views/jobs/ui/JobsList.tsx`
4. `apps/web/src/views/jobs/ui/JobEditor.tsx`
5. `apps/web/src/pages/jobs/index.astro`
6. `apps/web/src/pages/jobs/[id].astro`

---

### Phase 4: Categories View
> `src/views/categories/` — Tree/hierarchy management.

- [ ] **4.1** `CategoryManager.tsx` — Ensure full-width usage. Add responsive gap/spacing patterns
- [ ] **4.2** `CategorySelector.tsx` — Keep `min-h-[44px]` touch target (WCAG compliant). Add responsive padding `px-3 md:px-4 lg:px-5`
- [ ] **4.3** `CategoryTree.tsx` — On wide screens, tree could benefit from multi-column or wider node display. Add `lg:` spacing variants
- [ ] **4.4** Dropdown/search — Add responsive font sizes and padding

### Files to Modify
1. `apps/web/src/views/categories/ui/CategoryManager.tsx`
2. `apps/web/src/views/categories/ui/CategorySelector.tsx`
3. `apps/web/src/views/categories/ui/CategoryTree.tsx`

---

### Phase 5: Indexing View
> `src/views/indexing/` — Vector indexing dashboard.

- [ ] **5.1** `IndexingDashboard.tsx` — Stats grid: update to `grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4` for progressive width usage
- [ ] **5.2** Loading state — Responsive padding `p-4 md:p-6 lg:p-8`
- [ ] **5.3** Action cards — Responsive sizing with full-width expansion on desktop
- [ ] **5.4** `IndexingModal.tsx` — Ensure modal responsive: `max-w-md md:max-w-lg lg:max-w-xl`

### Files to Modify
1. `apps/web/src/views/indexing/ui/IndexingDashboard.tsx`
2. `apps/web/src/views/indexing/ui/IndexingModal.tsx`

---

### Phase 6: Settings View
> `src/views/settings/` — Configuration and Notion integration.

- [ ] **6.1** `SettingsEditor.tsx` — Add responsive spacing: `space-y-6 md:space-y-8`. Cards: responsive padding `p-4 md:p-6`
- [ ] **6.2** `NotionIntegration.tsx` — Responsive layout for integration cards. On wide screens, use 2-column layout (`grid-cols-1 lg:grid-cols-2`)
- [ ] **6.3** Form inputs — On wide screens, form fields could go side-by-side: `grid-cols-1 md:grid-cols-2` where applicable
- [ ] **6.4** Settings should use full available width with proper internal padding, not feel stretched thin

### Files to Modify  
1. `apps/web/src/views/settings/ui/SettingsEditor.tsx`
2. `apps/web/src/views/settings/ui/NotionIntegration.tsx`

---

### Phase 7: Profile View
> `src/views/profile/` — User profile management.

- [ ] **7.1** `ProfilePage.tsx` — Profile header: responsive avatar sizing `w-12 h-12 md:w-16 md:h-16`
- [ ] **7.2** Form grid — Verify `grid-cols-1 md:grid-cols-2` is used. On `lg:`, consider `grid-cols-3` for wide screens
- [ ] **7.3** Account actions (delete, etc.) — Responsive spacing and button sizing
- [ ] **7.4** On wide screens, profile info could use a 2-column master layout (info left, actions right)

### Files to Modify
1. `apps/web/src/views/profile/ui/ProfilePage.tsx`

---

### Phase 8: Auth View
> `src/views/auth/` — Login/Register forms.

- [ ] **8.1** `AuthLayout.astro` — Keep narrow centered layout (`max-w-md`). Auth forms should NOT be full-width
- [ ] **8.2** `AuthForm.tsx` — Verify touch targets on mobile (buttons ≥44px), responsive input spacing
- [ ] **8.3** `AuthGuard.tsx` — No layout changes needed (utility component)

### Files to Modify
1. `apps/web/src/views/auth/ui/AuthForm.tsx` (minor touch-up)

---

### Phase 9: Debug View
> `src/views/debug/` — Developer testing tools.

- [ ] **9.1** `DebugDashboard.tsx` — Use full width. Endpoint panels: responsive grid `grid-cols-1 md:grid-cols-2 xl:grid-cols-3`
- [ ] **9.2** Response panels — Responsive max-height and scrolling

### Files to Modify
1. `apps/web/src/views/debug/ui/DebugDashboard.tsx`
2. `apps/web/src/pages/debug.astro`

---

### Phase 10: Navigation & Shared Components
> Final pass on navigation and cross-cutting components.

- [ ] **10.1** `Navigation.tsx` — Desktop nav: remove container width constraints, ensure nav stretches properly with new header
- [ ] **10.2** `Navigation.tsx` — Mobile bottom bar: verify safe-area-inset handling, touch targets
- [ ] **10.3** `Navigation.tsx` — Tablet nav (md-lg range): ensure proper sizing with new full-width header
- [ ] **10.4** `UserMenu.tsx` — Responsive dropdown positioning with full-width header
- [ ] **10.5** `StatusIndicator.tsx` — Responsive sizing in new proportional sidebar
- [ ] **10.6** UI component library (`src/components/ui/`) — Quick audit: `Button`, `Card`, `Input`, `Select` — verify they don't have internal max-width constraints

### Files to Modify
1. `apps/web/src/components/Navigation.tsx`
2. `apps/web/src/components/UserMenu.tsx`
3. `apps/web/src/components/StatusIndicator.tsx`

---

### Phase 11: Quality Assurance & Polish
> Cross-view consistency validation.

- [ ] **11.1** Visual audit at all breakpoints: 320px, 375px, 414px, 768px, 1024px, 1280px, 1440px, 1920px
- [ ] **11.2** Verify no horizontal scroll at any viewport
- [ ] **11.3** Verify all touch targets ≥ 44px on mobile
- [ ] **11.4** Verify view transitions still work correctly
- [ ] **11.5** Test sidebar show/hide on dashboard vs other pages
- [ ] **11.6** Test bottom navigation on mobile still functions correctly
- [ ] **11.7** Performance check: no layout shifts (CLS) from responsive changes

---

## Technical Reference

### Pattern: Full-Width Responsive Container
```astro
<!-- BEFORE (constrained) -->
<div class="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">

<!-- AFTER (full-width with breathing room) -->
<div class="w-full px-4 sm:px-6 lg:px-8 xl:px-12 2xl:px-16">
```

### Pattern: Proportional Sidebar
```astro
<!-- BEFORE (fixed 3:1 column ratio) -->
<div class="grid grid-cols-1 lg:grid-cols-4 gap-8">
  <div class="lg:col-span-3">Main</div>
  <aside class="lg:col-span-1">Sidebar</aside>
</div>

<!-- AFTER (proportional with fixed sidebar width) -->
<div class="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6 lg:gap-8">
  <div>Main (fills remaining space)</div>
  <aside class="hidden lg:block sticky top-24 self-start">Sidebar</aside>
</div>
```

### Pattern: Progressive Grid
```tsx
// BEFORE
className="grid grid-cols-2 md:grid-cols-4 gap-4"

// AFTER
className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 md:gap-4 lg:gap-6"
```

### Pattern: Responsive Spacing
```tsx
// BEFORE
className="p-6 space-y-8"

// AFTER  
className="p-4 md:p-6 lg:p-8 space-y-4 md:space-y-6 lg:space-y-8"
```

### Pattern: Responsive Heights
```tsx
// BEFORE
className="min-h-[600px]"

// AFTER
className="min-h-[300px] md:min-h-[400px] lg:min-h-[600px]"
```

### Pattern: Always-Visible Actions (Mobile) + Hover-Reveal (Desktop)
```tsx
// BEFORE (broken on mobile)
className="sm:opacity-0 sm:group-hover:opacity-100"

// AFTER
className="opacity-100 lg:opacity-0 lg:group-hover:opacity-100"
```

---

## Status
✅ Completed

### Execution Summary

| Phase | View | Files Modified | Key Changes |
|-------|------|---------------|-------------|
| 0 | Layout Foundation | 5 | Removed `max-w-5xl`/`max-w-7xl`, full-width + responsive padding, proportional sidebar `1fr_320px` |
| 1 | Dashboard | 3 | Removed internal max-width, progressive grid, responsive heights/padding |
| 2 | Chat | 5 | Flexible height calc, progressive bubble max-width, responsive padding throughout |
| 3 | Jobs | 4 | `sm:` → `md:` breakpoint migration, mobile action visibility fix, responsive padding |
| 4 | Categories | 3 | Removed `max-w-4xl`, responsive spacing/padding, lg: breathing room |
| 5 | Indexing | 2 | Progressive stats grid, responsive modal, loading state padding |
| 6 | Settings | 2 | Responsive spacing, 2-col layout on wide screens, card padding |
| 7 | Profile | 1 | Responsive avatar, `lg:grid-cols-3` form, danger zone mobile layout |
| 8 | Auth | 0 | Verified: already WCAG compliant (48px touch targets), narrow layout correct |
| 9 | Debug | 1 | Removed max-width constraints, responsive padding, progressive grid |
| 10 | Navigation & Shared | 0 | Audited: all 6 components already compatible with full-width layout |
| 11 | QA | — | Build passes with zero errors |

**Total files modified: ~26**
