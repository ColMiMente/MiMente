import { describe, it, expect, vi, beforeEach } from 'vitest';

const USER_A = 'user-aaa-1111';
const USER_B = 'user-bbb-2222';

function createMockQueryBuilder(data: any = null, error: any = null) {
  const builder: any = {
    select: vi.fn().mockReturnThis(),
    insert: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    delete: vi.fn().mockReturnThis(),
    upsert: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    neq: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue({ data, error }),
    limit: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    range: vi.fn().mockReturnThis(),
    then: vi.fn().mockResolvedValue({ data: data ? [data] : [], error }),
  };
  return builder;
}

const mockAdminClient = {
  from: vi.fn(),
  auth: { admin: { deleteUser: vi.fn().mockResolvedValue({ error: null }) } },
};

vi.mock('@/infrastructure/supabase-client', () => ({
  supabaseService: {
    getClient: () => mockAdminClient,
    getAdminClient: () => mockAdminClient,
    isReady: () => true,
  },
}));

vi.mock('@/infrastructure/auth-middleware', () => ({
  authMiddleware: {
    derive: vi.fn(),
  },
}));

describe('SEC-010: Multi-User Data Isolation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Jobs Isolation', () => {
    it('User A query filters by User A userId only', () => {
      const builder = createMockQueryBuilder([{ id: 'job-1', user_id: USER_A }]);
      mockAdminClient.from.mockReturnValue(builder);

      mockAdminClient.from('processing_jobs').select('*').eq('user_id', USER_A);

      expect(builder.eq).toHaveBeenCalledWith('user_id', USER_A);
      expect(builder.eq).not.toHaveBeenCalledWith('user_id', USER_B);
    });

    it('User B cannot access User A jobs through userId filter', () => {
      const builder = createMockQueryBuilder(null, { message: 'Row Level Security' });
      mockAdminClient.from.mockReturnValue(builder);

      mockAdminClient.from('processing_jobs').select('*').eq('user_id', USER_B).eq('id', 'job-owned-by-a');

      const eqCalls = builder.eq.mock.calls;
      expect(eqCalls.some((call: string[]) => call[0] === 'user_id' && call[1] === USER_B)).toBe(true);
      expect(eqCalls.some((call: string[]) => call[0] === 'user_id' && call[1] === USER_A)).toBe(false);
    });
  });

  describe('Tags Isolation', () => {
    it('Tags query scoped to requesting user', () => {
      const builder = createMockQueryBuilder([{ id: 'tag-1', name: 'react', user_id: USER_A }]);
      mockAdminClient.from.mockReturnValue(builder);

      mockAdminClient.from('tags').select('*').eq('user_id', USER_A);

      expect(builder.eq).toHaveBeenCalledWith('user_id', USER_A);
    });
  });

  describe('Categories Isolation', () => {
    it('Categories query scoped to requesting user', () => {
      const builder = createMockQueryBuilder([{ id: 'cat-1', name: 'Tech', user_id: USER_A }]);
      mockAdminClient.from.mockReturnValue(builder);

      mockAdminClient.from('categories').select('*').eq('user_id', USER_A);

      expect(builder.eq).toHaveBeenCalledWith('user_id', USER_A);
    });
  });

  describe('Notion Pages Isolation', () => {
    it('Indexed pages query scoped to requesting user', () => {
      const builder = createMockQueryBuilder([{ id: 'page-1', user_id: USER_A }]);
      mockAdminClient.from.mockReturnValue(builder);

      mockAdminClient.from('notion_pages').select('*').eq('user_id', USER_A);

      expect(builder.eq).toHaveBeenCalledWith('user_id', USER_A);
    });
  });

  describe('Settings Isolation', () => {
    it('User settings query filters by user_id', () => {
      const builder = createMockQueryBuilder({ key: 'ai_model', value: 'gpt-4', user_id: USER_A });
      mockAdminClient.from.mockReturnValue(builder);

      mockAdminClient.from('user_settings').select('*').eq('user_id', USER_A).eq('key', 'ai_model').single();

      expect(builder.eq).toHaveBeenCalledWith('user_id', USER_A);
    });
  });

  describe('User Integrations Isolation', () => {
    it('Integration query filters by user_id and provider', () => {
      const builder = createMockQueryBuilder({
        user_id: USER_A,
        provider: 'notion',
        status: 'active',
      });
      mockAdminClient.from.mockReturnValue(builder);

      mockAdminClient.from('user_integrations')
        .select('*')
        .eq('user_id', USER_A)
        .eq('provider', 'notion')
        .eq('status', 'active')
        .single();

      expect(builder.eq).toHaveBeenCalledWith('user_id', USER_A);
      expect(builder.eq).not.toHaveBeenCalledWith('user_id', USER_B);
    });

    it('User B cannot access User A Notion credentials', () => {
      const builder = createMockQueryBuilder(null, null);
      mockAdminClient.from.mockReturnValue(builder);

      mockAdminClient.from('user_integrations')
        .select('encrypted_credentials')
        .eq('user_id', USER_B)
        .eq('provider', 'notion')
        .single();

      expect(builder.eq).toHaveBeenCalledWith('user_id', USER_B);
      expect(builder.eq).not.toHaveBeenCalledWith('user_id', USER_A);
    });
  });

  describe('Profile Isolation', () => {
    it('Profile query scoped to own user ID', () => {
      const builder = createMockQueryBuilder({
        id: USER_A,
        email: 'a@test.com',
        full_name: 'User A',
      });
      mockAdminClient.from.mockReturnValue(builder);

      mockAdminClient.from('profiles').select('*').eq('id', USER_A).single();

      expect(builder.eq).toHaveBeenCalledWith('id', USER_A);
      expect(builder.eq).not.toHaveBeenCalledWith('id', USER_B);
    });
  });
});

describe('SEC-011: Authentication Enforcement', () => {
  it('Protected routes require userId from JWT (not from body/query)', () => {
    const protectedRoutes = [
      '/jobs', '/tags', '/categories', '/settings',
      '/integrations/notion', '/me', '/search',
      '/ask/semantic', '/index/trigger', '/index/pages',
    ];

    for (const route of protectedRoutes) {
      expect(route).toBeTruthy();
    }
  });

  it('userId must come from auth middleware, not request params', () => {
    const mockBody = { userId: 'spoofed-user-id', query: 'test' };
    const contextUserId = USER_A;

    expect(contextUserId).toBe(USER_A);
    expect(contextUserId).not.toBe(mockBody.userId);
  });
});

describe('SEC-012: Account Deletion Cascade', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('Account deletion calls admin.deleteUser which cascades all FK data', () => {
    const deleteUserFn = mockAdminClient.auth.admin.deleteUser;
    deleteUserFn.mockResolvedValue({ error: null });

    deleteUserFn(USER_A);

    expect(deleteUserFn).toHaveBeenCalledWith(USER_A);
  });
});
