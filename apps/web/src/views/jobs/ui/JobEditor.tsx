/**
 * JobEditor Component - Fase 11 Updated
 * Editor para revisar, editar y guardar un job procesado
 */

import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { navigate } from 'astro:transitions/client';
import { apiFetch } from '@/lib/api-client';
import { fetchAiRuntimeState, type AiRuntimeState } from '@/lib/ai-runtime-state';
import { useAuth } from '@views/auth';
import { CategorySelector, categoriesService } from '@views/categories';
import { AiProviderCard } from '@views/dashboard';
import { JOB_STATUS_CONFIG, type ProcessingJob } from '@views/jobs';
import { Button } from '@/components/ui/Button';
import { BlockNoteView } from "@blocknote/mantine";
import { useCreateBlockNote } from "@blocknote/react";
import "@blocknote/mantine/style.css";
import { getJobEditorPath, getJobViewTransitionNames } from '../lib/jobViewTransition';
import { formatJobProcessingError } from '../lib/formatJobProcessingError';

interface JobEditorProps {
  jobId: string;
}

interface Category {
  id: string;
  name: string;
  parent_id: string | null;
}

interface JobEditorData {
  source: 'job' | 'notion';
  title: string;
  markdown: string;
  categoryNames: string[];
  tags: string[];
  notionPageId: string | null;
}

interface JobEditorResponse {
  success: boolean;
  job?: ProcessingJob;
  editorData?: JobEditorData;
  message?: string;
  error?: string;
  details?: {
    limit?: number;
    used?: number;
    remaining?: number;
    resetAt?: string;
  };
}

async function copyTextToClipboard(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }

  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'absolute';
  textarea.style.left = '-9999px';
  document.body.appendChild(textarea);
  textarea.select();

  const copied = document.execCommand('copy');
  document.body.removeChild(textarea);

  if (!copied) {
    throw new Error('No se pudo copiar al portapapeles');
  }
}

