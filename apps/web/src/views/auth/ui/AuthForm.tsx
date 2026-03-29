import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import { cn } from '@/lib/utils';
import { useAuth } from '../hooks/useAuth';

interface AuthFormProps {
  mode: 'login' | 'register';
}

export function AuthForm({ mode }: AuthFormProps) {
  const { signIn, signInAsGuest, signUp, error: authError } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [localSuccess, setLocalSuccess] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isLogin = mode === 'login';

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setLocalError(null);
    setLocalSuccess(null);
    setIsSubmitting(true);

    try {
      if (isLogin) {
        await signIn(email, password);
        window.location.href = '/dashboard';
        return;
      }

      if (password !== confirmPassword) {
        setLocalError('Las contraseñas no coinciden.');
        setIsSubmitting(false);
        return;
      }

      await signUp(email, password, fullName);
      setLocalSuccess('Cuenta creada correctamente. Redirigiendo...');
      window.location.href = '/dashboard';
      return;
    } catch (error) {
      setLocalError(error instanceof Error ? error.message : 'Error desconocido');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGuestMode = async () => {
    setLocalError(null);
    setLocalSuccess(null);
    setIsSubmitting(true);

    try {
      await signInAsGuest();
      window.location.href = '/dashboard';
    } catch (error) {
      setLocalError(error instanceof Error ? error.message : 'Error desconocido');
    } finally {
      setIsSubmitting(false);
    }
  };

  const displayError = authError || localError;

  return (
    <div className="w-full max-w-md mx-auto animate-fade-in">
      <a
        href="/"
        className="inline-flex items-center gap-2 text-dark-400 hover:text-primary-400 transition-colors mb-6 group"
      >
        <svg
          className="w-5 h-5 group-hover:-translate-x-1 transition-transform"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
        </svg>
        Volver al inicio
      </a>

      <Card variant="glow" padding="lg">
        <CardHeader className="text-center pb-6">
          <div
            className={cn(
              'w-16 h-16 mx-auto mb-4 rounded-2xl flex items-center justify-center text-3xl shadow-lg',
              isLogin
                ? 'bg-gradient-to-br from-primary-500 to-primary-700 shadow-primary-500/25'
                : 'bg-gradient-to-br from-accent-cyan to-cyan-700 shadow-cyan-500/25',
            )}
          >
            {isLogin ? '🧠' : '✎️'}
          </div>
          <CardTitle className="text-2xl">{isLogin ? 'Iniciar Sesión' : 'Crear Cuenta'}</CardTitle>
          <CardDescription className="mt-2">
            {isLogin ? 'Accede a tu segundo cerebro' : 'Regístrate para comenzar a organizar tu conocimiento'}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-6">
          {displayError && (
            <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-sm flex items-start gap-2 animate-fade-in">
              <span>❌</span>
              <span>{displayError}</span>
            </div>
          )}

          {localSuccess && (
            <div className="p-4 rounded-xl bg-green-500/10 border border-green-500/30 text-green-400 text-sm flex items-start gap-2 animate-fade-in">
              <span>✅</span>
              <span>{localSuccess}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            {!isLogin && (
              <div className="space-y-2">
                <Label htmlFor="fullName">Nombre completo</Label>
                <Input
                  id="fullName"
                  type="text"
                  value={fullName}
                  onChange={event => setFullName(event.target.value)}
                  required
                  placeholder="Tu nombre"
                  autoComplete="name"
                  leftIcon={
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M5.121 17.804A9 9 0 1118.88 17.8M15 11a3 3 0 11-6 0 3 3 0 016 0z"
                      />
                    </svg>
                  }
                />
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={event => setEmail(event.target.value)}
                required
                placeholder="tu@email.com"
                autoComplete="email"
                leftIcon={
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M16 12a4 4 0 10-8 0 4 4 0 008 0zm0 0v1.5a2.5 2.5 0 005 0V12a9 9 0 10-9 9m4.5-1.206a8.959 8.959 0 01-4.5 1.207"
                    />
                  </svg>
                }
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Contraseña</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={event => setPassword(event.target.value)}
                required
                minLength={6}
                placeholder="••••••••"
                autoComplete={isLogin ? 'current-password' : 'new-password'}
                leftIcon={
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                    />
                  </svg>
                }
              />
            </div>

            {!isLogin && (
              <div className="space-y-2">
                <Label htmlFor="confirmPassword">Confirmar contraseña</Label>
                <Input
                  id="confirmPassword"
                  type="password"
                  value={confirmPassword}
                  onChange={event => setConfirmPassword(event.target.value)}
                  required
                  minLength={6}
                  placeholder="••••••••"
                  autoComplete="new-password"
                  leftIcon={
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
                      />
                    </svg>
                  }
                />
              </div>
            )}

            <Button type="submit" disabled={isSubmitting} className="w-full" size="lg">
              {isSubmitting ? (
                <span className="flex items-center justify-center gap-2">
                  <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    />
                  </svg>
                  Procesando...
                </span>
              ) : isLogin ? (
                'Iniciar Sesión'
              ) : (
                'Crear Cuenta'
              )}
            </Button>

            {isLogin && (
              <Button
                type="button"
                variant="secondary"
                disabled={isSubmitting}
                className="w-full"
                size="lg"
                id="guest-mode-button"
                onClick={handleGuestMode}
              >
                Modo invitado
              </Button>
            )}
          </form>

          <div className="text-center text-sm">
            {isLogin ? (
              <p className="text-dark-400">
                ¿No tienes cuenta?{' '}
                <a href="/register" className="text-primary-400 hover:text-primary-300 font-medium transition-colors">
                  Regístrate
                </a>
              </p>
            ) : (
              <p className="text-dark-400">
                ¿Ya tienes cuenta?{' '}
                <a href="/login" className="text-primary-400 hover:text-primary-300 font-medium transition-colors">
                  Inicia sesión
                </a>
              </p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
