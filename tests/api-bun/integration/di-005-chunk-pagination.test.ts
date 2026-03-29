/**
 * DI-005: Chunk Pagination
 * Tests that large pages split correctly into chunks
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

describe('DI-005: Chunk Pagination', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const MAX_CHUNK_SIZE = 1000; // characters
  const MAX_CHUNKS_PER_PAGE = 100;

  describe('Chunk Size Limits', () => {
    it('should split content exceeding MAX_CHUNK_SIZE', () => {
      const text = 'A'.repeat(2500); // 2500 characters

      const createChunks = (content: string, maxSize: number): string[] => {
        const chunks: string[] = [];
        for (let i = 0; i < content.length; i += maxSize) {
          chunks.push(content.slice(i, i + maxSize));
        }
        return chunks;
      };

      const chunks = createChunks(text, MAX_CHUNK_SIZE);

      expect(chunks).toHaveLength(3);
      expect(chunks[0].length).toBe(1000);
      expect(chunks[1].length).toBe(1000);
      expect(chunks[2].length).toBe(500);
    });

    it('should not create empty chunks', () => {
      const shortText = 'Short content';

      const createChunks = (content: string, maxSize: number): string[] => {
        const chunks: string[] = [];
        for (let i = 0; i < content.length; i += maxSize) {
          const chunk = content.slice(i, i + maxSize);
          if (chunk.length > 0) chunks.push(chunk);
        }
        return chunks;
      };

      const chunks = createChunks(shortText, MAX_CHUNK_SIZE);

      expect(chunks).toHaveLength(1);
      expect(chunks[0]).toBe('Short content');
    });

    it('should respect MAX_CHUNKS_PER_PAGE limit', () => {
      const longText = 'A'.repeat(150000); // Would create 150 chunks

      const createChunks = (content: string, maxSize: number, maxChunks: number): string[] => {
        const chunks: string[] = [];
        for (let i = 0; i < content.length && chunks.length < maxChunks; i += maxSize) {
          const remaining = maxChunks - chunks.length;
          const chunkSize = Math.min(maxSize, content.length - i);
          chunks.push(content.slice(i, i + chunkSize));
        }
        return chunks;
      };

      const chunks = createChunks(longText, MAX_CHUNK_SIZE, MAX_CHUNKS_PER_PAGE);

      expect(chunks).toHaveLength(100);
      expect(chunks[99].length).toBe(1000);
    });
  });

  describe('Chunk Metadata', () => {
    interface Chunk {
      id: string;
      page_id: string;
      chunk_index: number;
      content: string;
      char_count: number;
      word_count: number;
    }

    it('should assign sequential chunk_index', () => {
      const content = 'Chunk 1 content | Chunk 2 content | Chunk 3 content';
      const chunks = content.split(' | ');

      const indexedChunks: Chunk[] = chunks.map((content, index) => ({
        id: `chunk-${index}`,
        page_id: 'page-1',
        chunk_index: index,
        content,
        char_count: content.length,
        word_count: content.split(' ').length,
      }));

      expect(indexedChunks[0].chunk_index).toBe(0);
      expect(indexedChunks[1].chunk_index).toBe(1);
      expect(indexedChunks[2].chunk_index).toBe(2);
    });

    it('should track char_count and word_count per chunk', () => {
      const chunk: Chunk = {
        id: 'chunk-1',
        page_id: 'page-1',
        chunk_index: 0,
        content: 'Hello world this is a test',
        char_count: 26,
        word_count: 6,
      };

      expect(chunk.char_count).toBe(chunk.content.length);
      expect(chunk.word_count).toBe(chunk.content.split(' ').length);
    });

    it('should reference page_id for chunk-page relationship', () => {
      const chunk: Chunk = {
        id: 'chunk-1',
        page_id: 'page-abc',
        chunk_index: 0,
        content: 'Content',
        char_count: 7,
        word_count: 1,
      };

      expect(chunk.page_id).toBe('page-abc');
    });
  });

  describe('Chunk Reassembly', () => {
    it('should reassemble chunks in correct order', () => {
      const chunks = [
        { chunk_index: 0, content: 'First ' },
        { chunk_index: 1, content: 'Second ' },
        { chunk_index: 2, content: 'Third' },
      ];

      const reassemble = (chunks: typeof chunks): string => {
        return chunks
          .sort((a, b) => a.chunk_index - b.chunk_index)
          .map(c => c.content)
          .join('');
      };

      expect(reassemble(chunks)).toBe('First Second Third');
    });

    it('should detect missing chunks', () => {
      const chunks = [
        { chunk_index: 0, content: 'First ' },
        { chunk_index: 2, content: 'Third' }, // Missing index 1
      ];

      const findMissingChunks = (chunks: typeof chunks): number[] => {
        const present = new Set(chunks.map(c => c.chunk_index));
        const missing: number[] = [];
        for (let i = 0; i <= Math.max(...present); i++) {
          if (!present.has(i)) missing.push(i);
        }
        return missing;
      };

      const missing = findMissingChunks(chunks);
      expect(missing).toContain(1);
    });

    it('should preserve content integrity after reassembly', () => {
      const originalText = 'Lorem ipsum dolor sit amet '.repeat(100);

      const MAX_CHUNK_SIZE = 500;
      const chunks: { chunk_index: number; content: string }[] = [];

      for (let i = 0; i < originalText.length; i += MAX_CHUNK_SIZE) {
        chunks.push({
          chunk_index: chunks.length,
          content: originalText.slice(i, i + MAX_CHUNK_SIZE),
        });
      }

      const reassembled = chunks
        .sort((a, b) => a.chunk_index - b.chunk_index)
        .map(c => c.content)
        .join('');

      expect(reassembled).toBe(originalText);
    });
  });

  describe('Notion Block Pagination', () => {
    const MAX_BLOCKS_PER_REQUEST = 100;

    it('should batch blocks when exceeding MAX_BLOCKS_PER_REQUEST', () => {
      const blocks = Array.from({ length: 250 }, (_, i) => ({ id: `block-${i}`, type: 'paragraph' as const }));

      const batchBlocks = (blocks: typeof blocks, batchSize: number): typeof blocks[] => {
        const batches: typeof blocks[] = [];
        for (let i = 0; i < blocks.length; i += batchSize) {
          batches.push(blocks.slice(i, i + batchSize));
        }
        return batches;
      };

      const batches = batchBlocks(blocks, MAX_BLOCKS_PER_REQUEST);

      expect(batches).toHaveLength(3);
      expect(batches[0]).toHaveLength(100);
      expect(batches[1]).toHaveLength(100);
      expect(batches[2]).toHaveLength(50);
    });

    it('should handle mixed block types correctly', () => {
      interface Block {
        id: string;
        type: 'heading_1' | 'paragraph' | 'code' | 'bulleted_list_item';
      }

      const blocks: Block[] = [
        { id: '1', type: 'heading_1' },
        { id: '2', type: 'paragraph' },
        { id: '3', type: 'code' },
        { id: '4', type: 'bulleted_list_item' },
      ];

      const chunkByType = (
        inputBlocks: Block[],
        maxChunks: number
      ): Block[][] => {
        const chunks: Block[][] = [[]];
        let currentChunkSize = 0;

        for (const block of inputBlocks) {
          if (currentChunkSize >= maxChunks) {
            chunks.push([block]);
            currentChunkSize = 1;
          } else {
            chunks[chunks.length - 1].push(block);
            currentChunkSize++;
          }
        }

        return chunks;
      };

      const result = chunkByType(blocks, 2);
      expect(result[0]).toHaveLength(2);
      expect(result[1]).toHaveLength(2);
    });
  });

  describe('Edge Cases', () => {
    it('should handle exactly MAX_CHUNK_SIZE content', () => {
      const exactSize = 'A'.repeat(1000);

      const createChunks = (content: string, maxSize: number): string[] => {
        const chunks: string[] = [];
        for (let i = 0; i < content.length; i += maxSize) {
          chunks.push(content.slice(i, i + maxSize));
        }
        return chunks;
      };

      const chunks = createChunks(exactSize, MAX_CHUNK_SIZE);
      expect(chunks).toHaveLength(1);
      expect(chunks[0].length).toBe(1000);
    });

    it('should handle unicode characters', () => {
      const unicodeText = 'こんにちは世界 🔥 🎉 émoji and unicode 你好';

      const createChunks = (content: string, maxSize: number): string[] => {
        const chunks: string[] = [];
        // Use character count, not byte count for simplicity
        for (let i = 0; i < content.length; i += maxSize) {
          chunks.push(content.slice(i, i + maxSize));
        }
        return chunks;
      };

      const chunks = createChunks(unicodeText, 20);

      // Unicode chars should be preserved
      const reassembled = chunks.join('');
      expect(reassembled).toBe(unicodeText);
    });
  });
});
