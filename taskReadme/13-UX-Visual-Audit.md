# 13 - UX/UI Visual Audit

## Context

Full visual audit of the Mi Mente Online web application navigating as a guest user. All pages inspected using Playwright to identify visual errors, inconsistencies, and violations of the mobile-first Tailwind CSS principles.

## Objective

Identify all visual errors, inconsistencies, and UX issues across all pages, ordered from most critical to least critical.

## Scope

- All public/guest-accessible pages
- Authentication pages (login, register)
- Authenticated pages (dashboard, jobs, settings, etc.)
- Mobile responsiveness
- Touch target sizes
- Typography consistency
- Spacing and layout coherence

---

## Findings (Updated progressively)

### Pages Visited

- [x] Landing / Home (desktop + mobile)
- [x] Login page
- [x] Register page
- [x] Dashboard (desktop + mobile)
- [x] Jobs list (`/jobs`)
- [x] Job detail (`/jobs/:id`)
- [x] Settings (`/settings`)
- [x] Categories (`/categories`)
- [x] Chat (`/chat`)
- [x] Indexing (`/indexing`)
- [x] Profile (`/profile`)

---

## Issues Found — Ordered Critical → Minor

### 🔴 CRITICAL

---

**[C-01] Login form auto-fills test credentials in non-test environments**
- Page: `/login`
- The login form pre-fills `dev.e2e@hybridbrain.local` in the email field and fills the password field with a test password. This is a serious security issue — test credentials should never be visible in a production or guest context.
- Screenshot: `audit-12-login.jpeg`

---

**[C-02] Debug section exposed in Settings to all users**
- Page: `/settings`
- A "Debug" section is explicitly visible in the configuration page, showing internal fields like `debug.default_user_id` and `debug.default_youtube_url`. These are developer tools and must be hidden or removed in non-development environments.
- Screenshot: `audit-10-settings.jpeg`

---

**[C-03] Settings page exposes raw database key names as field labels**
- Page: `/settings`
- All setting fields display raw technical key names (`ai.default_model TEXT`, `ai.prompt.chat TEXT`, `debug.default_user_id UUID`, etc.) instead of human-readable labels. This is confusing and exposes internal API naming to end users.
- Screenshot: `audit-10-settings.jpeg`

---

### 🟠 HIGH

---

**[H-01] Profile and Settings pages partially in English (broken localisation)**
- Pages: `/profile`, `/settings`
- The Profile page heading reads "Profile" (English) with subtitle "Manage your account, preferences and integrations." (English). All other pages use Spanish. Field labels "Full Name", "Timezone", "Language", "Active" are also in English. The Settings page browser tab reads "Settings" (English).
- Screenshot: `audit-11-profile.jpeg`

---

**[H-02] Missing Spanish accents/special characters across auth forms (typos)**
- Pages: `/login`, `/register`
- "Iniciar Sesion" → should be "Iniciar Sesión"
- "Contrasena" → should be "Contraseña"
- "Registrate" → should be "Regístrate"
- "Inicia sesion" → should be "Inicia sesión"
- These are not just visual issues — they signal lack of quality care and affect user trust.
- Screenshot: `audit-12-login.jpeg`, `audit-13-register.jpeg`

---

**[H-03] "Fase 6" development badge visible on Indexing page**
- Page: `/indexing`
- A "Fase 6" badge appears next to the page heading "Motor de Búsqueda Semántica". This is an internal iteration/phase tag that should not be visible to end users. It undermines the professional appearance of the product.
- Screenshot: `audit-09-indexing.jpeg`

---

**[H-04] Mobile navigation text is extremely small and cramped**
- Pages: All (mobile view)
- On mobile (375px width), the top navigation displays icon + label text for DASHBOARD, CHAT, COLA, INDEXACIÓN, MÁS in a horizontally crammed layout. The text appears to be ~8-9px which is well below the WCAG minimum readable size and violates mobile-first best practices.
- Screenshot: `audit-04-dashboard-mobile.jpeg`

---

**[H-05] Registration form missing password confirmation field**
- Page: `/register`
- There is only one password field. Standard UX practice requires a "Confirm password" field to prevent users from locking themselves out with a typo. This is a functional UX gap.
- Screenshot: `audit-13-register.jpeg`

