import { useCallback, useEffect } from 'react';
import { useStore } from '@nanostores/react';
import {
  $authError,
  $isAuthenticated,
  $isAuthLoading,
  $isAuthReady,
  $isInitialized,
  $isInitializing,
  $session,
  $user,
  $userDisplayName,
  $userId,
  clearAuth,
  setAuthError,
  setAuthLoading,
  setIsInitialized,
  setIsInitializing,
  setSession,
} from '../stores/auth.store';
import { authService } from '../services/auth.service';

export interface UseAuthResult {
  user: ReturnType<typeof $user.get>;
  session: ReturnType<typeof $session.get>;
  isLoading: boolean;
  isReady: boolean;
  error: string | null;
  isAuthenticated: boolean;
  userId: string | null;
  displayName: string;
  signIn: (email: string, password: string) => Promise<void>;
  signInAsGuest: () => Promise<void>;
  signUp: (email: string, password: string, fullName?: string) => Promise<void>;
  signOut: () => Promise<void>;
  clearError: () => void;
}

export function useAuth(): UseAuthResult {
  const user = useStore($user);
  const session = useStore($session);
  const isLoading = useStore($isAuthLoading);
  const isReady = useStore($isAuthReady);
  const error = useStore($authError);
  const isAuthenticated = useStore($isAuthenticated);
  const userId = useStore($userId);
  const displayName = useStore($userDisplayName);

  useEffect(() => {
    const isAlreadyInitialized = $isInitialized.get();
    const isCurrentlyInitializing = $isInitializing.get();

    if (isAlreadyInitialized || isCurrentlyInitializing) {
      return;
    }

    const initAuth = async () => {
      if ($isInitialized.get() || $isInitializing.get()) {
        return;
      }

      setIsInitializing(true);
      setAuthLoading(true);

      try {
        const { session: currentSession, isValid } = await authService.validateSession();

        if (isValid && currentSession) {
          setSession(currentSession);
        } else {
          clearAuth();
        }
      } catch (error) {
        console.error('[useAuth] Error initializing auth:', error);
        clearAuth();
      } finally {
        setAuthLoading(false);
        setIsInitialized(true);
        setIsInitializing(false);
      }
    };

    initAuth();

    const { data: { subscription } } = authService.onAuthStateChange((event, currentSession) => {
      if ($isInitializing.get()) return;

      if (currentSession) {
        setSession(currentSession);
      } else if ($isInitialized.get()) {
        clearAuth();
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    setAuthLoading(true);
    setAuthError(null);

    try {
      const { session: currentSession } = await authService.signIn(email, password);

      if (currentSession) {
        setSession(currentSession);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Error de autenticacion';
      setAuthError(message);
      throw error;
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const signUp = useCallback(async (email: string, password: string, fullName?: string) => {
    setAuthLoading(true);
    setAuthError(null);

    try {
      await authService.signUp(email, password, fullName);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Error de registro';
      setAuthError(message);
      throw error;
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const signInAsGuest = useCallback(async () => {
    setAuthLoading(true);
    setAuthError(null);

    try {
      const { session: currentSession } = await authService.signInAsGuest();

      if (currentSession) {
        setSession(currentSession);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Error de modo invitado';
      setAuthError(message);
      throw error;
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    setAuthLoading(true);

    try {
      await authService.signOut();
    } catch (error) {
      console.error('[useAuth] Error signing out:', error);
    } finally {
      clearAuth();

      if (typeof window !== 'undefined') {
        window.location.href = '/';
      }
    }
  }, []);

  const clearError = useCallback(() => {
    setAuthError(null);
  }, []);

  return {
    user,
    session,
    isLoading,
    isReady,
    error,
    isAuthenticated,
    userId,
    displayName,
    signIn,
    signInAsGuest,
    signUp,
    signOut,
    clearError,
  };
}

export function useRequireAuth() {
  const { user, isLoading, isReady, isAuthenticated } = useAuth();

  useEffect(() => {
    if (isReady && !isLoading && !isAuthenticated) {
      window.location.href = '/login';
    }
  }, [isAuthenticated, isLoading, isReady]);

  return { user, isLoading, isAuthenticated };
}
