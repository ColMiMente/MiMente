import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockSingle = vi.fn();
const mockSelect = vi.fn(() => ({ single: mockSingle }));
const mockEq = vi.fn(() => ({ select: mockSelect }));
const mockUpdate = vi.fn(() => ({ eq: mockEq }));
const mockFrom = vi.fn(() => ({ update: mockUpdate }));

vi.mock('../../../apps/api-bun/src/infrastructure/supabase-client', () => ({
  supabaseService: {
    getAdminClient: () => ({ from: mockFrom }),
    isAdminReady: () => true,
  },
}));

vi.mock('../../../apps/api-bun/src/infrastructure/worker-client', () => ({
  workerClient: {},
}));

vi.mock('../../../apps/api-bun/src/infrastructure/ai-client', () => ({
  aiClient: {},
}));

vi.mock('../../../apps/api-bun/src/infrastructure/user-notion-client', () => ({
  userNotionService: {},
}));

import { jobProcessor } from '../../../apps/api-bun/src/application/job-processor';

describe('DI-007: Job Draft supports AI tags', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('persists ai_tags when updating a draft', async () => {
    mockSingle.mockResolvedValue({
      data: {
        id: 'job-1',
        summary_markdown: 'Nuevo resumen',
        ai_tags: ['javascript', 'frontend'],
      },
      error: null,
    });

    const updated = await jobProcessor.updateJobDraft('job-1', {
      summary_markdown: 'Nuevo resumen',
      ai_tags: ['javascript', 'frontend'],
    });

    expect(mockFrom).toHaveBeenCalledWith('processing_jobs');
    expect(mockUpdate).toHaveBeenCalledWith({
      summary_markdown: 'Nuevo resumen',
      ai_tags: ['javascript', 'frontend'],
    });
    expect(mockEq).toHaveBeenCalledWith('id', 'job-1');
    expect(updated.ai_tags).toEqual(['javascript', 'frontend']);
  });
});
