/**
 * DashboardPage - Componente de página para procesamiento de videos
 * 
 * REGLA: Las páginas SOLO contienen hooks para lógica y componentes para UI
 */

import { useDashboard } from '@/hooks/useDashboard';
import { useAuth } from '@views/auth';
import { InputSection, ProcessingCard, ResultDisplay } from './dashboard/index';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Spinner } from '@/components/ui/Spinner';

export function DashboardPage() {
  // 1. Hooks para toda la lógica
  const { isAuthenticated, isLoading: isAuthLoading } = useAuth();
  const {
    currentStep,
    progress,
    error,
    result,
    isProcessing,
    processVideo,
    reset,
  } = useDashboard();

  // 2. Renderizado condicional basado en estado
  if (isAuthLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Spinner size="lg" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <EmptyState
        icon="🔐"
        title="Acceso Restringido"
        description="Inicia sesión para procesar videos y crear notas automáticamente."
        action={
          <Button asChild>
            <a href="/login">Iniciar sesión</a>
          </Button>
        }
      />
    );
  }

  // 3. Solo composición de componentes
  return (
    <div className="space-y-8">
      {currentStep === 'idle' && (
        <InputSection onSubmit={processVideo} isLoading={isProcessing} />
      )}

      {(isProcessing || currentStep === 'error') && (
        <ProcessingCard
          currentStep={currentStep}
          progress={progress}
          error={error}
          onRetry={reset}
        />
      )}

      {currentStep === 'error' && (
        <div className="flex justify-center">
          <Button variant="secondary" onClick={reset}>
            <svg
              className="w-5 h-5 mr-2"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
              />
            </svg>
            Intentar de nuevo
          </Button>
        </div>
      )}

      {currentStep === 'done' && result && (
        <ResultDisplay note={result} onReset={reset} />
      )}
    </div>
  );
}

export default DashboardPage;
