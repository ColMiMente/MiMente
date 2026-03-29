import { atom, computed } from 'nanostores';
import type { Session, User } from '@supabase/supabase-js';

const getInitialState = () => {
  if (typeof window !== 'undefined') {
    const cached = (window as Window & { __AUTH_STATE__?: AuthWindowState }).__AUTH_STATE__;

    if (cached) {
      return {
        ...cached,
        isLoading: cached.isInitialized ? false : true,
        isInitializing: false,
      } satisfies AuthWindowState;
    }
  }

  return {
    user: null,
    session: null,
    isLoading: true,
    isInitializing: false,
    isInitialized: false,
    error: null,
  } satisfies AuthWindowState;
};

type AuthWindowState = {
  user: User | null;
  session: Session | null;
  isLoading: boolean;
  isInitializing: boolean;
  isInitialized: boolean;
  error: string | null;
};

const initialState = getInitialState();

export const $user = atom<User | null>(initialState.user);
export const $session = atom<Session | null>(initialState.session);
export const $isAuthLoading = atom<boolean>(initialState.isLoading);
export const $isInitializing = atom<boolean>(initialState.isInitializing);
export const $isInitialized = atom<boolean>(initialState.isInitialized);
export const $authError = atom<string | null>(initialState.error);

const syncToWindow = () => {
  if (typeof window !== 'undefined') {
    (window as Window & { __AUTH_STATE__?: AuthWindowState }).__AUTH_STATE__ = {
      user: $user.get(),
      session: $session.get(),
      isLoading: $isAuthLoading.get(),
      isInitializing: $isInitializing.get(),
      isInitialized: $isInitialized.get(),
      error: $authError.get(),
    };
  }
};

$user.subscribe(syncToWindow);
$session.subscribe(syncToWindow);
$isAuthLoading.subscribe(syncToWindow);
$isInitializing.subscribe(syncToWindow);
$isInitialized.subscribe(syncToWindow);
$authError.subscribe(syncToWindow);

export const $isAuthenticated = computed($user, user => user !== null);
export const $isAuthReady = computed($isInitialized, initialized => initialized);
export const $userId = computed($user, user => user?.id ?? null);
export const $userDisplayName = computed($user, user => {
  if (!user) {
    return 'Guest';
  }

  return user.user_metadata?.full_name || user.email || 'User';
});
export const $userEmail = computed($user, user => user?.email ?? null);

export function setUser(user: User | null) {
  $user.set(user);
  $authError.set(null);
}

export function setSession(session: Session | null) {
  $session.set(session);

  if (session?.user) {
    setUser(session.user);
    return;
  }

  setUser(null);
}

export function setAuthLoading(loading: boolean) {
  $isAuthLoading.set(loading);
}

export function setIsInitializing(initializing: boolean) {
  $isInitializing.set(initializing);
}

export function setIsInitialized(initialized: boolean) {
  $isInitialized.set(initialized);
}

export function setAuthError(error: string | null) {
  $authError.set(error);
}

export function clearAuth() {
  $user.set(null);
  $session.set(null);
  $authError.set(null);
  $isAuthLoading.set(false);
  $isInitialized.set(true);
}
