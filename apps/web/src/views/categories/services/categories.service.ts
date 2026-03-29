/**
 * Categories Service
 * ÚNICO punto de acceso a Supabase para categorías
 * 
 * REGLA: Los services son el ÚNICO lugar donde se accede a Supabase
 */

import { supabase } from '@/lib/supabase';

export interface Category {
  id: string;
  name: string;
  parent_id: string | null;
  user_id: string;
  created_at: string;
}

export interface CategoryTreeNode extends Category {
  children: CategoryTreeNode[];
}

export const categoriesService = {
  /**
   * Obtener todas las categorías del usuario
   */
  async getAll(): Promise<Category[]> {
    const { data: { user }, error: userError } = await supabase.auth.getUser();

    if (userError || !user) {
      return [];
    }

    const { data, error } = await supabase
      .from('categories')
      .select('*')
      .eq('user_id', user.id)
      .order('name');

    if (error) {
      console.error('[categoriesService.getAll]', error);
      throw new Error(`Failed to fetch categories: ${error.message}`);
    }

    return data || [];
  },

  /**
   * Obtener una categoría por ID
   */
  async getById(id: string): Promise<Category | null> {
    const { data, error } = await supabase
      .from('categories')
      .select('*')
      .eq('id', id)
      .single();

    if (error) {
      if (error.code === 'PGRST116') return null; // Not found
      console.error('[categoriesService.getById]', error);
      throw new Error(`Failed to fetch category: ${error.message}`);
    }

    return data;
  },

  /**
   * Crear una nueva categoría
   */
  async create(name: string, parentId?: string): Promise<Category> {
    // Obtener usuario actual
    const { data: { user }, error: userError } = await supabase.auth.getUser();

    if (userError || !user) {
      throw new Error('Usuario no autenticado');
    }

    const { data, error } = await supabase
      .from('categories')
      .insert({
        name,
        parent_id: parentId || null,
        user_id: user.id,
      })
      .select()
      .single();

    if (error) {
      console.error('[categoriesService.create]', error);
      throw new Error(`Failed to create category: ${error.message}`);
    }

    return data;
  },

  /**
   * Actualizar una categoría
   */
  async update(
    id: string,
    updates: { name?: string; parent_id?: string | null }
  ): Promise<Category> {
    const { data, error } = await supabase
      .from('categories')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('[categoriesService.update]', error);
      throw new Error(`Failed to update category: ${error.message}`);
    }

    return data;
  },

  /**
   * Eliminar una categoría
   */
  async delete(id: string): Promise<void> {
    const { error } = await supabase
      .from('categories')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('[categoriesService.delete]', error);
      throw new Error(`Failed to delete category: ${error.message}`);
    }
  },

  /**
   * Obtener árbol de categorías
   */
  async getTree(): Promise<CategoryTreeNode[]> {
    const categories = await this.getAll();

    const roots = categories.filter((c) => !c.parent_id);

    const buildTree = (parent: Category): CategoryTreeNode => ({
      ...parent,
      children: categories
        .filter((c) => c.parent_id === parent.id)
        .map(buildTree),
    });

    return roots.map(buildTree);
  },
};