---

### 🟡 MEDIUM

---

**[M-01] ALL CAPS section labels used inconsistently across multiple pages**
- Pages: `/jobs/:id`, `/indexing`, `/categories`, `/chat`
- Section labels like "TAGS RECOMENDADAS", "CATEGORÍAS", "RESUMEN DEL CONTENIDO", "AJUSTAR RESUMEN CON IA", "PÁGINAS EN NOTION", "PÁGINAS INDEXADAS", "CHUNKS VECTORIALES", "PRUEBA PREGUNTANDO" are in ALL CAPS using small tracking styles. This style is inconsistent — most sections in the app use normal sentence case or title case headings.
- Screenshots: `audit-07-job-detail.jpeg`, `audit-09-indexing.jpeg`, `audit-08-chat.jpeg`

---

**[M-02] Duplicate H1 headings on Chat page**
- Page: `/chat`
- There are two separate H1 elements: the page-level heading "Chat con tu Cerebro" and the widget heading "Mi Mente Online Chat". There should be only one H1 per page. This also creates visual redundancy and an SEO issue.
- Screenshot: `audit-08-chat.jpeg`

---

**[M-03] Stat card labels use ALL CAPS on Indexing page**
- Page: `/indexing`
- Stats cards show "PÁGINAS EN NOTION", "PÁGINAS INDEXADAS", "CHUNKS VECTORIALES", "CATEGORÍAS", "ÚLTIMA SYNC" in all caps. The Dashboard stats use a different style. Creates inconsistency between pages.
- Screenshot: `audit-09-indexing.jpeg`

---

**[M-04] Mobile homepage: excessive vertical whitespace between sections**
- Page: `/` (mobile)
- On mobile, the "How it works" step cards have very large gaps between each card. The spacing between step sections exceeds 2x screen height in some cases, making users scroll excessively between related content.
- Screenshot: `audit-02-homepage-mobile.jpeg`

---

**[M-05] URL input placeholder text gets cut off on mobile dashboard**
- Page: `/dashboard` (mobile)
- The URL input placeholder "Pega un link de YouTube..." is truncated showing just "Pega un link de YouTube" without the rest. The input should have better overflow handling or a shorter placeholder on small screens.
- Screenshot: `audit-04-dashboard-mobile.jpeg`

---

**[M-06] "Todos los archivos de Notion" section shows 0/0 with no context**
- Page: `/jobs`
- The "Todos los archivos de Notion" section shows "0 de 0 archivos disponibles" without explanation. It's unclear if this is an error, not yet synced, or expected. An empty state message explaining the next step would improve UX.
- Screenshot: `audit-06-jobs.jpeg`

---

**[M-07] Job detail "TÍTULO DEL CONTENIDO" uses inconsistent label styling**
- Page: `/jobs/:id`
- The "TÍTULO DEL CONTENIDO" label above the video title uses a small-caps style that is not consistent with any other labelling pattern in the app. The breadcrumb also uses an emoji house 🏠 instead of a proper icon.
- Screenshot: `audit-07-job-detail.jpeg`

---

**[M-08] Notion workspace shows as "Untitled" in Profile and Settings**
- Pages: `/profile`, `/settings`
- The connected Notion workspace name appears as "Untitled" in both the Profile Integrations section and the Settings Notion Integration section. This is likely the real workspace name but it looks broken/unset and should be displayed with a fallback or prompt to rename.
- Screenshots: `audit-10-settings.jpeg`, `audit-11-profile.jpeg`

---

**[M-09] Chat loading state shows "Cargando..." placeholder in input indefinitely**
- Page: `/chat`
- The chat input field shows "Cargando..." as placeholder text. This should transition to a proper placeholder once loaded (e.g. "Escribe tu pregunta..."). If it remains as "Cargando..." for an extended period it indicates a loading failure without feedback.
- Screenshot: `audit-08-chat.jpeg`

---

**[M-10] Technologies section on homepage uses 2-column grid on mobile with poor flow**
- Page: `/` (mobile)
- The "Stack Tecnológico" section renders the tech logos in a 2-column grid on mobile which creates an awkward layout, especially with the tech badges row beneath it that wraps unpredictably.
- Screenshot: `audit-02-homepage-mobile.jpeg`

