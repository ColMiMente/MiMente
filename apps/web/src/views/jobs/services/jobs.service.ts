/**
 * Jobs Service
 * ÚNICO punto de acceso a la API de Jobs
 * 
 * REGLA: Los services son el ÚNICO lugar donde se accede a APIs externas
 */

import { apiFetch } from '@/lib/api-client';
import type { ProcessingJob, JobStats } from '../stores/jobs.store';

export interface NotionPageSummary {
  id: string;
  title: string;
  categories: string[];
  url: string;
  lastEdited: string;
  jobId?: string;
  jobHref?: string;
}

export interface JobsResponse {
  success: boolean;
  jobs?: ProcessingJob[];
  stats?: JobStats;
  job?: ProcessingJob;
  pages?: NotionPageSummary[];
  connected?: boolean;
  hasMore?: boolean;
  nextCursor?: string | null;
  jobId?: string;
  jobHref?: string;
  deleted?: boolean;
  pageId?: string;
  error?: string;
}

export const jobsService = {
  /**
   * Obtener todos los jobs de un usuario
   */
  async getAll(): Promise<{ jobs: ProcessingJob[]; stats: JobStats }> {
    const response = await apiFetch('/jobs');
    const data: JobsResponse = await response.json();

    if (!data.success) {
      console.error('[jobsService.getAll]', data.error);
      throw new Error(data.error || 'Error obteniendo jobs');
    }

    return {
      jobs: data.jobs || [],
      stats: data.stats || {
        total: 0,
        pending: 0,
        processing: 0,
        ready: 0,
        saved: 0,
        failed: 0,
      },
    };
  },

  /**
   * Obtener un job por ID
   */
  async getById(jobId: string): Promise<ProcessingJob | null> {
    const response = await apiFetch(`/jobs/${jobId}`);
    const data: JobsResponse = await response.json();

    if (!data.success) {
      if (response.status === 404) return null;
      console.error('[jobsService.getById]', data.error);
      throw new Error(data.error || 'Error obteniendo job');
    }

    return data.job || null;
  },

  /**
   * Crear un nuevo job
   */
  async create(
    url: string,
    customPrompt?: string
  ): Promise<ProcessingJob> {
    const response = await apiFetch('/jobs', {
      method: 'POST',
      body: JSON.stringify({ url, customPrompt }),
    });

    const data: JobsResponse = await response.json();

    if (!data.success || !data.job) {
      console.error('[jobsService.create]', data.error);
      throw new Error(data.error || 'Error creando job');
    }

    return data.job;
  },

  async createResearch(topic: string, customPrompt?: string): Promise<ProcessingJob> {
    const response = await apiFetch('/jobs/research', {
      method: 'POST',
      body: JSON.stringify({ topic, customPrompt }),
    });

    const data: JobsResponse = await response.json();

    if (!data.success || !data.job) {
      console.error('[jobsService.createResearch]', data.error);
      throw new Error(data.error || 'Error creando investigacion');
    }

    return data.job;
  },

  /**
   * Eliminar un job
   */
  async delete(jobId: string): Promise<void> {
    const response = await apiFetch(`/jobs/${jobId}`, {
      method: 'DELETE',
    });

    const data: JobsResponse = await response.json();

    if (!data.success) {
      console.error('[jobsService.delete]', data.error);
      throw new Error(data.error || 'Error eliminando job');
    }
  },

  /**
   * Reintentar un job fallido
   */
  async retry(jobId: string): Promise<ProcessingJob> {
    const response = await apiFetch(`/jobs/${jobId}/retry`, {
      method: 'POST',
    });

    const data: JobsResponse = await response.json();

    if (!data.success || !data.job) {
      console.error('[jobsService.retry]', data.error);
      throw new Error(data.error || 'Error reintentando job');
    }

    return data.job;
  },

  /**
   * Detener todos los jobs activos
   */
  async stopAll(): Promise<void> {
    const response = await apiFetch('/jobs/stop-all', {
      method: 'POST',
    });

    const data: JobsResponse = await response.json();

    if (!data.success) {
      console.error('[jobsService.stopAll]', data.error);
      throw new Error(data.error || 'Error deteniendo jobs');
    }
  },

  async getNotionPages(limit: number = 100): Promise<{
    pages: NotionPageSummary[];
    connected: boolean;
    hasMore: boolean;
    nextCursor: string | null;
  }> {
    const response = await apiFetch(`/jobs/notion-pages?limit=${limit}`);
    const data: JobsResponse = await response.json();

    if (!data.success && response.status >= 400) {
      console.error('[jobsService.getNotionPages]', data.error);
      throw new Error(data.error || 'Error obteniendo páginas de Notion');
    }

    return {
      pages: data.pages || [],
      connected: Boolean(data.connected),
      hasMore: Boolean(data.hasMore),
      nextCursor: data.nextCursor ?? null,
    };
  },

  async getOrCreateNotionEditJob(pageId: string): Promise<{ jobId: string; jobHref: string }> {
    const response = await apiFetch(`/jobs/notion-pages/${encodeURIComponent(pageId)}/edit-job`, {
      method: 'POST',
    });

    const data: JobsResponse = await response.json();

    if (!data.success || !data.jobId || !data.jobHref) {
      console.error('[jobsService.getOrCreateNotionEditJob]', data.error);
      throw new Error(data.error || 'Error preparando editor para archivo de Notion');
    }

    return {
      jobId: data.jobId,
      jobHref: data.jobHref,
    };
  },

  async deleteNotionPage(pageId: string): Promise<void> {
    const response = await apiFetch(`/jobs/notion-pages/${encodeURIComponent(pageId)}`, {
      method: 'DELETE',
    });

    const data: JobsResponse = await response.json();

    if (!data.success || !data.deleted) {
      console.error('[jobsService.deleteNotionPage]', data.error);
      throw new Error(data.error || 'Error eliminando archivo de Notion');
    }
  },
};
