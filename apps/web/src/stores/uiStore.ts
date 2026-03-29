/**
 * UI Store - Nanostores
 * Estado global de UI (modales, sidebars, etc.)
 * 
 * REGLA: Los stores solo contienen estado, NO pueden llamar a services ni hacer fetch
 */

import { atom, computed } from 'nanostores';
import { persistentAtom } from '@nanostores/persistent';

// ============ TYPES ============

export type ModalType =
  | 'none'
  | 'job-detail'
  | 'category-create'
  | 'category-edit'
  | 'confirm-delete'
  | 'settings';

export interface ModalState {
  type: ModalType;
  data?: Record<string, unknown>;
}

export interface UISettings {
  sidebarCollapsed: boolean;
  theme: 'light' | 'dark' | 'system';
}

// ============ ATOMS ============

/** Estado del modal actual */
export const $modal = atom<ModalState>({ type: 'none' });

/** Estado del sidebar */
export const $sidebarOpen = atom<boolean>(true);

/** Settings persistentes de UI */
export const $uiSettings = persistentAtom<UISettings>('brain-ui-settings', {
  sidebarCollapsed: false,
  theme: 'dark',
}, {
  encode: JSON.stringify,
  decode: JSON.parse,
});

/** Estado de carga global */
export const $globalLoading = atom<boolean>(false);

// ============ COMPUTED ============

/** Si hay algún modal abierto */
export const $isModalOpen = computed($modal, (modal) => modal.type !== 'none');

/** Si el sidebar está colapsado (desde settings) */
export const $isSidebarCollapsed = computed(
  $uiSettings,
  (settings) => settings.sidebarCollapsed
);

// ============ ACTIONS ============

/**
 * Abre un modal
 */
export function openModal(type: ModalType, data?: Record<string, unknown>) {
  $modal.set({ type, data });
}

/**
 * Cierra el modal actual
 */
export function closeModal() {
  $modal.set({ type: 'none' });
}

/**
 * Toggle del sidebar
 */
export function toggleSidebar() {
  $sidebarOpen.set(!$sidebarOpen.get());
}

/**
 * Actualiza settings de UI
 */
export function updateUISettings(updates: Partial<UISettings>) {
  $uiSettings.set({
    ...$uiSettings.get(),
    ...updates,
  });
}

/**
 * Toggle del sidebar colapsado (persistente)
 */
export function toggleSidebarCollapsed() {
  const current = $uiSettings.get();
  $uiSettings.set({
    ...current,
    sidebarCollapsed: !current.sidebarCollapsed,
  });
}

/**
 * Establece el loading global
 */
export function setGlobalLoading(loading: boolean) {
  $globalLoading.set(loading);
}
