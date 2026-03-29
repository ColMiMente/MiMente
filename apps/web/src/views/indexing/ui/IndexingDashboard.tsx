import { useState, useEffect } from "react";
import { API_URL } from "@/lib/config";
import { supabase } from "@/lib/supabase";
import { apiFetch, getAuthHeaders } from "@/lib/api-client";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Spinner } from "@/components/ui/Spinner";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/Tooltip";
import { cn } from "@/lib/utils";
import { getJobEditorPath } from "@views/jobs";

interface IndexingStats {
  totalPages: number;
  totalChunks: number;
  lastIndexedAt: string | null;
  categoriesIndexed: number;
}

interface IndexStatusResponse {
  success: boolean;
  stats?: IndexingStats;
  source?: {
    notionTotalPages: number;
  };
  sync?: {
    missingInSupabase: number;
    staleInSupabase: number;
    inSync: boolean;
  };
  pendingChanges?: PendingChanges;
  isReady?: boolean;
  config?: {
    embeddingsConfigured?: boolean;
    embeddingsOperational?: boolean;
  };
  pendingCalculated?: boolean;
}

interface PendingChanges {
  new: number;
  modified: number;
  deleted: number;
}

interface IndexedPage {
  id: string;
  notionPageId: string;
  title: string;
  categories: string[];
  chunksCount: number;
  indexedAt: string;
  jobId?: string;
  jobHref?: string;
}

interface IndexingResult {
  success: boolean;
  pagesIndexed: number;
  pagesDeleted: number;
  chunksCreated: number;
  errors: string[];
  duration: number;
}

