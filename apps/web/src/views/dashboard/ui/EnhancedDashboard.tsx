import { useState, useEffect } from 'react';
import { useAuth } from '@views/auth';
import { PromptInput, UrlInput, useJobs } from '@views/jobs';
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { fetchAiRuntimeState, type AiRuntimeState } from '@/lib/ai-runtime-state';

type CreationMode = 'youtube' | 'research';

/**
 * EnhancedDashboard Component - Refactored
 * Dashboard that queues videos for background processing
 * Follows AGENTS.md guidelines (Hooks > Stores > Services)
 */
export function EnhancedDashboard() {
  const [mounted, setMounted] = useState(false);
  const [success, setSuccess] = useState(false);
  const [successMode, setSuccessMode] = useState<CreationMode>('youtube');
  const [creationMode, setCreationMode] = useState<CreationMode>('youtube');
  const [customPrompt, setCustomPrompt] = useState('');
  const [researchTopic, setResearchTopic] = useState('');
  const [queuedWaitingQuota, setQueuedWaitingQuota] = useState(false);
  const [aiRuntime, setAiRuntime] = useState<AiRuntimeState | null>(null);
  const [isAiRuntimeLoading, setIsAiRuntimeLoading] = useState(false);

  const { isAuthenticated, isLoading: isAuthLoading } = useAuth();
  const {
    createJob,
    createResearchJob,
    stats,
    isLoading: isJobsLoading,
    error: jobsError,
    fetchJobs
  } = useJobs();

  // Mark as mounted on client to avoid hydration mismatch
  useEffect(() => {
    setMounted(true);
  }, []);

  // Sync stats when success changes
  useEffect(() => {
    if (success) {
      const timer = setTimeout(() => {
        setSuccess(false);
        window.location.href = '/jobs';
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [success]);

  useEffect(() => {
    if (!mounted || !isAuthenticated) {
      setAiRuntime(null);
      return;
    }

    let active = true;

    const refreshAiRuntime = async () => {
      setIsAiRuntimeLoading(true);
      try {
        const state = await fetchAiRuntimeState();
        if (active) {
          setAiRuntime(state);
        }
      } catch {
        if (active) {
          setAiRuntime(null);
        }
      } finally {
        if (active) {
          setIsAiRuntimeLoading(false);
        }
      }
    };

    const handleAiProviderUpdated = () => {
      void refreshAiRuntime();
    };

    void refreshAiRuntime();
    window.addEventListener('ai-provider-updated', handleAiProviderUpdated);

    return () => {
      active = false;
      window.removeEventListener('ai-provider-updated', handleAiProviderUpdated);
    };
  }, [mounted, isAuthenticated]);

  useEffect(() => {
    if (creationMode === 'research') {
      setCustomPrompt('');
    }
  }, [creationMode]);

  const isFreeQuotaBlocked = Boolean(aiRuntime?.isFreeQuotaExceeded);

  // Encolar video para procesamiento
  const submitQueuedJob = async (
    mode: CreationMode,
    creator: () => Promise<unknown>,
  ) => {
    try {
      setSuccess(false);
      const shouldQueueUntilQuota = Boolean(aiRuntime?.mode === 'free' && aiRuntime.isFreeQuotaExceeded);
      await creator();
      setQueuedWaitingQuota(shouldQueueUntilQuota);
      setSuccessMode(mode);
      setSuccess(true);
      setCustomPrompt('');
      if (mode === 'research') {
        setResearchTopic('');
      }
    } catch (err) {
      console.error('[EnhancedDashboard] Error creating job:', err);
    }
  };

  const handleSubmit = async (url: string) => {
    await submitQueuedJob('youtube', () => createJob(url, customPrompt));
  };

  const handleResearchSubmit = async () => {
    const topic = researchTopic.trim();
    if (!topic || isJobsLoading) {
      return;
    }

    await submitQueuedJob('research', () => createResearchJob(topic));
  };

  const isLoading = isAuthLoading || (mounted && isJobsLoading);

  // Si no está autenticado (solo mostrar después de verificar auth)
  if (mounted && !isAuthLoading && !isAuthenticated) {
    return (
      <Card className="p-8 text-center max-w-md mx-auto mt-10 shadow-xl border-dark-800">
        <span className="text-6xl mb-4 block">🔒</span>
        <h3 className="text-xl font-semibold text-dark-100 mb-2">
          Inicia sesión para continuar
        </h3>
        <p className="text-dark-400 mb-6 font-medium">
          Necesitas estar autenticado para procesar contenido y gestionar tus notas.
        </p>
        <Button asChild className="w-full shadow-lg shadow-primary-500/20">
          <a href="/login">
            Iniciar Sesión
          </a>
        </Button>
      </Card>
    );
  }

  // Loading state while checking auth
  if (!mounted || isAuthLoading) {
    return (
      <div className="space-y-6">
        <Card className="p-6 space-y-4 animate-pulse bg-dark-800/20">
          <div className="h-6 bg-dark-800 rounded w-1/3"></div>
          <div className="h-12 bg-dark-800 rounded"></div>
          <div className="h-24 bg-dark-800 rounded"></div>
        </Card>
      </div>
    );
  }

  const activeJobsCount = stats.pending + stats.processing + stats.ready;

  return (
    <div className="space-y-6 md:space-y-8">
      {/* Estadísticas rápidas */}
      {stats && stats.total > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-4 lg:gap-6">
          <a href="/jobs?filter=pending" className="group block">
            <Card className="p-3 md:p-4 hover:border-primary-500/30 transition-all cursor-pointer h-full hover:shadow-lg hover:shadow-primary-500/5 bg-dark-900/40">
              <div className="text-2xl font-bold text-dark-300 group-hover:text-primary-400 transition-colors">
                {stats.pending + stats.processing}
              </div>
              <div className="text-xs font-medium text-dark-500 uppercase tracking-wider">⏳ En proceso</div>
            </Card>
          </a>
          <a href="/jobs?filter=ready" className="group block">
            <Card className="p-3 md:p-4 hover:border-emerald-500/30 transition-all cursor-pointer h-full hover:shadow-lg hover:shadow-emerald-500/5 bg-dark-900/40">
              <div className="text-2xl font-bold text-emerald-400">{stats.ready}</div>
              <div className="text-xs font-medium text-dark-500 uppercase tracking-wider">✅ Listos</div>
            </Card>
          </a>
          <a href="/jobs?filter=saved" className="group block">
            <Card className="p-3 md:p-4 hover:border-cyan-500/30 transition-all cursor-pointer h-full hover:shadow-lg hover:shadow-cyan-500/5 bg-dark-900/40">
              <div className="text-2xl font-bold text-cyan-400">{stats.saved}</div>
              <div className="text-xs font-medium text-dark-500 uppercase tracking-wider">💾 Guardados</div>
            </Card>
          </a>
          <div className="group block">
            <Card className="p-3 md:p-4 hover:border-red-500/30 transition-all h-full bg-dark-900/40">
              <div className="text-2xl font-bold text-red-500">{stats.failed}</div>
              <div className="text-xs font-medium text-dark-500 uppercase tracking-wider">❌ Fallidos</div>
            </Card>
          </div>
        </div>
      )}

      {/* Formulario principal */}
      <Card className="p-6 md:p-8 space-y-8 bg-dark-900/60 border-dark-800 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-32 h-32 bg-primary-500/5 rounded-full blur-3xl -mr-16 -mt-16"></div>

        <h2 className="text-xl font-bold text-dark-100 flex items-center gap-3">
          <span className="w-10 h-10 rounded-xl bg-primary-500/10 flex items-center justify-center text-primary-400">📥</span>
          Procesar Nuevo Contenido
        </h2>

        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              onClick={() => setCreationMode('youtube')}
              disabled={isJobsLoading}
              className={`rounded-xl border px-4 py-3 text-sm font-bold transition-all ${
                creationMode === 'youtube'
                  ? 'border-primary-500/60 bg-primary-500/15 text-primary-200'
                  : 'border-dark-700 bg-dark-900/40 text-dark-300 hover:border-dark-600'
              } disabled:opacity-60 disabled:cursor-not-allowed`}
            >
              🎬 Resumen desde YouTube
            </button>
            <button
              onClick={() => setCreationMode('research')}
              disabled={isJobsLoading}
              className={`rounded-xl border px-4 py-3 text-sm font-bold transition-all ${
                creationMode === 'research'
                  ? 'border-primary-500/60 bg-primary-500/15 text-primary-200'
                  : 'border-dark-700 bg-dark-900/40 text-dark-300 hover:border-dark-600'
              } disabled:opacity-60 disabled:cursor-not-allowed`}
            >
              🔬 Resumen por investigacion
            </button>
          </div>

          {creationMode === 'youtube' ? (
            <UrlInput
              onSubmit={handleSubmit}
              isLoading={isJobsLoading}
              disabled={isJobsLoading}
            />
          ) : (
            <div className="space-y-3">
              <textarea
                value={researchTopic}
                onChange={(event) => setResearchTopic(event.target.value)}
                disabled={isJobsLoading}
                placeholder="Escribe el prompt completo de investigacion. Ejemplo: realiza una revision extensa sobre el impacto del entrenamiento de fuerza en adultos mayores, prioriza metaanalisis y ensayos controlados, compara hallazgos y cita referencias."
                className="w-full min-h-28 rounded-xl bg-dark-900 border border-dark-700 px-4 py-3 text-sm text-white placeholder:text-dark-500 focus:outline-none focus:border-primary-500 transition-all"
              />
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <Button
                  onClick={() => {
                    void handleResearchSubmit();
                  }}
                  disabled={isJobsLoading || researchTopic.trim().length < 8}
                  className="sm:w-auto w-full"
                >
                  {isJobsLoading ? 'Procesando...' : 'Investigar y resumir'}
                </Button>
                <p className="text-xs text-dark-500">
                  Esta caja funciona como prompt de investigacion. Usaremos multiples fuentes y priorizaremos papers y referencias historicas/documentales.
                </p>
              </div>
            </div>
          )}

          {creationMode === 'youtube' && (
            <PromptInput
              value={customPrompt}
              onChange={setCustomPrompt}
              disabled={isJobsLoading}
            />
          )}

          {isFreeQuotaBlocked && (
            <div className="p-4 bg-amber-500/10 border border-amber-500/20 rounded-xl text-amber-300 animate-in fade-in slide-in-from-top-2">
              <div className="flex items-center gap-2 font-bold mb-1">
                <span className="text-lg">⛔</span>
                Cuota diaria agotada (modo gratuito)
              </div>
              <p className="text-sm ml-7 text-amber-200/80">
                Puedes seguir guardando enlaces: se quedarán en cola y se procesarán automáticamente tras el reinicio diario o al cambiar a Gemini.
              </p>
            </div>
          )}

          {isAiRuntimeLoading && (
            <p className="text-xs text-dark-500">Comprobando disponibilidad de cuota...</p>
          )}
        </div>

        {/* Error */}
        {jobsError && (
          <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 animate-in fade-in slide-in-from-top-2">
            <div className="flex items-center gap-2 font-bold mb-1">
              <span className="text-lg">❌</span>
              Error al procesar link
            </div>
            <p className="text-sm ml-7 text-red-400/80">{jobsError}</p>
          </div>
        )}

        {/* Éxito */}
        {success && (
          <div className="p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-emerald-400 animate-in fade-in slide-in-from-top-2">
            <div className="flex items-center gap-3">
              <span className="text-2xl animate-bounce">🚀</span>
              <div>
                <p className="font-bold">
                  {queuedWaitingQuota
                    ? successMode === 'research'
                      ? '¡Investigacion guardada en cola!'
                      : '¡Video guardado en cola!'
                    : successMode === 'research'
                      ? '¡Investigacion encolada correctamente!'
                      : '¡Video encolado correctamente!'}
                </p>
                <p className="text-sm opacity-90">
                  {queuedWaitingQuota
                    ? 'No se procesará hasta que haya cuota o cambies a Gemini. Redirigiendo a tu cola...'
                    : 'Redirigiendo a tu cola de trabajo...'}
                </p>
              </div>
            </div>
          </div>
        )}
      </Card>

      {/* Info del flujo */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
        <Card className="p-4 md:p-6 bg-dark-900/40 border-dark-800">
          <h3 className="text-lg font-bold text-dark-100 mb-4 flex items-center gap-2">
            <span className="text-primary-400">🧠</span>
            ¿Qué sucede ahora?
          </h3>
          <ul className="space-y-4 text-dark-400 text-sm">
            <li className="flex gap-3">
              <span className="text-primary-500 font-bold">•</span>
              <p>
                {creationMode === 'research'
                  ? 'El sistema recopilará fuentes de investigación y documentación relevante para tu tema.'
                  : 'Nuestro worker validará el enlace y obtendrá la información del video.'}
              </p>
            </li>
            <li className="flex gap-3">
              <span className="text-primary-500 font-bold">•</span>
              <p>
                {creationMode === 'research'
                  ? 'La IA construirá un resumen con referencias, señalando evidencia y límites de la información.'
                  : 'Para YouTube, se recuperará la transcripción nativa directamente desde la plataforma.'}
              </p>
            </li>
            <li className="flex gap-3">
              <span className="text-primary-500 font-bold">•</span>
              <p>La IA generará un resumen estructurado y accionable con tu configuración actual.</p>
            </li>
          </ul>
        </Card>

        {/* CTA para ir a la cola si hay jobs activos */}
        {activeJobsCount > 0 ? (
          <a href="/jobs" className="group block h-full">
            <Card className="p-4 md:p-6 h-full bg-gradient-to-br from-primary-500/10 to-accent-cyan/10 hover:from-primary-500/15 hover:to-accent-cyan/15 border-primary-500/20 transition-all cursor-pointer shadow-xl relative overflow-hidden">
              <div className="flex flex-col h-full justify-between">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="text-3xl group-hover:scale-110 transition-transform">📋</span>
                    <span className="text-xs font-bold px-2 py-1 bg-primary-500/20 text-primary-300 rounded-full uppercase tracking-tighter">
                      En Curso
                    </span>
                  </div>
                  <p className="font-bold text-dark-100 text-lg mb-1">
                    Tienes {activeJobsCount} video{activeJobsCount !== 1 ? 's' : ''} pendientes
                  </p>
                  <p className="text-sm text-dark-400">
                    {stats.ready > 0 && `${stats.ready} listo${stats.ready !== 1 ? 's' : ''} para revisar. `}
                    {(stats.pending + stats.processing) > 0 && `Hay tareas procesándose en este momento.`}
                  </p>
                </div>
                <div className="mt-4 flex items-center gap-2 text-primary-400 font-bold text-sm">
                  Gestionar Cola <span className="group-hover:translate-x-1 transition-transform">→</span>
                </div>
              </div>
            </Card>
          </a>
        ) : (
          <Card className="p-4 md:p-6 border-dashed border-dark-700 bg-transparent flex flex-col items-center justify-center text-center opacity-60">
            <span className="text-3xl mb-2">✨</span>
            <p className="text-sm text-dark-400">No tienes tareas activas.</p>
            <p className="text-xs text-dark-500 mt-1">¡Añade un link para comenzar!</p>
          </Card>
        )}
      </div>
    </div>
  );
}
