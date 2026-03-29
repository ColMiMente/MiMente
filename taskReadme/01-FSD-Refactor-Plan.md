# 🏗️ Refactorización de Arquitectura Frontend a FSD (Feature-Sliced Design)

## 📌 Contexto y Objetivo
El frontend del proyecto (Astro + SolidJS/React) está creciendo en complejidad bajo una estructura plana y monolítica. Para mantener la integridad arquitectónica, mejorar la escalabilidad y simplificar la mantenibilidad (según lo definido en el `.agents/skills/fsd-architecture/SKILL.md`), aplicaremos los principios de **FSD (Feature-Sliced Design) adaptado a Vistas**.

## 🌟 Ventajas del Refactor
1. **Eliminación de *Spaghetti Code***: Todas las dependencias son declarativas a través de APIs Públicas (`index.ts`). Se evitan las dependencias circulares.
2. **Cohesión de Funcionalidad (Colocation)**: Un cambio en una *feature* (p. ej. el Chat o el Dashboard) solo requiere modificar ficheros dentro de un mismo directorio local (`src/views/chat/`), no saltar entre múltiples directorios globales (`stores/`, `services/`, `components/`).
3. **Reactividad Escalable**: En frameworks reactivos como SolidJS, delegar el estado al nivel más local posible (`views/<name>/stores/`) en lugar de usar stores globales masivos es una "best practice" crucial para el rendimiento y ciclo de vida de componentes.
4. **Resiliencia de Astro**: La capa de Astro (`src/pages/*.astro`) queda aislada de la lógica de cliente, actuando solo como *Shells* (carcasas) de enrutamiento y carga hidratada, aislando al proyecto de cambios futuros en la API de Astro.
5. **Portabilidad y Micro-Vistas**: Favorece que cada módulo sea prácticamente un micro-frontend auto-suficiente.

---

## 🛠️ Fases del Refactor y Lista de Tareas (Checklist)

Para facilitar una migración controlada sin romper la funcionalidad existente, el refactor debe abordarse fase por fase (*strangler fig pattern* para las carpetas antiguas).

