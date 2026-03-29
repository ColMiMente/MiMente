/**
 * useCategories Hook
 * Hook para obtener y gestionar categorías con caching inteligente
 * 
 * REGLA: Los hooks pueden llamar a services y actualizar stores
 */

import { useEffect, useRef } from 'react';
import { useStore } from '@nanostores/react';
import {
  $categories,
  $categoriesLoading,
  $categoriesError,
  $isCacheValid,
  $categoriesTree,
  $rootCategories,
  setCategories,
  setCategoriesLoading,
  setCategoriesError,
  addCategory,
  updateCategory,
  removeCategory,
  invalidateCategoriesCache,
  type Category,
} from '../stores/categories.store';
import { categoriesService } from '../services/categories.service';

interface UseCategoriesOptions {
  /** Si debe hacer fetch automático al montar */
  autoFetch?: boolean;
  /** Si debe forzar recarga ignorando cache */
  forceRefresh?: boolean;
}

export function useCategories(options: UseCategoriesOptions = {}) {
  const { autoFetch = true, forceRefresh = false } = options;

  const categories = useStore($categories);
  const isLoading = useStore($categoriesLoading);
  const error = useStore($categoriesError);
  const isCacheValid = useStore($isCacheValid);
  const tree = useStore($categoriesTree);
  const rootCategories = useStore($rootCategories);

  // Flag para evitar múltiples fetchs simultáneos
  const isFetchingRef = useRef(false);

  const fetchCategories = async (force: boolean = false) => {
    // Si ya estamos haciendo fetch, salir
    if (isFetchingRef.current) {
      return;
    }

    // Si el cache es válido y no estamos forzando, no hacer fetch
    if (isCacheValid && !force && !forceRefresh) {
      return;
    }

    isFetchingRef.current = true;
    setCategoriesLoading(true);
    setCategoriesError(null);

    try {
      const data = await categoriesService.getAll();
      setCategories(data);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Error al cargar categorías';
      setCategoriesError(errorMessage);
    } finally {
      setCategoriesLoading(false);
      isFetchingRef.current = false;
    }
  };

  const createCategory = async (name: string, parentId?: string) => {
    try {
      const newCategory = await categoriesService.create(name, parentId);
      addCategory(newCategory);
      return newCategory;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Error al crear categoría';
      throw new Error(errorMessage);
    }
  };

  const editCategory = async (id: string, updates: { name?: string; parent_id?: string | null }) => {
    try {
      const updated = await categoriesService.update(id, updates);
      updateCategory(id, updated);
      return updated;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Error al actualizar categoría';
      throw new Error(errorMessage);
    }
  };

  const deleteCategory = async (id: string) => {
    try {
      await categoriesService.delete(id);
      removeCategory(id);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Error al eliminar categoría';
      throw new Error(errorMessage);
    }
  };

  // Auto-fetch al montar si está habilitado
  useEffect(() => {
    if (autoFetch) {
      fetchCategories();
    }
  }, [autoFetch]); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    // State
    categories,
    tree,
    rootCategories,
    isLoading,
    error,
    isCacheValid,

    // Actions
    fetch: fetchCategories,
    refresh: () => fetchCategories(true),
    invalidate: invalidateCategoriesCache,
    create: createCategory,
    update: editCategory,
    delete: deleteCategory,
  };
}
