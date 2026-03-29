/**
 * JobsListPage - Componente de página para lista de jobs
 * 
 * REGLA: Las páginas SOLO contienen hooks para lógica y componentes para UI
 */

import { useState, useMemo, useEffect } from 'react';
import { navigate } from 'astro:transitions/client';
import { JOB_STATUS_CONFIG, JobCard, jobsService, type ProcessingJob, useJobs } from '@views/jobs';
import { useAuth } from '@views/auth';

// UI Components
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Skeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { Spinner } from '@/components/ui/Spinner';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { toast } from '@/components/ui/Sonner';
import { cn } from '@/lib/utils';

type JobStatusFilter = 'all' | 'ready' | 'pending' | 'failed';

export function JobsListPage() {
  // 1. Hooks para toda la lógica
  const { isAuthenticated, isLoading: isAuthLoading } = useAuth();
  const {
    jobs,
    stats,
    isLoading,
    error,
    hasActiveJobs,
    deleteJob,
    retryJob,
    stopAllJobs,
    fetchJobs,
    notionPages,
    notionPagesConnected,
    notionPagesLoading,
    notionPagesError,
    fetchNotionPages,
  } = useJobs();

  // 2. Estado local de UI
  const [filter, setFilter] = useState<JobStatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [jobToDeleteId, setJobToDeleteId] = useState<string | null>(null);
  const [isDeletingJob, setIsDeletingJob] = useState(false);
  const [isStopAllConfirmOpen, setIsStopAllConfirmOpen] = useState(false);
  const [isStoppingAll, setIsStoppingAll] = useState(false);
  const [selectedNotionCategories, setSelectedNotionCategories] = useState<string[]>([]);
  const [preparingNotionPageId, setPreparingNotionPageId] = useState<string | null>(null);
  const [notionPageToDeleteId, setNotionPageToDeleteId] = useState<string | null>(null);
  const [deletingNotionPageId, setDeletingNotionPageId] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // 3. Derived state
  const filteredAndSortedJobs = useMemo(() => {
    let result = jobs.filter((job) => job.status !== 'saved');

    // Filtrar por status
    if (filter !== 'all') {
      if (filter === 'pending') {
        result = result.filter((j) =>
          ['pending', 'downloading', 'transcribing', 'summarizing'].includes(j.status)
        );
      } else {
        result = result.filter((j) => j.status === filter);
      }
    }

    // Filtrar por búsqueda
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      result = result.filter(
        (j) =>
          j.video_title?.toLowerCase().includes(query) ||
          j.url.toLowerCase().includes(query)
      );
    }

    // Ordenar: ready primero, luego por fecha
    result.sort((a, b) => {
      if (a.status === 'ready' && b.status !== 'ready') return -1;
      if (a.status !== 'ready' && b.status === 'ready') return 1;
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });

    return result;
  }, [jobs, filter, searchQuery]);

  const notionCategories = useMemo(() => {
    const categorySet = new Set<string>();

    for (const page of notionPages) {
      for (const category of page.categories || []) {
        categorySet.add(category);
      }
    }

    return Array.from(categorySet).sort((a, b) => a.localeCompare(b));
  }, [notionPages]);

  const filteredNotionPages = useMemo(() => {
    if (selectedNotionCategories.length === 0) {
      return notionPages;
    }

    return notionPages.filter((page) => {
      const categories = page.categories || [];
      return selectedNotionCategories.some((category) => categories.includes(category));
    });
  }, [notionPages, selectedNotionCategories]);

  // 4. Handlers
  const handleDelete = (jobId: string) => {
    setJobToDeleteId(jobId);
  };

  const confirmDeleteJob = async () => {
    if (!jobToDeleteId) return;
    try {
      setIsDeletingJob(true);
      await deleteJob(jobToDeleteId);
      setJobToDeleteId(null);
    } catch (err) {
      console.error('Error eliminando job:', err);
      toast.error('No se pudo eliminar el job');
    } finally {
      setIsDeletingJob(false);
    }
  };

  const handleRetry = async (jobId: string) => {
    try {
      await retryJob(jobId);
    } catch (err) {
      console.error('Error reintentando job:', err);
    }
  };

  const handleStopAll = async () => {
    try {
      setIsStoppingAll(true);
      await stopAllJobs();
      setIsStopAllConfirmOpen(false);
    } catch (e) {
      toast.error('Error deteniendo jobs');
    } finally {
      setIsStoppingAll(false);
    }
  };

  const clearFilters = () => {
    setFilter('all');
    setSearchQuery('');
  };

  const toggleNotionCategory = (category: string) => {
    setSelectedNotionCategories((prev) =>
      prev.includes(category)
        ? prev.filter((item) => item !== category)
        : [...prev, category]
    );
  };

  const handleEditNotionPage = async (pageId: string, existingJobHref?: string) => {
    if (existingJobHref) {
      await navigate(existingJobHref);
      return;
    }

    try {
      setPreparingNotionPageId(pageId);
      const { jobHref } = await jobsService.getOrCreateNotionEditJob(pageId);
      await navigate(jobHref);
    } catch (err) {
      console.error('Error preparando editor para página de Notion:', err);
      toast.error('No se pudo abrir el editor para este archivo de Notion');
    } finally {
      setPreparingNotionPageId(null);
    }
  };

  const handleDeleteNotionPage = (pageId: string) => {
    setNotionPageToDeleteId(pageId);
  };

  const confirmDeleteNotionPage = async () => {
    if (!notionPageToDeleteId) return;
    try {
      setDeletingNotionPageId(notionPageToDeleteId);
      await jobsService.deleteNotionPage(notionPageToDeleteId);
      await fetchNotionPages();
      await fetchJobs();
      setNotionPageToDeleteId(null);
    } catch (err) {
      console.error('Error eliminando archivo de Notion:', err);
      toast.error('No se pudo eliminar este archivo de Notion');
    } finally {
      setDeletingNotionPageId(null);
    }
  };

  const jobToDelete = useMemo(
    () => (jobToDeleteId ? jobs.find((job) => job.id === jobToDeleteId) || null : null),
    [jobToDeleteId, jobs],
  );

  const notionPageToDelete = useMemo(
    () => (notionPageToDeleteId ? notionPages.find((page) => page.id === notionPageToDeleteId) || null : null),
    [notionPageToDeleteId, notionPages],
  );

  const formatNotionDate = (dateStr: string) => {
    const date = new Date(dateStr);
    if (Number.isNaN(date.getTime())) {
      return 'Fecha desconocida';
    }

    return date.toLocaleString('es-ES', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  // 5. Renderizado condicional basado en estado
  if (!mounted || isAuthLoading) {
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
        description="Inicia sesión con tu cuenta para gestionar tus tareas de procesamiento de video."
        action={
          <Button asChild>
            <a href="/login">Iniciar sesión ahora</a>
          </Button>
        }
      />
    );
  }

  if (isLoading && jobs.length === 0) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <Card key={i} className="animate-pulse">
            <div className="flex gap-4 p-4">
              <Skeleton className="w-40 h-24 rounded-lg" />
              <div className="flex-1 space-y-4 py-2">
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
                <div className="flex gap-2">
                  <Skeleton className="h-8 w-20" />
                  <Skeleton className="h-8 w-20" />
                </div>
              </div>
            </div>
          </Card>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <EmptyState
        icon="⚠️"
        title="Error de conexión"
        description={error}
        action={
          <Button variant="secondary" onClick={fetchJobs}>
            🔄 Intentar de nuevo
          </Button>
        }
      />
    );
  }

  // 6. Solo composición de componentes
  return (
    <div className="space-y-6">
      {/* Filtros */}
      <Card variant="glassDark" padding="sm">
        <CardContent className="p-4">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1">
              <Input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar por título o URL..."
                leftIcon={<span className="text-dark-500">🔍</span>}
                rightIcon={
                  searchQuery ? (
                    <button
                      onClick={() => setSearchQuery('')}
                      className="w-5 h-5 flex items-center justify-center rounded-full bg-dark-700 text-dark-400 hover:bg-dark-600 hover:text-white transition-colors text-xs"
                    >
                      ✕
                    </button>
                  ) : undefined
                }
              />
            </div>

            <div className="flex gap-2 flex-wrap">
              <FilterButton
                active={filter === 'all'}
                onClick={() => setFilter('all')}
                count={Math.max(stats.total - stats.saved, 0)}
              >
                Todos
              </FilterButton>
              <FilterButton
                active={filter === 'ready'}
                onClick={() => setFilter('ready')}
                icon="✅"
                count={stats.ready}
                variant="success"
              >
                Listos
              </FilterButton>
              <FilterButton
                active={filter === 'pending'}
                onClick={() => setFilter('pending')}
                icon="⏳"
                count={stats.pending + stats.processing}
                variant="warning"
              >
                En proceso
              </FilterButton>
              <FilterButton
                active={filter === 'failed'}
                onClick={() => setFilter('failed')}
                icon="❌"
                count={stats.failed}
                variant="destructive"
              >
                Fallidos
              </FilterButton>

              {hasActiveJobs && (
                <Button
                  variant="destructive"
                  size="sm"
                  className="ml-auto"
                  onClick={handleStopAll}
                  onClick={() => setIsStopAllConfirmOpen(true)}
                >
                  🛑 Stop All
                </Button>
              )}
            </div>
          </div>

          {(filter !== 'all' || searchQuery) && (
            <div className="flex items-center justify-between mt-4 pt-4 border-t border-dark-700/50">
              <p className="text-sm text-dark-400">
                <span className="text-dark-100 font-medium">
                  {filteredAndSortedJobs.length}
                </span>{' '}
                resultado{filteredAndSortedJobs.length !== 1 ? 's' : ''}
                {filter !== 'all' && (
                  <>
                    {' '}
                    en{' '}
                    <Badge variant="secondary" size="sm">
                      {JOB_STATUS_CONFIG[filter]?.label || filter}
                    </Badge>
                  </>
                )}
                {searchQuery && (
                  <>
                    {' '}
                    para "<span className="text-primary-400">{searchQuery}</span>"
                  </>
                )}
              </p>
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                ✕ Limpiar filtros
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Lista de Jobs */}
      {filteredAndSortedJobs.length === 0 ? (
        <EmptyState
          icon="📭"
          title="No se encontraron resultados"
          description={
            filter === 'all' && !searchQuery
              ? 'Todavía no has procesado ningún video. ¡Empieza ahora!'
              : searchQuery
                ? `No hay videos que coincidan con "${searchQuery}".`
                : `No tienes videos en estado "${filter !== 'all' ? JOB_STATUS_CONFIG[filter]?.label.toLowerCase() : ''
                }".`
          }
          action={
            filter !== 'all' || searchQuery ? (
              <Button variant="secondary" onClick={clearFilters}>
                Mostrar todos
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-3 md:gap-4">
          {filteredAndSortedJobs.map((job, index) => (
            <div
              key={job.id}
              className="animate-fade-in"
              style={{ animationDelay: `${index * 50}ms` }}
            >
              <JobCard
                job={job}
                onDelete={() => handleDelete(job.id)}
                onRetry={() => handleRetry(job.id)}
              />
            </div>
          ))}
        </div>
      )}

      <Card variant="glassDark" padding="sm">
        <CardContent className="p-0">
          <details className="group">
            <summary className="list-none cursor-pointer px-4 py-4 flex items-center justify-between border-b border-dark-700/50">
              <div className="flex items-center gap-3">
                <span className="text-lg">🗂️</span>
                <div>
                  <p className="text-sm font-semibold text-dark-100">Todos los archivos de Notion</p>
                  <p className="text-xs text-dark-400">
                    {notionPagesConnected
                      ? `${filteredNotionPages.length} de ${notionPages.length} archivo${notionPages.length !== 1 ? 's' : ''} disponibles`
                      : 'Conecta Notion para ver tus archivos'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={(event) => {
                    event.preventDefault();
                    void fetchNotionPages();
                  }}
                >
                  🔄 Actualizar
                </Button>
                <span className="text-dark-400 transition-transform group-open:rotate-180">⌄</span>
              </div>
            </summary>

            <div className="p-4 space-y-3">
              {notionPagesLoading ? (
                <div className="flex items-center gap-2 text-sm text-dark-300">
                  <Spinner size="sm" />
                  Cargando páginas de Notion...
                </div>
              ) : notionPagesError ? (
                <EmptyState
                  icon="⚠️"
                  title="No se pudieron cargar los archivos de Notion"
                  description={notionPagesError}
                  action={
                    <Button variant="secondary" size="sm" onClick={() => void fetchNotionPages()}>
                      Intentar de nuevo
                    </Button>
                  }
                />
              ) : !notionPagesConnected ? (
                <EmptyState
                  icon="📝"
                  title="Notion no está conectado"
                  description="Conecta tu integración en ajustes para listar todas tus páginas aquí."
                  action={
                    <Button asChild>
                      <a href="/settings">Ir a ajustes</a>
                    </Button>
                  }
                />
              ) : notionPages.length === 0 ? (
                <EmptyState
                  icon="📭"
                  title="No hay archivos en Notion"
                  description="Tu base de datos de Notion está vacía o todavía no tiene páginas compatibles."
                />
              ) : (
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-2 pb-2">
                    <button
                      onClick={() => setSelectedNotionCategories([])}
                      className={cn(
                        'px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors',
                        selectedNotionCategories.length === 0
                          ? 'bg-primary-500/20 text-primary-300 border-primary-500/40'
                          : 'bg-dark-800/50 text-dark-300 border-dark-700 hover:border-dark-600'
                      )}
                    >
                      Todas ({notionPages.length})
                    </button>
                    {notionCategories.map((category) => (
                      <button
                        key={category}
                        onClick={() => toggleNotionCategory(category)}
                        className={cn(
                          'px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors',
                          selectedNotionCategories.includes(category)
                            ? 'bg-accent-cyan/20 text-accent-cyan border-accent-cyan/40'
                            : 'bg-dark-800/50 text-dark-300 border-dark-700 hover:border-dark-600'
                        )}
                      >
                        {category}
                      </button>
                    ))}
                  </div>

                  {filteredNotionPages.map((page) => (
                    <div
                      key={page.id}
                      className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 rounded-xl border border-dark-700/60 bg-dark-900/40 px-3 py-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-dark-100 truncate">{page.title || 'Untitled'}</p>
                        <p className="text-xs text-dark-400">Última edición: {formatNotionDate(page.lastEdited)}</p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {((page.categories || []).length > 0 ? page.categories : ['Sin categoría']).map((category) => (
                            <Badge key={`${page.id}-${category}`} variant="secondary" size="sm">
                              {category}
                            </Badge>
                          ))}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          onClick={() => void handleEditNotionPage(page.id, page.jobHref)}
                          disabled={preparingNotionPageId === page.id || deletingNotionPageId === page.id}
                        >
                          {preparingNotionPageId === page.id ? 'Preparando...' : 'Editar'}
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => void handleDeleteNotionPage(page.id)}
                          disabled={deletingNotionPageId === page.id || preparingNotionPageId === page.id}
                        >
                          {deletingNotionPageId === page.id ? 'Eliminando...' : 'Eliminar'}
                        </Button>
                      </div>
                    </div>
                  ))}

                  {filteredNotionPages.length === 0 && (
                    <EmptyState
                      icon="🧩"
                      title="No hay archivos en esta categoría"
                      description="Prueba con otra categoría o vuelve al filtro de todas."
                      action={
                        <Button variant="secondary" size="sm" onClick={() => setSelectedNotionCategories([])}>
                          Ver todas
                        </Button>
                      }
                    />
                  )}
                </div>
              )}
            </div>
          </details>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={Boolean(jobToDeleteId)}
        title="Confirmar eliminación"
        description={jobToDelete?.video_title
          ? `Se eliminará el job \"${jobToDelete.video_title}\" de forma permanente.`
          : 'Se eliminará este job de forma permanente.'}
        confirmText="Eliminar"
        cancelText="Cancelar"
        icon="🗑️"
        destructive
        loading={isDeletingJob}
        onCancel={() => setJobToDeleteId(null)}
        onConfirm={confirmDeleteJob}
      />

      <ConfirmDialog
        open={isStopAllConfirmOpen}
        title="Detener todos los procesos"
        description="Se cancelarán todos los jobs en curso y pasarán a estado fallido."
        confirmText="Detener todo"
        cancelText="Mantener procesos"
        icon="🛑"
        destructive
        loading={isStoppingAll}
        onCancel={() => setIsStopAllConfirmOpen(false)}
        onConfirm={handleStopAll}
      />

      <ConfirmDialog
        open={Boolean(notionPageToDeleteId)}
        title="Eliminar archivo de Notion"
        description={notionPageToDelete?.title
          ? `Se archivará \"${notionPageToDelete.title}\" y se quitará de la aplicación.`
          : 'Este archivo se archivará y se quitará de la aplicación.'}
        confirmText="Eliminar"
        cancelText="Cancelar"
        icon="🗂️"
        destructive
        loading={Boolean(deletingNotionPageId)}
        onCancel={() => setNotionPageToDeleteId(null)}
        onConfirm={confirmDeleteNotionPage}
      />
    </div>
  );
}

// Componente auxiliar para botones de filtro
interface FilterButtonProps {
  active: boolean;
  onClick: () => void;
  icon?: string;
  count: number;
  variant?: 'default' | 'success' | 'warning' | 'info' | 'destructive';
  children: React.ReactNode;
}

function FilterButton({
  active,
  onClick,
  icon,
  count,
  variant = 'default',
  children,
}: FilterButtonProps) {
  const variantClasses = {
    default: active ? 'bg-primary-500/20 text-primary-400 border-primary-500/40' : '',
    success: active ? 'bg-green-500/20 text-green-400 border-green-500/40' : '',
    warning: active ? 'bg-amber-500/20 text-amber-400 border-amber-500/40' : '',
    info: active ? 'bg-accent-cyan/20 text-accent-cyan border-accent-cyan/40' : '',
    destructive: active ? 'bg-red-500/20 text-red-400 border-red-500/40' : '',
  };

  return (
    <button
      onClick={onClick}
      className={cn(
        'px-3 py-2 rounded-xl text-sm font-medium transition-all flex items-center gap-1.5',
        'border',
        active
          ? variantClasses[variant]
          : 'bg-dark-800/50 text-dark-400 border-dark-700 hover:border-dark-600'
      )}
    >
      {icon && <span>{icon}</span>}
      {children}
      <Badge variant="secondary" size="sm" className="ml-1">
        {count}
      </Badge>
    </button>
  );
}

export default JobsListPage;
