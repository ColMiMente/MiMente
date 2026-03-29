/**
 * useJobs Hook (Refactorizado)
 * Conecta jobsStore + jobsService para gestión de jobs
 * 
 * REGLA: Los hooks son el ÚNICO lugar donde se conectan stores y services
 */

import { useState, useCallback, useEffect } from 'react';
import { useStore } from '@nanostores/react';
import {
  $jobs,
  $jobStats,
  $jobsLoading,
  $jobsError,
  $hasActiveJobs,
  $selectedJob,
  setJobs,
  setJobStats,
  setJobsLoading,
  setJobsError,
  addJob,
  updateJob as updateJobStore,
  removeJob,
  selectJob,
  type ProcessingJob,
  type JobStats,
} from '../stores/jobs.store';
import { $isAuthenticated } from '@views/auth';
import { jobsService } from '../services/jobs.service';
import type { NotionPageSummary } from '../services/jobs.service';

const POLL_INTERVAL = 5000; // 5 segundos

export interface UseJobsResult {
  // Estado
  jobs: ProcessingJob[];
  stats: JobStats;
  isLoading: boolean;
  error: string | null;
  hasActiveJobs: boolean;
  selectedJob: ProcessingJob | null;
  notionPages: NotionPageSummary[];
  notionPagesConnected: boolean;
  notionPagesLoading: boolean;
  notionPagesError: string | null;

  // Acciones
  fetchJobs: () => Promise<void>;
  createJob: (url: string, customPrompt?: string) => Promise<ProcessingJob>;
  createResearchJob: (topic: string, customPrompt?: string) => Promise<ProcessingJob>;
  deleteJob: (jobId: string) => Promise<void>;
  retryJob: (jobId: string) => Promise<ProcessingJob>;
  stopAllJobs: () => Promise<void>;
  selectJobById: (jobId: string | null) => void;
  fetchNotionPages: () => Promise<void>;

  // Helpers
  getJobsByStatus: (status: string) => ProcessingJob[];
}

