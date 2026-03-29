import React, { useState, useEffect, useMemo } from "react";
import { navigate } from 'astro:transitions/client';
import { useAuth } from "@views/auth";
import { JOB_STATUS_CONFIG, useJobs, type JobStatus, type ProcessingJob } from "@views/jobs";
import { JobCard } from "./JobCard";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { Spinner } from "@/components/ui/Spinner";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { toast } from "@/components/ui/Sonner";
import { cn } from "@/lib/utils";

interface JobsListProps {
  onJobSelect?: (jobId: string) => void;
}

export function JobsList({ onJobSelect }: JobsListProps) {
  const { isAuthenticated, isLoading: isAuthLoading, userId } = useAuth();
  const [filter, setFilter] = useState<JobStatus | "all">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [jobToDeleteId, setJobToDeleteId] = useState<string | null>(null);
  const [isDeletingJob, setIsDeletingJob] = useState(false);
  const [isStopAllConfirmOpen, setIsStopAllConfirmOpen] = useState(false);
  const [isStoppingAll, setIsStoppingAll] = useState(false);

  const { jobs, stats, isLoading, error, deleteJob, retryJob, stopAllJobs, fetchJobs } = useJobs();

  const filteredAndSortedJobs = useMemo(() => {
    let result = [...jobs];

    if (filter !== "all") {
      result = result.filter(j => j.status === filter);
    }

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      result = result.filter(j => j.video_title?.toLowerCase().includes(query) || j.url.toLowerCase().includes(query));
    }

    result.sort((a, b) => {
      if (a.status === "ready" && b.status !== "ready") return -1;
      if (a.status !== "ready" && b.status === "ready") return 1;
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });

    return result;
  }, [jobs, filter, searchQuery]);

  const handleView = (jobId: string) => {
    if (onJobSelect) {
      onJobSelect(jobId);
    } else {
      void navigate(`/jobs/${jobId}`);
    }
  };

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
      console.error("Error eliminando job:", err);
      toast.error("No se pudo eliminar el job");
    } finally {
      setIsDeletingJob(false);
    }
  };

  const handleRetry = async (jobId: string) => {
    try {
      await retryJob(jobId);
    } catch (err) {
      console.error("Error reintentando job:", err);
    }
  };

  const handleStopAll = async () => {
    try {
      setIsStoppingAll(true);
      await stopAllJobs();
      setIsStopAllConfirmOpen(false);
    } catch (e) {
      toast.error("Error deteniendo jobs");
    } finally {
      setIsStoppingAll(false);
    }
  };

  const jobToDelete = useMemo(
    () => (jobToDeleteId ? jobs.find((job) => job.id === jobToDeleteId) || null : null),
    [jobToDeleteId, jobs],
  );

  const clearFilters = () => {
    setFilter("all");
    setSearchQuery("");
  };

  if (isAuthLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Spinner size="lg" />
      </div>
    );
  }

  if (!isAuthenticated || !userId) {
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
        {[1, 2, 3].map(i => (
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

  const hasActiveJobs = jobs.some(j => ["pending", "downloading", "transcribing", "summarizing"].includes(j.status));

  return (
    <div className="space-y-6">
      <Card variant="glassDark" padding="sm">
        <CardContent className="p-4">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1">
              <Input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Buscar por título o URL..."
                leftIcon={<span className="text-dark-500">🔍</span>}
                rightIcon={
                  searchQuery ? (
                    <button
                      onClick={() => setSearchQuery("")}
                      className="w-5 h-5 flex items-center justify-center rounded-full bg-dark-700 text-dark-400 hover:bg-dark-600 hover:text-white transition-colors text-xs"
                    >
                      ✕
                    </button>
                  ) : undefined
                }
              />
            </div>

            <div className="flex gap-2 flex-wrap">
              <FilterButton active={filter === "all"} onClick={() => setFilter("all")} count={stats.total}>
                Todos
              </FilterButton>
              <FilterButton
                active={filter === "ready"}
                onClick={() => setFilter("ready")}
                icon="✅"
                count={stats.ready}
                variant="success"
              >
                Listos
              </FilterButton>
              <FilterButton
                active={filter === "pending"}
                onClick={() => setFilter("pending")}
                icon="⏳"
                count={stats.pending + stats.processing}
                variant="warning"
              >
                En proceso
              </FilterButton>
              <FilterButton
                active={filter === "saved"}
                onClick={() => setFilter("saved")}
                icon="💾"
                count={stats.saved}
                variant="info"
              >
                Guardados
              </FilterButton>
              <FilterButton
                active={filter === "failed"}
                onClick={() => setFilter("failed")}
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
                  onClick={() => setIsStopAllConfirmOpen(true)}
                >
                  🛑 Stop All
                </Button>
              )}
            </div>
          </div>

          {(filter !== "all" || searchQuery) && (
            <div className="flex items-center justify-between mt-4 pt-4 border-t border-dark-700/50">
              <p className="text-sm text-dark-400">
                <span className="text-dark-100 font-medium">{filteredAndSortedJobs.length}</span> resultado
                {filteredAndSortedJobs.length !== 1 ? "s" : ""}
                {filter !== "all" && (
                  <>
                    {" "}
                    en{" "}
                    <Badge variant="secondary" size="sm">
                      {JOB_STATUS_CONFIG[filter]?.label}
                    </Badge>
                  </>
                )}
                {searchQuery && (
                  <>
                    {" "}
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

      {filteredAndSortedJobs.length === 0 ? (
        <EmptyState
          icon="📭"
          title="No se encontraron resultados"
          description={
            filter === "all" && !searchQuery
              ? "Todavía no has procesado ningún video. ¡Empieza ahora!"
              : searchQuery
                ? `No hay videos que coincidan con "${searchQuery}".`
                : `No tienes videos en estado "${filter !== "all" ? JOB_STATUS_CONFIG[filter]?.label.toLowerCase() : ""}".`
          }
          action={
            filter !== "all" || searchQuery ? (
              <Button variant="secondary" onClick={clearFilters}>
                Mostrar todos
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-3 md:gap-4">
          {filteredAndSortedJobs.map((job, index) => (
            <div key={job.id} className="animate-fade-in" style={{ animationDelay: `${index * 50}ms` }}>
              <JobCard
                job={job}
                onView={() => handleView(job.id)}
                onDelete={() => handleDelete(job.id)}
                onRetry={() => handleRetry(job.id)}
              />
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(jobToDeleteId)}
        title="Confirmar eliminación"
        description={jobToDelete?.video_title
          ? `Se eliminará el job \"${jobToDelete.video_title}\" de forma permanente.`
          : "Se eliminará este job de forma permanente."}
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
    </div>
  );
}

interface FilterButtonProps {
  active: boolean;
  onClick: () => void;
  icon?: string;
  count: number;
  variant?: "default" | "success" | "warning" | "info" | "destructive";
  children: React.ReactNode;
}

function FilterButton({ active, onClick, icon, count, variant = "default", children }: FilterButtonProps) {
  const variantClasses = {
    default: active ? "bg-primary-500/20 text-primary-400 border-primary-500/40" : "",
    success: active ? "bg-green-500/20 text-green-400 border-green-500/40" : "",
    warning: active ? "bg-amber-500/20 text-amber-400 border-amber-500/40" : "",
    info: active ? "bg-accent-cyan/20 text-accent-cyan border-accent-cyan/40" : "",
    destructive: active ? "bg-red-500/20 text-red-400 border-red-500/40" : "",
  };

  return (
    <button
      onClick={onClick}
      className={cn(
        "px-3 py-2 rounded-xl text-sm font-medium transition-all flex items-center gap-1.5",
        "border",
        active ? variantClasses[variant] : "bg-dark-800/50 text-dark-400 border-dark-700 hover:border-dark-600",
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

export default JobsList;