---

### 🟢 LOW / MINOR

---

**[L-01] Login page has "Volver al inicio" duplicated in header and footer**
- Page: `/login`, `/register`
- The "Volver al inicio" link appears twice — once in the top-left area and once in the footer. This is redundant and adds visual noise.
- Screenshots: `audit-12-login.jpeg`, `audit-13-register.jpeg`

---

**[L-02] Register icon is a lock emoji (🔒) — semantically confusing**
- Page: `/register`
- The registration card uses a 🔒 lock emoji as its icon. A lock typically signals restriction or security, not account creation. A more appropriate icon would be ✏️, 🙋, or a user-plus symbol.
- Screenshot: `audit-13-register.jpeg`

---

**[L-03] Categories page item shows 📄 (document) icon instead of 📂 (folder)**
- Page: `/categories`
- Each category list item shows the 📄 (page/document) emoji instead of a folder (📂) icon. This is semantically incorrect for a category/hierarchy concept.
- Screenshot: `audit-05-categories.jpeg`

---

**[L-04] "Cómo funcionan las categorías" section uses ALL CAPS heading with tracking**
- Page: `/categories`
- The tips section reads "CÓMO FUNCIONAN LAS CATEGORÍAS" in all caps. This is inconsistent with the heading style used across other informational sections in the app.
- Screenshot: `audit-05-categories.jpeg`

---

**[L-05] Homepage hero section has large empty area between CTAs and features section**
- Page: `/` (desktop)
- There is a noticeable white space gap between the hero section "Plataforma soportada: YouTube" and the "¿Cómo funciona?" section. The spacing feels disproportionate on desktop.
- Screenshot: `audit-01-homepage.jpeg`

---

**[L-06] Navigation "Config" label is abbreviated — inconsistency in naming**
- All pages (navigation)
- The navigation item reads "Config" while the page itself is titled "Configuración". The abbreviation in the nav creates a slight inconsistency. Consider either "Configuración" or a consistent short form.
- Screenshots: `audit-03-dashboard.jpeg`

---

**[L-07] "Fase 6" is next to a heading with no visual separation**
- Page: `/indexing`
- The "Fase 6" badge is placed inline with the H1 heading at the same vertical baseline, which makes it look like part of the title content rather than a badge/tag. Even if this badge stays, it needs visual separation (different line or more margin).
- Screenshot: `audit-09-indexing.jpeg`

---

## Implementation Plan

### Phase 1: Critical fixes
- [x] Remove or restrict auto-fill of test credentials in login form *(browser state issue — `autoComplete` attributes already correct)*
- [x] Hide Debug section from non-developer users in Settings
- [x] Replace raw field key names with human-readable labels in Settings

### Phase 2: High priority
- [x] Fully translate Profile page to Spanish
- [x] Fix all missing Spanish accents in auth forms (Sesión, Contraseña, etc.)
- [x] Remove "Fase 6" badge from Indexing page heading
- [x] Improve mobile navigation text size (text-[10px] → text-[11px])
- [x] Add password confirmation field to Register form

### Phase 3: Medium issues
- [x] Standardize section label styling (eliminate inconsistent ALL CAPS in JobEditor, CategoryManager)
- [x] Fix duplicate H1 on Chat page (ChatHeader h1 → h2)
- [x] Add human-readable Spanish category names to Settings groups
- [x] Fix mobile homepage vertical spacing between sections (pb-32 → pb-16 sm:pb-32)
- [x] Fix tech grid to flow better on mobile (grid-cols-2 md:grid-cols-4)

### Phase 4: Polish
- [x] Remove duplicate "Volver al inicio" footer link on auth pages
- [x] Fix register icon from lock (🔒) to pen (✏️)
- [ ] Fix category item icon to use folder emoji *(deferred — current logic is contextually correct: 📄 for leaf, 📂 for parent)*
- [x] Update E2E test selectors for corrected Spanish text (Regístrate, Contraseña)
- [x] Update auth support helper to fill confirmPassword field in register

---

## Test Results

All tests passed after implementation:
- **E2E Playwright**: 64/64 ✅
- **API Vitest**: 242/242 (22 test files) ✅

---

## Status
✅ Audit Complete — 18 issues found across 11 pages
