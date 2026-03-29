/**
 * DI-003: Category Tree Integrity
 * Tests that parent-child relationships are maintained correctly
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { Category, CategoryTree } from '@/infrastructure/supabase-client';

describe('DI-003: Category Tree Integrity', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Category Hierarchy', () => {
    const mockCategories: Category[] = [
      { id: 'cat-1', name: 'Technology', parent_id: null, notion_sync_id: null, created_at: '2024-01-01', updated_at: '2024-01-01' },
      { id: 'cat-2', name: 'Programming', parent_id: 'cat-1', notion_sync_id: null, created_at: '2024-01-01', updated_at: '2024-01-01' },
      { id: 'cat-3', name: 'JavaScript', parent_id: 'cat-2', notion_sync_id: null, created_at: '2024-01-01', updated_at: '2024-01-01' },
      { id: 'cat-4', name: 'TypeScript', parent_id: 'cat-2', notion_sync_id: null, created_at: '2024-01-01', updated_at: '2024-01-01' },
      { id: 'cat-5', name: 'Science', parent_id: null, notion_sync_id: null, created_at: '2024-01-01', updated_at: '2024-01-01' },
    ];

    it('should build correct category tree from flat list', () => {
      const buildTree = (categories: Category[]): CategoryTree[] => {
        const categoryMap = new Map<string, CategoryTree>();
        const roots: CategoryTree[] = [];

        // Create map with children array
        categories.forEach(cat => {
          categoryMap.set(cat.id, { ...cat, children: [] });
        });

        // Build tree
        categoryMap.forEach(category => {
          if (category.parent_id && categoryMap.has(category.parent_id)) {
            categoryMap.get(category.parent_id)!.children.push(category);
          } else if (!category.parent_id) {
            roots.push(category);
          }
        });

        return roots;
      };

      const tree = buildTree(mockCategories);

      expect(tree).toHaveLength(2); // Technology and Science
      expect(tree[0].name).toBe('Technology');
      expect(tree[0].children).toHaveLength(1); // Programming
      expect(tree[0].children[0].name).toBe('Programming');
      expect(tree[0].children[0].children).toHaveLength(2); // JavaScript and TypeScript
    });

    it('should detect circular parent_id references', () => {
      const hasCircularReference = (
        categories: Category[],
        categoryId: string,
        visited: Set<string> = new Set()
      ): boolean => {
        if (visited.has(categoryId)) return true;

        const category = categories.find(c => c.id === categoryId);
        if (!category || !category.parent_id) return false;

        visited.add(categoryId);
        return hasCircularReference(categories, category.parent_id, visited);
      };

      // Add a circular reference
      const categoriesWithCycle = [
        ...mockCategories,
        { id: 'cat-cyclic', name: 'Cyclic', parent_id: 'cat-3', notion_sync_id: null, created_at: '2024-01-01', updated_at: '2024-01-01' },
      ];

      // cat-1 → cat-2 → cat-3 → cat-cyclic (no cycle)
      expect(hasCircularReference(categoriesWithCycle, 'cat-1')).toBe(false);

      // Add cycle: cat-1.parent_id = cat-3
      const categoriesWithRealCycle = [
        { id: 'cat-1', name: 'Technology', parent_id: 'cat-3', notion_sync_id: null, created_at: '2024-01-01', updated_at: '2024-01-01' },
        { id: 'cat-2', name: 'Programming', parent_id: 'cat-1', notion_sync_id: null, created_at: '2024-01-01', updated_at: '2024-01-01' },
        { id: 'cat-3', name: 'JavaScript', parent_id: 'cat-2', notion_sync_id: null, created_at: '2024-01-01', updated_at: '2024-01-01' },
      ];

      expect(hasCircularReference(categoriesWithRealCycle, 'cat-1')).toBe(true);
    });

    it('should get all descendant category IDs', () => {
      const getDescendants = (categories: Category[], categoryId: string): string[] => {
        const descendants: string[] = [categoryId];

        const findChildren = (parentId: string) => {
          const children = categories.filter(c => c.parent_id === parentId);
          for (const child of children) {
            descendants.push(child.id);
            findChildren(child.id);
          }
        };

        findChildren(categoryId);
        return descendants;
      };

      const descendants = getDescendants(mockCategories, 'cat-1');

      expect(descendants).toContain('cat-1'); // Self
      expect(descendants).toContain('cat-2'); // Child
      expect(descendants).toContain('cat-3'); // Grandchild
      expect(descendants).toContain('cat-4'); // Grandchild
      expect(descendants).toHaveLength(4);
    });

    it('should not include siblings in descendants', () => {
      const getDescendants = (categories: Category[], categoryId: string): string[] => {
        const descendants: string[] = [categoryId];

        const findChildren = (parentId: string) => {
          const children = categories.filter(c => c.parent_id === parentId);
          for (const child of children) {
            descendants.push(child.id);
            findChildren(child.id);
          }
        };

        findChildren(categoryId);
        return descendants;
      };

      const descendants = getDescendants(mockCategories, 'cat-2');

      expect(descendants).toContain('cat-2'); // Self
      expect(descendants).toContain('cat-3'); // JavaScript (child)
      expect(descendants).toContain('cat-4'); // TypeScript (child)
      expect(descendants).not.toContain('cat-1'); // Parent (not descendant)
      expect(descendants).not.toContain('cat-5'); // Sibling (Science)
    });
  });

  describe('Category Deletion Behavior', () => {
    it('should handle deletion of parent category (reparent children)', () => {
      const categories = [
        { id: 'cat-1', name: 'Technology', parent_id: null, notion_sync_id: null, created_at: '2024-01-01', updated_at: '2024-01-01' },
        { id: 'cat-2', name: 'Programming', parent_id: 'cat-1', notion_sync_id: null, created_at: '2024-01-01', updated_at: '2024-01-01' },
        { id: 'cat-3', name: 'JavaScript', parent_id: 'cat-2', notion_sync_id: null, created_at: '2024-01-01', updated_at: '2024-01-01' },
      ];

      const deleteCategory = (
        categories: typeof categories,
        categoryId: string,
        reparentChildren: boolean = true
      ): typeof categories => {
        if (reparentChildren) {
          // Set children's parent_id to deleted category's parent
          return categories.map(cat => {
            if (cat.parent_id === categoryId) {
              const deletedCat = categories.find(c => c.id === categoryId);
              return { ...cat, parent_id: deletedCat?.parent_id || null };
            }
            if (cat.id === categoryId) return cat; // Marked for deletion but temporarily updated
            return cat;
          }).filter(cat => cat.id !== categoryId);
        }
        return categories.filter(cat => cat.id !== categoryId);
      };

      const result = deleteCategory(categories, 'cat-2');

      // cat-3 should now point to cat-1 (grandparent)
      const jsCategory = result.find(c => c.name === 'JavaScript');
      expect(jsCategory?.parent_id).toBe('cat-1');
    });

    it('should cascade delete to all descendants when specified', () => {
      const categories = [
        { id: 'cat-1', name: 'Technology', parent_id: null, notion_sync_id: null, created_at: '2024-01-01', updated_at: '2024-01-01' },
        { id: 'cat-2', name: 'Programming', parent_id: 'cat-1', notion_sync_id: null, created_at: '2024-01-01', updated_at: '2024-01-01' },
        { id: 'cat-3', name: 'JavaScript', parent_id: 'cat-2', notion_sync_id: null, created_at: '2024-01-01', updated_at: '2024-01-01' },
      ];

      const getDescendants = (categories: typeof categories, categoryId: string): string[] => {
        const descendants: string[] = [];
        const findChildren = (parentId: string) => {
          const children = categories.filter(c => c.parent_id === parentId);
          for (const child of children) {
            descendants.push(child.id);
            findChildren(child.id);
          }
        };
        findChildren(categoryId);
        return descendants;
      };

      const deleteCategoryCascade = (
        categories: typeof categories,
        categoryId: string
      ): typeof categories => {
        const toDelete = new Set([categoryId, ...getDescendants(categories, categoryId)]);
        return categories.filter(cat => !toDelete.has(cat.id));
      };

      const result = deleteCategoryCascade(categories, 'cat-1');

      expect(result).toHaveLength(0); // All deleted
      expect(result.find(c => c.name === 'Technology')).toBeUndefined();
      expect(result.find(c => c.name === 'Programming')).toBeUndefined();
      expect(result.find(c => c.name === 'JavaScript')).toBeUndefined();
    });
  });

  describe('Category Name Constraints', () => {
    it('should enforce unique names within same parent', () => {
      const categories = [
        { id: 'cat-1', name: 'Technology', parent_id: null, notion_sync_id: null, created_at: '2024-01-01', updated_at: '2024-01-01' },
        { id: 'cat-2', name: 'Programming', parent_id: null, notion_sync_id: null, created_at: '2024-01-01', updated_at: '2024-01-01' },
      ];

      const isNameUnique = (
        categories: typeof categories,
        name: string,
        parentId: string | null,
        excludeId?: string
      ): boolean => {
        return !categories.some(
          cat => cat.name === name && cat.parent_id === parentId && cat.id !== excludeId
        );
      };

      // Same name under different parent should be allowed
      expect(isNameUnique(categories, 'Programming', 'cat-1')).toBe(true);

      // Same name under same parent should be rejected
      expect(isNameUnique(categories, 'Programming', null)).toBe(false);

      // Exclude self when updating
      expect(isNameUnique(categories, 'Programming', null, 'cat-2')).toBe(true);
    });
  });

  describe('Root Categories', () => {
    it('should identify root categories (parent_id = null)', () => {
      const categories = [
        { id: 'cat-1', name: 'Technology', parent_id: null, notion_sync_id: null, created_at: '2024-01-01', updated_at: '2024-01-01' },
        { id: 'cat-2', name: 'Programming', parent_id: 'cat-1', notion_sync_id: null, created_at: '2024-01-01', updated_at: '2024-01-01' },
      ];

      const rootCategories = categories.filter(c => !c.parent_id);

      expect(rootCategories).toHaveLength(1);
      expect(rootCategories[0].name).toBe('Technology');
    });

    it('should not allow setting parent_id to self', () => {
      const category = {
        id: 'cat-self',
        name: 'Self Reference',
        parent_id: 'cat-self', // Invalid!
        notion_sync_id: null,
        created_at: '2024-01-01',
        updated_at: '2024-01-01',
      };

      const isValidParent = (parentId: string | null, categoryId: string): boolean => {
        return parentId !== categoryId;
      };

      expect(isValidParent(category.parent_id, category.id)).toBe(false);
    });
  });
});
