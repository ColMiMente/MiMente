import Elysia from 'elysia';
import { createClient } from '@supabase/supabase-js';
import { createUserClient } from './create-user-client';

const PUBLIC_ROUTES = ['/', '/health', '/worker/health', '/auth/register', '/auth/guest/ensure'];

function isPublicRoute(pathname: string): boolean {
  if (PUBLIC_ROUTES.includes(pathname)) return true;
  if (pathname.startsWith('/worker/')) return true;
  return false;
}

export const authMiddleware = new Elysia({ name: 'auth-middleware' })
  .derive({ as: 'scoped' }, async ({ request, set }) => {
    const pathname = new URL(request.url).pathname;

    if (isPublicRoute(pathname)) {
      return { userId: null as string | null, userEmail: null as string | null, userClient: null as ReturnType<typeof createUserClient> | null };
    }

    const authHeader = request.headers.get('authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      set.status = 401;
      throw new Error('Unauthorized');
    }

    const token = authHeader.slice(7);

    const supabase = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_ANON_KEY!
    );

    const { data: { user }, error } = await supabase.auth.getUser(token);

    if (error || !user) {
      set.status = 401;
      throw new Error('Unauthorized');
    }

    return {
      userId: user.id,
      userEmail: user.email ?? null,
      userClient: createUserClient(token)
    };
  });