### 🚀 Fase 1: Setup y Configuración Base
- [ ] **1.1. Crear estructura base de Vistas:** Crear `apps/web/src/views` e inicializar subdirectorios si se desea planificar ya.
- [ ] **1.2. Crear estructura Shared:** Preparar `apps/web/src/shared/ui`, `apps/web/src/shared/stores` y `apps/web/src/shared/api` para utilidades puramente globales a todo el dominio y agnósticas a las vistas.
- [ ] **1.3. Actualizar \`tsconfig.json\`:** Añadir los directorios `@views/*` y `@shared/*` al mapeo de paths (`compilerOptions.paths`) para permitir importaciones limpias.

### 🔐 Fase 2: Refactorización de Autenticación (Auth View)
- [ ] **2.1. Estructura Auth:** Crear `src/views/auth/{ui,stores,services}`.
- [ ] **2.2. Migrar Estado y APIs:** Mover `authService.ts` a `views/auth/services/auth.service.ts` y `authStore.ts` a `views/auth/stores/auth.store.ts`.
- [ ] **2.3. Migrar UI:** Mover los componentes como `AuthForm.tsx`, `AuthGuard.tsx` (posiblemente a `shared/auth` si es puramente transversal, o como vista).
- [ ] **2.4. Public API:** Crear `src/views/auth/index.ts` y exportar `AuthForm` y servicios externos. Actualizar importaciones donde se utilicen.
- [ ] **2.5. Shell de Astro:** Refactorizar `pages/register.astro` y `pages/login.astro` para que sean shells mínimos con un solo import declarativo desde `@views/auth`.

### 🏷️ Fase 3: Refactorización de Categorías 
- [ ] **3.1. Estructura Category:** Crear `src/views/categories/{ui,stores,services}`.
- [ ] **3.2. Migrar Archivos:** Mover `categoriesStore.ts`, `categoriesService.ts`, `CategoryManager.tsx`, `CategorySelector.tsx`, y `CategoryTree.tsx` a su estructura modular.
- [ ] **3.3. Public API:** Crear `src/views/categories/index.ts` para exportar solo lo que los consumidores necesitan renderizar o utilizar de estado cruzado.
- [ ] **3.4. Shell de Astro:** Limpiar `pages/categories.astro` de lógica pesada de SolidJS en línea.

### ⚙️ Fase 4: Refactorización de Jobs y Procesamiento
- [ ] **4.1. Estructura Jobs:** Crear `src/views/jobs/{ui,stores,services}`.
- [ ] **4.2. Migrar Lógica:** Lógicamente agrupar y transferir `jobsStore.ts`, `jobsService.ts`, `ProcessingProgress.tsx` y otros elementos afines a las carpetas `jobs`.
- [ ] **4.3. Shell de Astro:** Adaptar `pages/jobs/*.astro` para que requieran de esta nueva Public API de Vistas.

### 💬 Fase 5: Refactorización de Chat
- [ ] **5.1. Estructura Chat:** Crear `src/views/chat/ui`.
- [ ] **5.2. Migrar Componentes:** Mover `ChatInterface.tsx` y similares a esta vista. Enlazar stores/servicios de API si se comunican directamente.
- [ ] **5.3. Shell de Astro:** Simplificar `pages/chat.astro` delegando la lógica al entorno local.

### 🔍 Fase 6: Refactorización de Indexing y Configuración
- [ ] **6.1. Indexing View:** Crear `src/views/indexing/ui` y migrar `IndexingDashboard.tsx`, `IndexingModal.tsx`, `UrlInput.tsx`.
- [ ] **6.2. Settings View:** Crear `src/views/settings/ui` y migrar `SettingsEditor.tsx`.
- [ ] **6.3. Content View:** Migrar recursos como `ContentEditor.tsx`, `MarkdownPreview.tsx` que requiera dominio local.
- [ ] **6.4. Shell de Astro:** Actualizar `pages/indexing.astro` y `pages/settings.astro`.

### 📊 Fase 7: Refactorización del Dashboard de Métricas y Debug
- [ ] **7.1. Migrar Home/Dashboard:** Transportar `Dashboard.tsx` y `EnhancedDashboard.tsx` a `src/views/dashboard/ui/`.
- [ ] **7.2. Debug View:** Transportar `DebugDashboard.tsx` a `src/views/debug/ui/`.
- [ ] **7.3. Refactor Shells Finales:** Adaptar `pages/index.astro`, `pages/dashboard.astro`, `pages/debug.astro`.

### 🌱 Fase 8: Consolidación de Shared y Globales
- [ ] **8.1. Shared Components Base:** Los elementos realmente genéricos de Layout que se reutilizan en cualquier dominio (`Header.astro`, `Sidebar.tsx`, `Navigation.tsx`, `StatusIndicator.tsx`) pasarlos a `src/shared/ui/`.
- [ ] **8.2. Global Stores:** Ubicar `uiStore.ts` (si es un store de theme oscuro, navegación minimizada, etc.) a `src/shared/stores/ui.store.ts`. En caso contrario (si es exclusivo del layout Dashboard), mandarlo a la vista del Layout o el Dashboard.

### 🧹 Fase 9: Limpieza, Testing y CI
- [ ] **9.1. Limpieza de Directorios Desfasados:** Suprimir por completo las carpetas globales obsoletas en `apps/web/src/` (como `components`, `services`, y `stores`).
- [ ] **9.2. Eliminación de Imports Profundos:** Ejecutar validación para corroborar que ninguna vista posee importaciones saltándose el fichero barreled de API (`index.ts`).
- [ ] **9.3. Building Tests:** Ejecutar comandos de construcción completos para asegurar la ausencia de dependencias circulares (ej. `bun run build`).
- [ ] **9.4. Testing QA:** Validar manualmente en `/debug` las funcionalidades core (procesamiento, workers, transcripciones, auth) para verificar el funcionamiento ininterrumpido.