export function IndexingDashboard() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [stats, setStats] = useState<IndexingStats | null>(null);
  const [pendingChanges, setPendingChanges] = useState<PendingChanges | null>(null);
  const [notionTotalPages, setNotionTotalPages] = useState(0);
  const [syncStatus, setSyncStatus] = useState<{ missingInSupabase: number; staleInSupabase: number; inSync: boolean } | null>(null);
  const [pages, setPages] = useState<IndexedPage[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isIndexing, setIsIndexing] = useState(false);
  const [indexingResult, setIndexingResult] = useState<IndexingResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [isConfigured, setIsConfigured] = useState(true);
  const [isCheckingPending, setIsCheckingPending] = useState(false);
  const [pageToDeleteId, setPageToDeleteId] = useState<string | null>(null);
  const [isDeletingPage, setIsDeletingPage] = useState(false);

  useEffect(() => {
    // Obtener sesión actual de Supabase
    const checkAuth = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (session?.user) {
        setIsAuthenticated(true);
        loadData();
      } else {
        setIsAuthenticated(false);
        setIsLoading(false);
      }
    };

    checkAuth();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (session?.user) {
        setIsAuthenticated(true);
        loadData();
      } else {
        setIsAuthenticated(false);
        setStats(null);
        setPages([]);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const fetchJsonWithTimeout = async <T,>(url: string, timeoutMs: number): Promise<T> => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    const authHeaders = await getAuthHeaders();

    try {
      const response = await fetch(url, { signal: controller.signal, headers: authHeaders });
      return (await response.json()) as T;
    } finally {
      clearTimeout(timeoutId);
    }
  };

  const isAbortError = (error: unknown) => error instanceof Error && error.name === "AbortError";

  const loadPendingChanges = async () => {
    if (!isAuthenticated) return;

    setIsCheckingPending(true);
    try {
      const pendingData = await fetchJsonWithTimeout<IndexStatusResponse>(
        `${API_URL}/index/status?includePending=true`,
        8000
      );

      if (pendingData.success && pendingData.pendingChanges) {
        setPendingChanges(pendingData.pendingChanges);
      }
    } catch (err) {
      if (!isAbortError(err)) {
        console.error("Error loading pending changes:", err);
      }
    } finally {
      setIsCheckingPending(false);
    }
  };

  const loadData = async () => {
    setIsLoading(true);
    setError(null);

    try {
      const [statusResult, pagesResult] = await Promise.allSettled([
        fetchJsonWithTimeout<IndexStatusResponse>(`${API_URL}/index/status`, 8000),
        fetchJsonWithTimeout<{ success: boolean; pages?: IndexedPage[] }>(`${API_URL}/index/pages`, 12000),
      ]);

      if (statusResult.status === "fulfilled") {
        const statusData = statusResult.value;
        if (statusData.success) {
          setStats(statusData.stats || null);
          setNotionTotalPages(statusData.source?.notionTotalPages || 0);
          setSyncStatus(statusData.sync || null);
          setPendingChanges(statusData.pendingChanges || { new: 0, modified: 0, deleted: 0 });
          setIsReady(Boolean(statusData.isReady));
          setIsConfigured(Boolean(statusData.config?.embeddingsConfigured));
        }
      } else {
        if (!isAbortError(statusResult.reason)) {
          console.error("Error loading indexing status:", statusResult.reason);
        }
      }

      if (pagesResult.status === "fulfilled") {
        const pagesData = pagesResult.value;
        if (pagesData.success) {
          setPages(pagesData.pages || []);
        }
      } else {
        if (!isAbortError(pagesResult.reason)) {
          console.error("Error loading indexed pages:", pagesResult.reason);
        }
      }

      void loadPendingChanges();
    } catch (err) {
      setError("Error conectando con el servidor");
      console.error("Error loading indexing data:", err);
    } finally {
      setIsLoading(false);
    }
  };

  const triggerIndexing = async (mode: "full" | "incremental") => {
    setIsIndexing(true);
    setIndexingResult(null);
    setError(null);

    try {
      const res = await apiFetch('/index/trigger', {
        method: "POST",
        body: JSON.stringify({ mode }),
      });

      const data = await res.json();

      if (data.success && data.result) {
        setIndexingResult(data.result);
        // Recargar datos
        await loadData();
      } else {
        setError(data.error || "Error durante la indexación");
      }
    } catch (err) {
      setError("Error conectando con el servidor");
      console.error("Error triggering indexing:", err);
    } finally {
      setIsIndexing(false);
    }
  };

  const deletePage = (pageId: string) => {
    setPageToDeleteId(pageId);
  };

  const confirmDeletePage = async () => {
    if (!pageToDeleteId) return;
    try {
      setIsDeletingPage(true);
      const res = await apiFetch(`/index/page/${pageToDeleteId}`, {
        method: "DELETE",
      });

      const data = await res.json();

      if (data.success) {
        setPages((previous) => previous.filter((page) => page.id !== pageToDeleteId));
        setPageToDeleteId(null);
      } else {
        setError(data.message || "Error eliminando página");
      }
    } catch (err) {
      setError("Error conectando con el servidor");
    } finally {
      setIsDeletingPage(false);
    }
  };

  const pageToDelete = pageToDeleteId ? pages.find((page) => page.id === pageToDeleteId) || null : null;

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return "Nunca";
    return new Date(dateStr).toLocaleString("es-ES", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-4 md:p-6 lg:p-8">
        <Spinner size="lg" />
        <span className="ml-3 text-dark-400">Cargando...</span>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <EmptyState
        icon="🔒"
        title="Inicia sesión para continuar"
        description="Necesitas estar autenticado para gestionar la indexación."
        action={
          <Button asChild>
            <a href="/login">Iniciar Sesión</a>
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-4 md:space-y-6">
      {!isConfigured && (
        <Card className="border-amber-500/30 bg-amber-500/5">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <span className="text-2xl">⚠️</span>
              <div>
                <p className="font-medium text-amber-400">Sistema de indexación no configurado</p>
                <p className="text-sm text-dark-400">
                  Añade <code className="bg-dark-700 px-1.5 py-0.5 rounded text-xs">COHERE_API_KEY</code> o <code className="bg-dark-700 px-1.5 py-0.5 rounded text-xs">OPENAI_API_KEY</code> a tu archivo .env
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {isCheckingPending && (
        <p className="text-sm text-dark-500">Detectando cambios de Notion en segundo plano...</p>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 md:gap-4 lg:gap-6">
        <StatCard label="Páginas en Notion" value={notionTotalPages} icon="📚" />
        <StatCard label="Páginas Indexadas" value={stats?.totalPages || 0} icon="📄" />
        <StatCard label="Chunks Vectoriales" value={stats?.totalChunks || 0} icon="🔢" />
        <StatCard label="Categorías" value={stats?.categoriesIndexed || 0} icon="📁" />
        <StatCard label="Última Sync" value={formatDate(stats?.lastIndexedAt || null)} icon="🕐" isDate />
      </div>

      {notionTotalPages > 0 && (stats?.totalPages || 0) === 0 && (
        <Card className="border-amber-500/30 bg-amber-500/5">
          <CardContent className="p-4">
            <p className="font-medium text-amber-400">Hay páginas en Notion sin indexar en Supabase</p>
            <p className="text-sm text-dark-400 mt-1">
              Se detectaron {notionTotalPages} páginas en Notion, pero no hay páginas indexadas todavía. Ejecuta "Re-indexar Todo" para sincronizar.
            </p>
          </CardContent>
        </Card>
      )}

      {syncStatus && (!syncStatus.inSync || syncStatus.missingInSupabase > 0 || syncStatus.staleInSupabase > 0) && (
        <Card className="border-primary-500/30 bg-primary-500/5">
          <CardContent className="p-4">
            <p className="font-medium text-primary-400">Estado de sincronización Notion-Supabase</p>
            <p className="text-sm text-dark-400 mt-1">
              Faltan {syncStatus.missingInSupabase} páginas en Supabase y hay {syncStatus.staleInSupabase} páginas obsoletas en el índice.
            </p>
          </CardContent>
        </Card>
      )}

      {pendingChanges && (pendingChanges.new > 0 || pendingChanges.modified > 0 || pendingChanges.deleted > 0) && (
        <Card className="border-primary-500/30 bg-primary-500/5">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium text-primary-400">Cambios pendientes detectados</p>
                <p className="text-sm text-dark-400">
                  <Badge variant="success" size="sm" className="mr-1">
                    {pendingChanges.new}
                  </Badge>{" "}
                  nuevas,{" "}
                  <Badge variant="warning" size="sm" className="mr-1">
                    {pendingChanges.modified}
                  </Badge>{" "}
                  modificadas,{" "}
                  <Badge variant="destructive" size="sm">
                    {pendingChanges.deleted}
                  </Badge>{" "}
                  eliminadas
                </p>
              </div>
              <Button onClick={() => triggerIndexing("incremental")} disabled={isIndexing || !isReady} size="sm">
                Sincronizar cambios
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="flex gap-4 flex-wrap">
        <Button onClick={() => triggerIndexing("full")} disabled={isIndexing || !isReady}>
          {isIndexing ? (
            <>
              <Spinner size="sm" className="mr-2" />
              Indexando...
            </>
          ) : (
            <>
              <span className="mr-2">🔄</span>
              Re-indexar Todo
            </>
          )}
        </Button>

        <Button onClick={() => triggerIndexing("incremental")} disabled={isIndexing || !isReady} variant="secondary">
          <span className="mr-2">⚡</span>
          Indexación Incremental
        </Button>

        <Button onClick={() => loadData()} disabled={isLoading} variant="ghost">
          <span className="mr-2">↻</span>
          Refrescar
        </Button>
      </div>

      {indexingResult && (
        <Card
          className={indexingResult.success ? "border-green-500/30 bg-green-500/5" : "border-red-500/30 bg-red-500/5"}
        >
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <span className="text-2xl">{indexingResult.success ? "✅" : "❌"}</span>
              <div>
                <p className={cn("font-medium", indexingResult.success ? "text-green-400" : "text-red-400")}>
                  {indexingResult.success ? "Indexación completada" : "Indexación con errores"}
                </p>
                <p className="text-sm text-dark-400">
                  {indexingResult.pagesIndexed} páginas indexadas, {indexingResult.pagesDeleted} eliminadas,{" "}
                  {indexingResult.chunksCreated} chunks en {(indexingResult.duration / 1000).toFixed(1)}s
                </p>
                {indexingResult.errors.length > 0 && (
                  <ul className="mt-2 text-sm text-red-400 space-y-1">
                    {indexingResult.errors.map((err, i) => (
                      <li key={i}>• {err}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {error && (
        <Card className="border-red-500/30 bg-red-500/5">
          <CardContent className="p-4">
            <p className="text-red-400">❌ {error}</p>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            Páginas Indexadas
            <Badge variant="secondary">{pages.length}</Badge>
          </CardTitle>
        </CardHeader>

        {pages.length === 0 ? (
          <CardContent>
            <EmptyState
              size="sm"
              icon="📭"
              title="No hay páginas indexadas"
              description='Haz clic en "Re-indexar Todo" para empezar'
            />
          </CardContent>
        ) : (
          <div className="divide-y divide-dark-700/50">
            {pages.map(page => (
              <div
                key={page.id}
                className="p-4 flex items-center justify-between hover:bg-dark-800/30 transition-colors"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-medium text-dark-200 truncate">{page.title}</p>
                    {page.categories.map(cat => (
                      <Badge key={cat} variant="secondary" size="sm">
                        {cat}
                      </Badge>
                    ))}
                  </div>
                  <div className="flex items-center gap-3 mt-1 text-sm text-dark-500">
                    <span>{page.chunksCount} chunks</span>
                    <span>•</span>
                    <span>{formatDate(page.indexedAt)}</span>
                  </div>
                </div>
                <TooltipProvider>
                  <div className="flex items-center gap-1">
                    <Tooltip>
                      <TooltipTrigger asChild>
                        {page.jobId ? (
                          <Button variant="ghost" size="sm" asChild>
                            <a href={page.jobHref || getJobEditorPath(page.jobId)}>✏️</a>
                          </Button>
                        ) : (
                          <Button variant="ghost" size="sm" disabled>
                            ✏️
                          </Button>
                        )}
                      </TooltipTrigger>
                      <TooltipContent>{page.jobId ? 'Abrir editor del job' : 'No se encontró un job para esta página'}</TooltipContent>
                    </Tooltip>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => deletePage(page.id)}
                          className="hover:text-red-400"
                        >
                          🗑️
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>Eliminar del índice</TooltipContent>
                    </Tooltip>
                  </div>
                </TooltipProvider>
              </div>
            ))}
          </div>
        )}
      </Card>

      <ConfirmDialog
        open={Boolean(pageToDeleteId)}
        title="Eliminar página indexada"
        description={pageToDelete?.title
          ? `Se eliminará \"${pageToDelete.title}\" del índice semántico.`
          : "Se eliminará esta página del índice semántico."}
        confirmText="Eliminar"
        cancelText="Cancelar"
        icon="🗑️"
        destructive
        loading={isDeletingPage}
        onCancel={() => setPageToDeleteId(null)}
        onConfirm={confirmDeletePage}
      />
    </div>
  );
}

function StatCard({
  label,
  value,
  icon,
  isDate = false,
}: {
  label: string;
  value: number | string;
  icon: string;
  isDate?: boolean;
}) {
  return (
    <Card variant="elevated" padding="sm" className="animate-fade-in">
      <CardContent className="p-3 md:p-4">
        <div className="flex items-center gap-3">
          <span className="text-2xl">{icon}</span>
          <div>
            <p className="text-xs text-dark-400 uppercase tracking-wider">{label}</p>
            <p className={cn("font-bold text-dark-100", isDate ? "text-sm" : "text-xl")}>{value}</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