export function useJobs(): UseJobsResult {
  // Conectar stores
  const jobs = useStore($jobs);
  const stats = useStore($jobStats);
  const isLoading = useStore($jobsLoading);
  const error = useStore($jobsError);
  const hasActiveJobs = useStore($hasActiveJobs);
  const selectedJob = useStore($selectedJob);
  const isAuthenticated = useStore($isAuthenticated);
  const [notionPages, setNotionPages] = useState<NotionPageSummary[]>([]);
  const [notionPagesConnected, setNotionPagesConnected] = useState(false);
  const [notionPagesLoading, setNotionPagesLoading] = useState(true);
  const [notionPagesError, setNotionPagesError] = useState<string | null>(null);

  const fetchJobs = useCallback(async () => {
    if (!isAuthenticated) return;

    setJobsLoading(true);
    setJobsError(null);

    try {
      const { jobs, stats } = await jobsService.getAll();
      setJobs(jobs);
      setJobStats(stats);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error obteniendo jobs';
      setJobsError(message);
    } finally {
      setJobsLoading(false);
    }
  }, [isAuthenticated]);

  const fetchNotionPages = useCallback(async () => {
    if (!isAuthenticated) {
      setNotionPages([]);
      setNotionPagesConnected(false);
      setNotionPagesLoading(false);
      setNotionPagesError(null);
      return;
    }

    setNotionPagesLoading(true);
    setNotionPagesError(null);

    try {
      const { pages, connected } = await jobsService.getNotionPages();
      setNotionPages(pages);
      setNotionPagesConnected(connected);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error obteniendo páginas de Notion';
      setNotionPagesError(message);
    } finally {
      setNotionPagesLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (isAuthenticated) {
      fetchJobs();
      fetchNotionPages();
    }
  }, [isAuthenticated, fetchJobs, fetchNotionPages]);

  useEffect(() => {
    if (!isAuthenticated || !hasActiveJobs) return;

    const interval = setInterval(fetchJobs, POLL_INTERVAL);
    return () => clearInterval(interval);
  }, [isAuthenticated, hasActiveJobs, fetchJobs]);

  const createJob = useCallback(async (url: string, customPrompt?: string): Promise<ProcessingJob> => {
    if (!isAuthenticated) {
      throw new Error('Usuario no autenticado');
    }

    setJobsLoading(true);
    setJobsError(null);

    try {
      const newJob = await jobsService.create(url, customPrompt);

      // Añadir al store
      addJob(newJob);

      // Actualizar stats
      setJobStats({
        ...stats,
        total: stats.total + 1,
        pending: stats.pending + 1,
      });

      return newJob;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error creando job';
      setJobsError(message);
      throw err;
    } finally {
      setJobsLoading(false);
    }
  }, [isAuthenticated, stats]);

  const createResearchJob = useCallback(async (topic: string, customPrompt?: string): Promise<ProcessingJob> => {
    if (!isAuthenticated) {
      throw new Error('Usuario no autenticado');
    }

    setJobsLoading(true);
    setJobsError(null);

    try {
      const newJob = await jobsService.createResearch(topic, customPrompt);

      addJob(newJob);
      setJobStats({
        ...stats,
        total: stats.total + 1,
        pending: stats.pending + 1,
      });

      return newJob;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error creando investigacion';
      setJobsError(message);
      throw err;
    } finally {
      setJobsLoading(false);
    }
  }, [isAuthenticated, stats]);

  const deleteJob = useCallback(async (jobId: string): Promise<void> => {
    if (!isAuthenticated) {
      throw new Error('Usuario no autenticado');
    }

    setJobsLoading(true);
    setJobsError(null);

    try {
      await jobsService.delete(jobId);

      // Remover del store
      removeJob(jobId);

      // Refrescar para actualizar stats
      await fetchJobs();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error eliminando job';
      setJobsError(message);
      throw err;
    } finally {
      setJobsLoading(false);
    }
  }, [isAuthenticated, fetchJobs]);

  const retryJob = useCallback(async (jobId: string): Promise<ProcessingJob> => {
    if (!isAuthenticated) {
      throw new Error('Usuario no autenticado');
    }

    setJobsLoading(true);
    setJobsError(null);

    try {
      const updatedJob = await jobsService.retry(jobId);

      // Actualizar en el store
      updateJobStore(jobId, updatedJob);

      return updatedJob;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error reintentando job';
      setJobsError(message);
      throw err;
    } finally {
      setJobsLoading(false);
    }
  }, [isAuthenticated]);

  const stopAllJobs = useCallback(async (): Promise<void> => {
    if (!isAuthenticated) {
      throw new Error('Usuario no autenticado');
    }

    setJobsLoading(true);
    setJobsError(null);

    try {
      await jobsService.stopAll();
      await fetchJobs();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error deteniendo jobs';
      setJobsError(message);
      throw err;
    } finally {
      setJobsLoading(false);
    }
  }, [isAuthenticated, fetchJobs]);

  // Seleccionar job
  const selectJobById = useCallback((jobId: string | null) => {
    selectJob(jobId);
  }, []);

  // Helper: filtrar por status
  const getJobsByStatus = useCallback((status: string) => {
    return jobs.filter((job) => job.status === status);
  }, [jobs]);

  return {
    // Estado
    jobs,
    stats,
    isLoading,
    error,
    hasActiveJobs,
    selectedJob,

    // Acciones
    fetchJobs,
    createJob,
    createResearchJob,
    deleteJob,
    retryJob,
    stopAllJobs,
    selectJobById,
    fetchNotionPages,

    notionPages,
    notionPagesConnected,
    notionPagesLoading,
    notionPagesError,

    // Helpers
    getJobsByStatus,
  };
}

export { JOB_STATUS_CONFIG } from '../jobs.config';

export type { ProcessingJob, JobStats } from '../stores/jobs.store';
