import { useRequireAuth } from '../hooks/useAuth';

export function AuthGuard() {
  useRequireAuth();
  return null;
}
