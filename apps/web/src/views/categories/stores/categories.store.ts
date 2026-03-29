/**
 * Categories Store - Nanostores
 * Estado global de categorías con caching inteligente
 * 
 * REGLA: Los stores solo contienen estado, NO pueden llamar a services ni hacer fetch
 */

import { atom, computed } from 'nanostores';

// ============ TYPES ============

export interface Category {
  id: string;
  name: string;
  parent_id: string | null;
  user_id?: string;
  created_at?: string;
}

export interface CategoryTreeNode extends Category {
  children: CategoryTreeNode[];
}

// ============ ATOMS ============

/** Lista de categorías */
export const $categories = atom<Category[]>([]);

/** Estado de carga de categorías */
export const $categoriesLoading = atom<boolean>(false);

/** Error de categorías */
export const $categoriesError = atom<string | null>(null);

/** Timestamp de última carga (para invalidación de cache) */
export const $categoriesLastFetch = atom<number>(0);

/** Si las categorías ya fueron inicializadas */
export const $categoriesInitialized = atom<boolean>(false);

// ============ CACHE CONFIG ============

/** Tiempo de vida del cache en ms (5 minutos) */
const CACHE_TTL_MS = 5 * 60 * 1000;

// ============ COMPUTED ============

/** Categorías raíz (sin parent) */
export const $rootCategories = computed($categories, (categories) =>
  categories.filter((c) => !c.parent_id)
);

/** Árbol de categorías */
export const $categoriesTree = computed($categories, (categories) => {
  const roots = categories.filter((c) => !c.parent_id);

  const buildTree = (parent: Category): CategoryTreeNode => ({
    ...parent,
    children: categories
      .filter((c) => c.parent_id === parent.id)
      .map(buildTree),
  });

  return roots.map(buildTree);
});

/** Si el cache es válido */
export const $isCacheValid = computed(
  [$categoriesLastFetch, $categoriesInitialized],
  (lastFetch, initialized) => {
    if (!initialized) return false;
    return Date.now() - lastFetch < CACHE_TTL_MS;
  }
);

// ============ ACTIONS ============

/**
 * Establece la lista de categorías
 */
export function setCategories(categories: Category[]) {
  $categories.set(categories);
  $categoriesLastFetch.set(Date.now());
  $categoriesInitialized.set(true);
}

/**
 * Establece el estado de carga
 */
export function setCategoriesLoading(loading: boolean) {
  $categoriesLoading.set(loading);
}

/**
 * Establece un error
 */
export function setCategoriesError(error: string | null) {
  $categoriesError.set(error);
}

/**
 * Añade una categoría a la lista
 */
export function addCategory(category: Category) {
  $categories.set([...$categories.get(), category]);
}

/**
 * Actualiza una categoría existente
 */
export function updateCategory(id: string, updates: Partial<Category>) {
  $categories.set(
    $categories.get().map((cat) => (cat.id === id ? { ...cat, ...updates } : cat))
  );
}

/**
 * Elimina una categoría de la lista
 */
export function removeCategory(id: string) {
  $categories.set($categories.get().filter((cat) => cat.id !== id));
}

/**
 * Invalida el cache (fuerza recarga en el próximo fetch)
 */
export function invalidateCategoriesCache() {
  $categoriesLastFetch.set(0);
}

/**
 * Limpia todo el estado de categorías
 */
export function clearCategories() {
  $categories.set([]);
  $categoriesError.set(null);
  $categoriesLoading.set(false);
  $categoriesLastFetch.set(0);
  $categoriesInitialized.set(false);
}