export function JobEditor({ jobId }: JobEditorProps) {
  const { isAuthenticated } = useAuth();
  const [job, setJob] = useState<ProcessingJob | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Estados editables
  const [title, setTitle] = useState('');
  const [selectedCategories, setSelectedCategories] = useState<Category[]>([]);

  // Estados de UI
  const [isSaving, setIsSaving] = useState(false);
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [draftSaved, setDraftSaved] = useState(false);
  const [showIndexModal, setShowIndexModal] = useState(false);
  const [notionPageId, setNotionPageId] = useState<string | null>(null);
  const [isIndexing, setIsIndexing] = useState(false);
  const [editorSource, setEditorSource] = useState<'job' | 'notion'>('job');
  const [editorTags, setEditorTags] = useState<string[]>([]);
  const [initialCategoryNames, setInitialCategoryNames] = useState<string[]>([]);
  const [isCopyingTranscript, setIsCopyingTranscript] = useState(false);
  const [copyTranscriptMessage, setCopyTranscriptMessage] = useState<string | null>(null);
  const [copyTranscriptTone, setCopyTranscriptTone] = useState<'success' | 'error'>('success');
  const [isResummarizing, setIsResummarizing] = useState(false);
  const [resummarizeInstruction, setResummarizeInstruction] = useState('');
  const [resummarizeMessage, setResummarizeMessage] = useState<string | null>(null);
  const [resummarizeTone, setResummarizeTone] = useState<'success' | 'error'>('success');
  const [tagApplyMessage, setTagApplyMessage] = useState<string | null>(null);
  const [tagApplyTone, setTagApplyTone] = useState<'success' | 'error'>('success');
  const [applyingTagName, setApplyingTagName] = useState<string | null>(null);
  const [aiRuntime, setAiRuntime] = useState<AiRuntimeState | null>(null);
  const [isLoadingAiRuntime, setIsLoadingAiRuntime] = useState(false);

  // Categorías disponibles
  const [availableCategories, setAvailableCategories] = useState<Category[]>([]);

  // BlockNote Editor
  const editor = useCreateBlockNote();
  const hasBootstrappedEditorRef = useRef(false);
  const hasLoadedJobRef = useRef(false);

  const replaceEditorMarkdown = useCallback(async (markdown: string) => {
    const blocks = await editor.tryParseMarkdownToBlocks(markdown || '');
    editor.replaceBlocks(editor.document, blocks);
  }, [editor]);

  const loadEditorMarkdown = useCallback(async (markdown: string) => {
    if (hasBootstrappedEditorRef.current) {
      return;
    }

    await replaceEditorMarkdown(markdown);
    hasBootstrappedEditorRef.current = true;
  }, [replaceEditorMarkdown]);

  // 2. Cargar datos del Job (solo cuando tenemos el userId)
  const fetchJob = useCallback(async () => {
    if (!isAuthenticated) return;

    try {
      if (!hasLoadedJobRef.current) {
        setIsLoading(true);
      }

      setError(null);
      const response = await apiFetch(`/jobs/${jobId}`);
      const data: JobEditorResponse = await response.json();

      if (data.success && data.job) {
        const nextEditorData = data.editorData ?? {
          source: 'job',
          title: data.job.video_title || 'Sin título',
          markdown: data.job.summary_markdown || '',
          categoryNames: data.job.draft_categories || [],
          tags: data.job.ai_tags || [],
          notionPageId: data.job.notion_page_id || null,
        };

        setJob(data.job);
        setEditorSource(nextEditorData.source);
        setTitle(nextEditorData.title || 'Sin título');
        setEditorTags(nextEditorData.tags || []);
        setInitialCategoryNames(nextEditorData.categoryNames || []);
        setNotionPageId(nextEditorData.notionPageId || data.job.notion_page_id || null);
        await loadEditorMarkdown(nextEditorData.markdown || '');
        hasLoadedJobRef.current = true;
      } else {
        setError(data.error || 'Job no encontrado');
      }
    } catch (err) {
      setError('Error cargando job');
    } finally {
      setIsLoading(false);
    }
  }, [jobId, loadEditorMarkdown, isAuthenticated]);

  useEffect(() => {
    hasBootstrappedEditorRef.current = false;
    hasLoadedJobRef.current = false;
    setSelectedCategories([]);
    setAvailableCategories([]);
    setInitialCategoryNames([]);
    setEditorSource('job');
    setEditorTags([]);
    setNotionPageId(null);
    setSaveError(null);
    setDraftSaved(false);
    setShowIndexModal(false);
    setIsCopyingTranscript(false);
    setCopyTranscriptMessage(null);
    setCopyTranscriptTone('success');
    setIsResummarizing(false);
    setResummarizeInstruction('');
    setResummarizeMessage(null);
    setResummarizeTone('success');
    setTagApplyMessage(null);
    setTagApplyTone('success');
    setApplyingTagName(null);
    setTitle('');
    setJob(null);
    setError(null);
    setIsLoading(true);
  }, [jobId]);

  useEffect(() => {
    fetchJob();
  }, [fetchJob]);

  useEffect(() => {
    if (!isAuthenticated) {
      setAiRuntime(null);
      return;
    }

    let active = true;

    const refreshAiRuntime = async () => {
      setIsLoadingAiRuntime(true);
      try {
        const runtime = await fetchAiRuntimeState();
        if (active) {
          setAiRuntime(runtime);
        }
      } catch {
        if (active) {
          setAiRuntime(null);
        }
      } finally {
        if (active) {
          setIsLoadingAiRuntime(false);
        }
      }
    };

    const handleProviderUpdated = () => {
      void refreshAiRuntime();
    };

    void refreshAiRuntime();
    window.addEventListener('ai-provider-updated', handleProviderUpdated);

    return () => {
      active = false;
      window.removeEventListener('ai-provider-updated', handleProviderUpdated);
    };
  }, [isAuthenticated]);

  // 3. Cargar categorías usando el helper de Supabase
  useEffect(() => {
    const fetchCategories = async () => {
      if (!isAuthenticated) return;
      try {
        const cats = await categoriesService.getAll();
        setAvailableCategories(cats);
      } catch (err) {
        console.error('Error cargando categorías:', err);
      }
    };

    fetchCategories();
  }, [isAuthenticated]);

  // Cargar categorías del borrador cuando se cargan las categorías disponibles Y el job
  useEffect(() => {
    // Solo ejecutar si tenemos el job, las categorías disponibles, y aún no hemos seleccionado nada
    if (availableCategories.length === 0 || initialCategoryNames.length === 0 || selectedCategories.length > 0) return;

    const matchedCats = availableCategories.filter((category) =>
      initialCategoryNames.includes(category.name)
    );

    if (matchedCats.length > 0) {
      setSelectedCategories(matchedCats);
    }
  }, [availableCategories, initialCategoryNames, selectedCategories.length]);

  // Guardar borrador (sin enviar a Notion)
  const handleSaveDraft = async () => {
    if (!job || !isAuthenticated || editorSource === 'notion') return;

    setIsSavingDraft(true);
    setSaveError(null);
    setDraftSaved(false);

    try {
      const markdown = await editor.blocksToMarkdownLossy(editor.document);
      const categoryNames = selectedCategories.map(c => c.name);

      const response = await apiFetch(`/jobs/${jobId}/draft`, {
        method: 'PATCH',
        body: JSON.stringify({
          title,
          markdown,
          categoryNames,
        })
      });

      const data = await response.json();

      if (data.success) {
        setDraftSaved(true);
        // Actualizar el job local con los nuevos datos
        setJob(data.job);
        // Quitar mensaje después de 3 segundos
        setTimeout(() => setDraftSaved(false), 3000);
      } else {
        setSaveError(data.error || 'Error guardando borrador');
      }
    } catch (err) {
      setSaveError('Error de conexión');
    } finally {
      setIsSavingDraft(false);
    }
  };

  // Guardar en Notion
  const handleSave = async () => {
    if (!job || !isAuthenticated) return;

    setIsSaving(true);
    setSaveError(null);

    try {
      // Exportar contenido a markdown
      const markdown = await editor.blocksToMarkdownLossy(editor.document);

      const categoryNames = selectedCategories.map(c => c.name);

      const response = await apiFetch(`/jobs/${jobId}/save`, {
        method: 'POST',
        body: JSON.stringify({
          title,
          markdown,
          tags: editorTags,
          categoryNames,
        })
      });

      const data = await response.json();

      if (data.success) {
        setNotionPageId(data.notionPageId || job.notion_page_id || null);
        setJob((currentJob) => currentJob ? {
          ...currentJob,
          video_title: title,
          summary_markdown: markdown,
          draft_categories: categoryNames,
        } : currentJob);
        setShowIndexModal(true);
      } else {
        setSaveError(data.error || 'Error guardando en Notion');
      }
    } catch (err) {
      setSaveError('Error de conexión');
    } finally {
      setIsSaving(false);
    }
  };

  // Indexar
  const handleIndex = async () => {
    if (!notionPageId || !isAuthenticated) return;

    setIsIndexing(true);

    try {
      const response = await apiFetch(`/index/page/${notionPageId}/queue`, {
        method: 'POST',
        body: JSON.stringify({})
      });

      const data = await response.json();

      if (data.success) {
        setShowIndexModal(false);
        await navigate('/jobs');
      } else {
        setSaveError(data.error || 'Error iniciando la indexacion');
      }
    } catch (err) {
      setSaveError('Error iniciando la indexacion');
    } finally {
      setIsIndexing(false);
    }
  };

  const handleCopyTranscript = async () => {
    if (!job?.transcription) return;

    setIsCopyingTranscript(true);
    setCopyTranscriptMessage(null);

    try {
      await copyTextToClipboard(job.transcription);
      setCopyTranscriptTone('success');
      setCopyTranscriptMessage('✅ Transcripción copiada al portapapeles');
      setTimeout(() => setCopyTranscriptMessage(null), 2500);
    } catch {
      setCopyTranscriptTone('error');
      setCopyTranscriptMessage('❌ No se pudo copiar la transcripción');
    } finally {
      setIsCopyingTranscript(false);
    }
  };

  const handleResummarize = async () => {
    if (!job || !isAuthenticated) return;
    if (aiRuntime?.isFreeQuotaExceeded) {
      setResummarizeTone('error');
      setResummarizeMessage('No tienes cuota disponible. Cambia a Gemini o espera al reinicio diario.');
      return;
    }

    setIsResummarizing(true);
    setResummarizeMessage(null);
    setSaveError(null);

    try {
      const response = await apiFetch(`/jobs/${jobId}/resummarize`, {
        method: 'POST',
        body: JSON.stringify({
          instruction: resummarizeInstruction.trim() || undefined,
        }),
      });

      const data: JobEditorResponse = await response.json();

      if (!data.success || !data.job) {
        setResummarizeTone('error');
        if (response.status === 429 && data.details) {
          const resetText = data.details.resetAt
            ? new Date(data.details.resetAt).toLocaleString('es-ES', {
                day: '2-digit',
                month: '2-digit',
                hour: '2-digit',
                minute: '2-digit',
              })
            : 'la próxima ventana';
          setResummarizeMessage(
            `Límite diario alcanzado (${data.details.used}/${data.details.limit}). Se reinicia: ${resetText}`
          );
        } else {
          setResummarizeMessage(data.error || 'Error regenerando el resumen');
        }
        return;
      }

      setJob(data.job);
      setEditorTags(data.job.ai_tags || []);
      await replaceEditorMarkdown(data.job.summary_markdown || '');
      setResummarizeTone('success');
      setResummarizeMessage(data.message || '✅ Resumen actualizado');
      setTimeout(() => setResummarizeMessage(null), 3000);
    } catch {
      setResummarizeTone('error');
      setResummarizeMessage('Error de conexión al regenerar el resumen');
    } finally {
      setIsResummarizing(false);
      try {
        const runtime = await fetchAiRuntimeState();
        setAiRuntime(runtime);
      } catch {
      }
    }
  };

  const hasTranscription = Boolean(job?.transcription?.trim());
  const isResummarizeBlocked = Boolean(aiRuntime?.isFreeQuotaExceeded);

  const suggestedTags = useMemo(() => {
    return (editorTags || [])
      .map(tag => tag.trim())
      .filter(tag => tag.length > 0);
  }, [editorTags]);

  const normalizeCategoryName = (value: string) =>
    value
      .replace(/^#+/, '')
      .replace(/`/g, '')
      .trim()
      .replace(/\s+/g, ' ');

  const findCategoryByName = useCallback((name: string, categories: Category[]) => {
    const normalized = normalizeCategoryName(name).toLowerCase();
    return categories.find((category) => normalizeCategoryName(category.name).toLowerCase() === normalized);
  }, []);

  const handleApplySuggestedTag = async (tag: string) => {
    const normalizedTag = normalizeCategoryName(tag);
    if (!normalizedTag) {
      return;
    }

    setTagApplyMessage(null);
    setApplyingTagName(tag);

    try {
      let targetCategory = findCategoryByName(normalizedTag, availableCategories);

      if (!targetCategory) {
        targetCategory = await categoriesService.create(normalizedTag);
        setAvailableCategories((previous) => {
          const exists = previous.some((category) => category.id === targetCategory!.id);
          return exists ? previous : [...previous, targetCategory!];
        });
      }

      const alreadySelected = selectedCategories.some((category) => category.id === targetCategory.id);
      if (!alreadySelected) {
        setSelectedCategories((previous) => [...previous, targetCategory!]);
      }

      setTagApplyTone('success');
      setTagApplyMessage(`Categoria aplicada: ${targetCategory.name}`);
    } catch (err) {
      const duplicateCategory = findCategoryByName(normalizedTag, availableCategories);
      if (duplicateCategory) {
        const alreadySelected = selectedCategories.some((category) => category.id === duplicateCategory.id);
        if (!alreadySelected) {
          setSelectedCategories((previous) => [...previous, duplicateCategory]);
        }
        setTagApplyTone('success');
        setTagApplyMessage(`Categoria aplicada: ${duplicateCategory.name}`);
      } else {
        setTagApplyTone('error');
        setTagApplyMessage(err instanceof Error ? err.message : 'No se pudo aplicar la categoria');
      }
    } finally {
      setApplyingTagName(null);
      setTimeout(() => setTagApplyMessage(null), 3000);
    }
  };

  // 4. Estados de error/no autenticado
  if (!isAuthenticated && !isLoading) {
    return (
      <div className="card text-center py-12 bg-dark-900/50 border-dark-800">
        <span className="text-5xl mb-6 block">🔐</span>
        <h3 className="text-xl font-bold text-white mb-2">Acceso Restringido</h3>
        <p className="text-gray-400 mb-8 max-w-sm mx-auto">Debes iniciar sesión para editar este contenido.</p>
        <Button asChild size="lg">
          <a href="/login"><span>Iniciar sesión</span></a>
        </Button>
      </div>
    );
  }

  // Loading
  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-32 bg-dark-800 rounded-2xl" />
        <div className="h-[500px] bg-dark-800 rounded-2xl" />
      </div>
    );
  }

  // Error
  if (error || !job) {
    return (
      <div className="card border-red-500/30 bg-red-500/5 text-center py-12">
        <span className="text-5xl mb-6 block">⚠️</span>
        <h3 className="text-xl font-bold text-white mb-2">Error de carga</h3>
        <p className="text-red-400 mb-8">{error || 'Job no encontrado'}</p>
        <Button variant="secondary" size="lg" asChild>
          <a href="/jobs"><span>← Volver a la cola</span></a>
        </Button>
      </div>
    );
  }

  const isNotionEditor = editorSource === 'notion';
  const canEditSavedJob = job.status === 'saved' && isNotionEditor && !!job.notion_page_id;
  const transitionNames = getJobViewTransitionNames(job.id);
  const sourceLabel = (() => {
    const prefix = 'research://topic/';
    if (!job.url.startsWith(prefix)) {
      return job.url;
    }

    try {
      const topic = decodeURIComponent(job.url.slice(prefix.length));
      return `Tema de investigacion: ${topic}`;
    } catch {
      return 'Tema de investigacion';
    }
  })();

  // No está listo
  if (job.status !== 'ready' && !canEditSavedJob) {
    const config = JOB_STATUS_CONFIG[job.status];
    return (
      <div className="card text-center py-16 bg-dark-900/50 border-dark-800">
        <div className={`w-24 h-24 rounded-full ${config.bgColor.replace('/20', '/10')} flex items-center justify-center mx-auto mb-6 border border-${config.color.replace('text-', '')}/20`}>
          <span className="text-5xl">{config.icon}</span>
        </div>
        <h3 className={`text-2xl font-black ${config.color} mb-2`}>
          {config.label}
        </h3>
        <p className="text-gray-400 mb-8 max-w-sm mx-auto px-4">
          {job.status === 'saved'
            ? 'Este contenido ya fue guardado, pero no hemos podido cargar su versión editable desde Notion.'
            : job.status === 'failed'
              ? formatJobProcessingError(job.error_message, 'detailed')
              : 'Estamos trabajando en ello. El video estará listo en unos momentos.'}
        </p>

        <div className="flex gap-4 justify-center">
          {job.status === 'saved' && job.notion_page_id && (
            <Button size="lg" asChild>
              <a href={getJobEditorPath(job.id)}>
                <span>↻ Recargar editor</span>
              </a>
            </Button>
          )}
          <Button variant="secondary" size="lg" asChild>
            <a href="/jobs"><span>← Volver a la Lista</span></a>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header compacto con thumbnail y título */}
      <div
        className="card p-4 md:p-6 bg-dark-900/40 border-dark-800"
        style={{ viewTransitionName: transitionNames.card }}
      >
        <div className="flex flex-col md:flex-row items-start gap-6">
          {/* Thumbnail compacto */}
          {job.video_thumbnail ? (
            <div
              className="relative group shrink-0"
              style={{ viewTransitionName: transitionNames.thumbnail }}
            >
              <img
                src={job.video_thumbnail}
                alt={title}
                className="w-32 h-20 object-cover rounded-xl shadow-lg border border-white/5"
              />
            </div>
          ) : (
            <div
              className="w-32 h-20 bg-dark-800 rounded-xl flex items-center justify-center text-3xl border border-white/5 shrink-0"
              style={{ viewTransitionName: transitionNames.thumbnail }}
            >
              🎬
            </div>
          )}

          {/* Título editable */}
          <div className="flex-1 w-full">
            <label className="text-xs font-semibold text-purple-400 mb-2 block">
              Título del Contenido
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              style={{ viewTransitionName: transitionNames.title }}
              className="w-full text-2xl md:text-3xl font-black bg-transparent border-b-2 border-dark-700 focus:border-purple-500 outline-none pb-3 text-white transition-all placeholder:text-dark-600"
              placeholder="Escribe un título impactante..."
            />
            <div className="flex items-center gap-2 mt-3 text-xs font-medium text-dark-500 bg-dark-800/50 w-fit px-3 py-1.5 rounded-full border border-dark-700">
              <span className="text-purple-400">🔗</span>
              <span className="truncate max-w-xs md:max-w-lg">{sourceLabel}</span>
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          <button
            data-testid="copy-transcript-button"
            onClick={handleCopyTranscript}
            disabled={isCopyingTranscript || !hasTranscription}
            className="px-4 py-2 rounded-xl font-bold text-xs bg-dark-800 border border-dark-600 text-dark-200 hover:bg-dark-700 hover:text-white disabled:opacity-50 disabled:cursor-not-allowed transition-all"
          >
            {isCopyingTranscript ? 'Copiando...' : '📋 Copiar transcripción completa'}
          </button>
          {!hasTranscription && (
            <p className="text-xs text-dark-500 self-center">No hay transcripción disponible para copiar.</p>
          )}
          {copyTranscriptMessage && (
            <p className={`text-xs self-center ${copyTranscriptTone === 'success' ? 'text-green-400' : 'text-red-400'}`}>
              {copyTranscriptMessage}
            </p>
          )}
        </div>
      </div>

      <AiProviderCard />

      <div className="card p-4 md:p-5 border-dark-800 bg-dark-900/30">
        <div data-testid="suggested-tags-panel" className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <label className="text-xs font-semibold text-purple-400 flex items-center gap-2">
              🏷️ Tags recomendadas
            </label>
            <p className="text-[11px] text-dark-500">Se guardan en Notion y Supabase al pulsar "Guardar en Notion".</p>
          </div>

          {suggestedTags.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {suggestedTags.map((tag) => {
                const isTagBeingApplied = applyingTagName === tag;

                return (
                  <button
                    key={tag}
                    onClick={() => {
                      void handleApplySuggestedTag(tag);
                    }}
                    disabled={isTagBeingApplied}
                    className="px-3 py-1.5 rounded-full text-xs font-semibold border border-purple-500/30 text-purple-200 bg-purple-500/10 hover:bg-purple-500/20 disabled:opacity-70 disabled:cursor-not-allowed transition-all"
                    title="Añadir a categorías seleccionadas"
                  >
                    {isTagBeingApplied ? 'Aplicando...' : `#${tag}`}
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-dark-500">Aún no hay recomendaciones de tags para este video.</p>
          )}

          {tagApplyMessage && (
            <p className={`text-xs ${tagApplyTone === 'success' ? 'text-green-400' : 'text-red-400'}`}>
              {tagApplyMessage}
            </p>
          )}
        </div>
      </div>

      {/* Categorías en línea - entre título y editor */}
      <div className="card p-4 md:p-5 border-dark-800 bg-dark-900/30 overflow-visible relative z-50">
        <div className="flex flex-col md:flex-row md:items-center gap-4">
          <label className="text-xs font-semibold text-purple-400 whitespace-nowrap flex items-center gap-2">
            📁 Categorías
          </label>
          <div className="flex-1">
            <CategorySelector
              categories={availableCategories}
              selected={selectedCategories}
              onSelect={setSelectedCategories}
              multiple={true}
            />
          </div>
          <p className="text-[10px] text-dark-500 leading-relaxed md:max-w-xs shrink-0">
            Selecciona una o varias categorías. Se crearán en Notion si no existen.
          </p>
        </div>
      </div>

      {/* Editor de contenido - Ancho completo */}
      <div className="card p-0 overflow-hidden bg-transparent border-dark-800">
        <div className="bg-dark-900 px-6 py-3 border-b border-dark-800 flex items-center justify-between">
          <span className="text-xs font-semibold text-dark-400">
            Resumen del Contenido
          </span>
          <div className="flex gap-2">
            <div className="w-2 h-2 rounded-full bg-red-500/50"></div>
            <div className="w-2 h-2 rounded-full bg-yellow-500/50"></div>
            <div className="w-2 h-2 rounded-full bg-green-500/50"></div>
          </div>
        </div>
        <div className="p-4 md:p-4">
          <BlockNoteView
            editor={editor}
            theme="dark"
            className="min-h-[500px] md:min-h-[600px]"
          />
        </div>
      </div>

      <div className="card p-4 md:p-5 border-dark-800 bg-dark-900/30">
        <div className="flex flex-col gap-3">
          <label className="text-xs font-semibold text-purple-400 flex items-center gap-2">
            🤖 Ajustar resumen con IA
          </label>
          <textarea
            data-testid="resummarize-instruction-input"
            value={resummarizeInstruction}
            onChange={(event) => setResummarizeInstruction(event.target.value)}
            placeholder="Opcional: por ejemplo, hazlo más corto, orientado a negocio o con formato checklist."
            className="w-full min-h-24 rounded-xl bg-dark-900 border border-dark-700 px-4 py-3 text-sm text-white placeholder:text-dark-500 focus:outline-none focus:border-purple-500 transition-all"
          />
          <div className="flex flex-wrap items-center gap-3">
            <button
              data-testid="resummarize-button"
              onClick={handleResummarize}
              disabled={isResummarizing || !hasTranscription || isResummarizeBlocked || isLoadingAiRuntime}
              className="px-5 py-2.5 rounded-xl font-black uppercase tracking-widest text-xs bg-purple-600 text-white hover:bg-purple-500 disabled:opacity-60 disabled:cursor-not-allowed transition-all"
            >
              {isResummarizing ? 'Regenerando...' : isResummarizeBlocked ? 'No tienes cuota disponible' : 'Regenerar resumen'}
            </button>
            {!hasTranscription && (
              <span className="text-xs text-dark-500">Se necesita transcripción para regenerar el resumen.</span>
            )}
            {isResummarizeBlocked && (
              <span className="text-xs text-amber-400">Cambia al modelo Gemini para continuar sin cuota gratuita.</span>
            )}
            {resummarizeMessage && (
              <span className={`text-xs ${resummarizeTone === 'success' ? 'text-green-400' : 'text-red-400'}`}>
                {resummarizeMessage}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Botones de acción flotantes/footer */}
      <footer className="sticky bottom-6 flex flex-col md:flex-row items-center justify-between gap-4 bg-dark-900/80 backdrop-blur-xl border border-dark-700 p-3 md:p-4 rounded-2xl shadow-2xl z-40">
        <div className="flex items-center gap-4">
          <a href="/jobs" className="flex items-center gap-2 text-sm font-bold text-dark-400 hover:text-white transition-colors px-4 group">
            <span className="group-hover:-translate-x-1 transition-transform">←</span>
            Volver a la cola
          </a>

          {saveError && (
            <div className="bg-red-500/10 border border-red-500/20 px-4 py-1.5 rounded-lg">
              <p className="text-red-400 text-xs font-bold">❌ {saveError}</p>
            </div>
          )}

          {draftSaved && (
            <div className="bg-green-500/10 border border-green-500/20 px-4 py-1.5 rounded-lg animate-fade-in">
              <p className="text-green-400 text-xs font-bold">✅ Borrador guardado</p>
            </div>
          )}
        </div>

        <div className="flex gap-3 w-full md:w-auto">
          {!isNotionEditor && (
            <button
              onClick={handleSaveDraft}
              disabled={isSavingDraft || isSaving || !title}
              className="flex-1 md:flex-none px-6 py-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 bg-dark-800 border border-dark-600 text-dark-200 hover:bg-dark-700 hover:text-white disabled:opacity-50 disabled:cursor-not-allowed transition-all"
            >
              {isSavingDraft ? (
                <>
                  <div className="w-4 h-4 border-2 border-dark-400/30 border-t-dark-400 rounded-full animate-spin"></div>
                  Guardando...
                </>
              ) : (
                <>
                  <span>📝</span>
                  Guardar borrador
                </>
              )}
            </button>
          )}

          <Button
            onClick={handleSave}
            disabled={isSaving || isSavingDraft || !title}
            loading={isSaving}
            size="lg"
            className="flex-1 md:flex-none font-black uppercase tracking-widest text-xs"
          >
            {isNotionEditor ? '💾 Guardar cambios en Notion' : '💾 Guardar en Notion'}
          </Button>
        </div>
      </footer>

      {/* Modal de indexación */}
      {showIndexModal && (
        <div className="fixed inset-0 bg-dark-950/95 flex items-center justify-center z-[100] p-4 backdrop-blur-md animate-fade-in">
          <div className="card max-w-md w-full text-center p-10 border-primary-500/30 bg-dark-900 shadow-2xl shadow-primary-500/10 relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-primary-500 to-transparent"></div>

            <div className="w-24 h-24 rounded-full bg-primary-500/10 border border-primary-500/30 flex items-center justify-center mx-auto mb-8 animate-bounce-subtle">
              <span className="text-6xl">🚀</span>
            </div>

            <h3 className="text-3xl font-black text-white mb-4 tracking-tight">
              {isNotionEditor ? 'Cambios guardados' : '¡Misión Cumplida!'}
            </h3>

            <p className="text-dark-400 mb-10 leading-relaxed">
              {isNotionEditor
                ? <>El contenido "<span className="text-dark-100 font-bold">{title}</span>" ya se ha actualizado en Notion. Si quieres que el chat use esta nueva versión, vuelve a indexarlo.</>
                : <>El contenido "<span className="text-dark-100 font-bold">{title}</span>" ya vive en tu Notion. ¿Quieres darle <strong>superpoderes semánticos</strong> para poder chatear con él?</>}
            </p>

            <div className="grid grid-cols-2 gap-4">
              <button
                onClick={() => {
                  setShowIndexModal(false);
                  void navigate('/jobs');
                }}
                className="px-6 py-4 rounded-2xl bg-dark-800 text-dark-300 font-bold hover:bg-dark-700 transition-all border border-dark-700"
                disabled={isIndexing}
              >
                No ahora
              </button>
              <button
                onClick={handleIndex}
                className="px-6 py-4 rounded-2xl bg-primary-600 text-white font-black uppercase tracking-widest text-xs shadow-lg shadow-primary-500/25 hover:bg-primary-500 hover:scale-105 active:scale-95 transition-all flex items-center justify-center gap-2"
                disabled={isIndexing}
              >
                {isIndexing ? (
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                ) : (
                  <>
                    <span>🔍</span>
                    {isNotionEditor ? 'Reindexar' : 'Indexar'}
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default JobEditor;
