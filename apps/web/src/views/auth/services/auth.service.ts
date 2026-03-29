import { supabase } from '@/lib/supabase';
import type { Session, User } from '@supabase/supabase-js';

const GUEST_USER_EMAIL = 'guest.demo@example.com';
const GUEST_USER_PASSWORD = 'GuestMode123!';

export interface AuthResponse {
  user: User | null;
  session: Session | null;
}

export const authService = {
  async signIn(email: string, password: string): Promise<AuthResponse> {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      console.error('[authService.signIn]', error);
      throw new Error(error.message);
    }

    return data;
  },

  async signUp(email: string, password: string, fullName?: string): Promise<AuthResponse> {
    const registerResponse = await fetch('/api/auth/register', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email,
        password,
        fullName,
      }),
    });

    if (!registerResponse.ok) {
      const message = await resolveApiErrorMessage(registerResponse, 'Error de registro');
      throw new Error(message);
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      console.error('[authService.signUp]', error);
      throw new Error(error.message);
    }

    return data;
  },

  async signInAsGuest(): Promise<AuthResponse> {
    const ensureResponse = await fetch('/api/auth/guest/ensure', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    if (!ensureResponse.ok) {
      const message = await resolveApiErrorMessage(ensureResponse, 'No se pudo preparar el modo invitado');
      throw new Error(message);
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: GUEST_USER_EMAIL,
      password: GUEST_USER_PASSWORD,
    });

    if (error) {
      console.error('[authService.signInAsGuest]', error);
      throw new Error(error.message);
    }

    return data;
  },

  async signOut(): Promise<void> {
    const { error } = await supabase.auth.signOut();

    if (error) {
      console.error('[authService.signOut]', error);
    }

    if (typeof window !== 'undefined') {
      const supabaseUrl = import.meta.env.PUBLIC_SUPABASE_URL;
      const projectRef = supabaseUrl?.split('.')[0].split('//')[1];

      if (projectRef) {
        localStorage.removeItem(`sb-${projectRef}-auth-token`);
      }
    }
  },

  async getSession(): Promise<Session | null> {
    const { data: { session }, error } = await supabase.auth.getSession();

    if (error) {
      console.error('[authService.getSession]', error);
      throw new Error(error.message);
    }

    return session;
  },

  async getCurrentUser(): Promise<User | null> {
    const { data: { user }, error } = await supabase.auth.getUser();

    if (error) {
      console.error('[authService.getCurrentUser]', error);
      return null;
    }

    return user;
  },

  async validateSession(): Promise<{ user: User | null; session: Session | null; isValid: boolean }> {
    try {
      const { data: { session } } = await supabase.auth.getSession();

      if (!session) {
        return { user: null, session: null, isValid: false };
      }

      const { data: { user }, error: userError } = await supabase.auth.getUser();

      if (userError || !user) {
        console.warn('[authService.validateSession] Ghost user detected');
        await this.signOut();
        return { user: null, session: null, isValid: false };
      }

      return { user, session, isValid: true };
    } catch (error) {
      console.error('[authService.validateSession]', error);
      return { user: null, session: null, isValid: false };
    }
  },

  onAuthStateChange(callback: (event: string, session: Session | null) => void) {
    return supabase.auth.onAuthStateChange((event, session) => {
      callback(event, session);
    });
  },
};

async function resolveApiErrorMessage(response: Response, fallback: string): Promise<string> {
  try {
    const payload = await response.json() as { message?: string; error?: string };
    return payload.message || payload.error || fallback;
  } catch {
    return fallback;
  }
}