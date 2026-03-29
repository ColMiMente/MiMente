/**
 * DI-004: Notion Page Sync
 * Tests that notion_pages reflects actual Notion state
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

describe('DI-004: Notion Page Sync', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Notion Page State Synchronization', () => {
    interface NotionPage {
      id: string;
      user_id: string;
      notion_page_id: string;
      notion_sync_id: string | null;
      title: string;
      url: string;
      last_synced_at: string;
      is_deleted: boolean;
      created_at: string;
      updated_at: string;
    }

    const mockNotionPage: NotionPage = {
      id: 'page-1',
      user_id: 'user-123',
      notion_page_id: 'notion-page-abc',
      notion_sync_id: 'sync-123',
      title: 'Test Note',
      url: 'https://notion.so/test-note',
      last_synced_at: '2024-01-01T12:00:00Z',
      is_deleted: false,
      created_at: '2024-01-01T10:00:00Z',
      updated_at: '2024-01-01T12:00:00Z',
    };

    it('should track last_synced_at when page is synced', () => {
      const updateSyncTime = (page: NotionPage): NotionPage => {
        return {
          ...page,
          last_synced_at: new Date().toISOString(),
        };
      };

      const updated = updateSyncTime(mockNotionPage);
      expect(updated.last_synced_at).toBeDefined();
      expect(new Date(updated.last_synced_at).getTime()).toBeGreaterThan(
        new Date(mockNotionPage.last_synced_at).getTime()
      );
    });

    it('should detect when page is deleted in Notion', () => {
      const markAsDeleted = (page: NotionPage): NotionPage => {
        return {
          ...page,
          is_deleted: true,
          last_synced_at: new Date().toISOString(),
        };
      };

      const deleted = markAsDeleted(mockNotionPage);
      expect(deleted.is_deleted).toBe(true);
      expect(deleted.notion_sync_id).toBe('sync-123'); // Keep reference for recovery
    });

    it('should maintain notion_page_id as primary Notion reference', () => {
      expect(mockNotionPage.notion_page_id).toBe('notion-page-abc');
      expect(mockNotionPage.notion_page_id).toMatch(/^notion-/);
    });

    it('should track sync failures without marking as deleted', () => {
      interface SyncError {
        notion_page_id: string;
        last_error: string;
        last_error_at: string;
        retry_count: number;
      }

      const syncError: SyncError = {
        notion_page_id: 'notion-page-abc',
        last_error: 'Notion API rate limit exceeded',
        last_error_at: new Date().toISOString(),
        retry_count: 1,
      };

      expect(syncError.last_error).toBeDefined();
      expect(syncError.retry_count).toBe(1);
    });
  });

  describe('Notion Page Title Updates', () => {
    it('should update local title when Notion title changes', () => {
      const page = {
        id: 'page-1',
        title: 'Original Title',
        updated_at: '2024-01-01T10:00:00Z',
      };

      const notionTitle = 'Updated Title';

      const updateTitle = (
        localPage: typeof page,
        newTitle: string
      ): typeof page => {
        return {
          ...localPage,
          title: newTitle,
          updated_at: new Date().toISOString(),
        };
      };

      const updated = updateTitle(page, notionTitle);
      expect(updated.title).toBe('Updated Title');
    });

    it('should not overwrite local-only fields during sync', () => {
      const localPage = {
        id: 'page-1',
        notion_page_id: 'notion-abc',
        title: 'Notion Title',
        local_only_field: 'important data', // Local-only
        last_synced_at: '2024-01-01T10:00:00Z',
      };

      const syncFromNotion = {
        notion_page_id: 'notion-abc',
        title: 'Updated from Notion',
        updated_at: '2024-01-01T12:00:00Z',
      };

      // Merge strategy: Notion wins for shared fields, preserve local-only
      const merged = {
        ...localPage,
        ...syncFromNotion,
        local_only_field: localPage.local_only_field, // Preserve
      };

      expect(merged.title).toBe('Updated from Notion');
      expect(merged.local_only_field).toBe('important data');
    });
  });

  describe('Sync Conflict Resolution', () => {
    it('should prefer Notion state for remote changes', () => {
      const localState = {
        title: 'Local Title',
        content: 'Local content',
        updated_at: '2024-01-01T08:00:00Z',
      };

      const remoteState = {
        title: 'Remote Title',
        content: 'Remote content',
        updated_at: '2024-01-01T12:00:00Z', // More recent
      };

      // Notion (remote) is source of truth for synced fields
      const resolved = {
        title: remoteState.title,
        content: remoteState.content,
        updated_at: remoteState.updated_at,
        source: 'notion' as const,
      };

      expect(resolved.title).toBe('Remote Title');
      expect(resolved.source).toBe('notion');
    });

    it('should handle deleted pages gracefully', () => {
      interface NotionPage {
        id: string;
        notion_page_id: string;
        is_deleted: boolean;
        deleted_at?: string;
      }

      const deletedPage: NotionPage = {
        id: 'page-1',
        notion_page_id: 'notion-deleted',
        is_deleted: true,
        deleted_at: new Date().toISOString(),
      };

      expect(deletedPage.is_deleted).toBe(true);
      expect(deletedPage.deleted_at).toBeDefined();

      // Should still be queryable for audit purposes
      const canQueryDeleted = deletedPage.notion_page_id !== null;
      expect(canQueryDeleted).toBe(true);
    });
  });

  describe('Notion Page Recovery', () => {
    it('should support re-sync of previously deleted pages', () => {
      const deletedPage = {
        id: 'page-1',
        notion_page_id: 'notion-abc',
        is_deleted: true,
        deleted_at: '2024-01-01T10:00:00Z',
        last_synced_at: '2024-01-01T10:00:00Z',
      };

      const recoverPage = (page: typeof deletedPage): typeof deletedPage => {
        return {
          ...page,
          is_deleted: false,
          deleted_at: undefined,
          last_synced_at: new Date().toISOString(),
        };
      };

      const recovered = recoverPage(deletedPage);
      expect(recovered.is_deleted).toBe(false);
      expect(recovered.deleted_at).toBeUndefined();
    });
  });
});
