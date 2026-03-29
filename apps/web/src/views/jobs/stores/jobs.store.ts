/**
 * Jobs Store - Nanostores
 * Estado global de jobs de procesamiento
 * 
 * REGLA: Los stores solo contienen estado, NO pueden llamar a services ni hacer fetch
 */

import { atom, computed } from 'nanostores';

// ============ TYPES ============

export type JobStatus =
  | 'pending'
  | 'downloading'
  | 'transcribing'
  | 'summarizing'
  | 'ready'
  | 'saved'
  | 'failed';

export interface ProcessingJob {
  id: string;
  user_id: string;
  url: string;
  custom_prompt?: string;
  status: JobStatus;
  progress: number;
  current_step?: string;
  error_message?: string;
  video_title?: string;
  video_thumbnail?: string;
  video_duration?: number;
  transcription?: string;
  summary_markdown?: string;
  key_points?: string[];
  ai_tags?: string[];
  notion_page_id?: string;
  category_id?: string;
  draft_categories?: string[];
  created_at: string;
  started_at?: string;
  completed_at?: string;
  saved_at?: string;
  retry_count: number;
}

export interface JobStats {
  total: number;
  pending: number;
  processing: number;
  ready: number;
  saved: number;
  failed: number;
}

// ============ ATOMS ============

/** Lista de jobs */
export const $jobs = atom<ProcessingJob[]>([]);

/** Estadísticas de jobs */
export const $jobStats = atom<JobStats>({
  total: 0,
  pending: 0,
  processing: 0,
  ready: 0,
  saved: 0,
  failed: 0,
});

/** Estado de carga de jobs */
export const $jobsLoading = atom<boolean>(true);

/** Error de jobs */
export const $jobsError = atom<string | null>(null);

/** Job seleccionado actualmente */
export const $selectedJobId = atom<string | null>(null);

// ============ COMPUTED ============

/** Si hay jobs activos en proceso */
export const $hasActiveJobs = computed($jobs, (jobs) =>
  jobs.some((job) =>
    ['pending', 'downloading', 'transcribing', 'summarizing'].includes(job.status)
  )
);

/** Jobs filtrados por status "ready" */
export const $readyJobs = computed($jobs, (jobs) =>
  jobs.filter((job) => job.status === 'ready')
);

/** Jobs filtrados por status "failed" */
export const $failedJobs = computed($jobs, (jobs) =>
  jobs.filter((job) => job.status === 'failed')
);

/** Job seleccionado actual */
export const $selectedJob = computed(
  [$jobs, $selectedJobId],
  (jobs, selectedId) => jobs.find((job) => job.id === selectedId) ?? null
);

// ============ ACTIONS ============

/**
 * Establece la lista de jobs
 */
export function setJobs(jobs: ProcessingJob[]) {
  $jobs.set(jobs);
}

/**
 * Establece las estadísticas
 */
export function setJobStats(stats: JobStats) {
  $jobStats.set(stats);
}

/**
 * Establece el estado de carga
 */
export function setJobsLoading(loading: boolean) {
  $jobsLoading.set(loading);
}

/**
 * Establece un error
 */
export function setJobsError(error: string | null) {
  $jobsError.set(error);
}

/**
 * Añade un job a la lista
 */
export function addJob(job: ProcessingJob) {
  $jobs.set([job, ...$jobs.get()]);
}

/**
 * Actualiza un job existente
 */
export function updateJob(id: string, updates: Partial<ProcessingJob>) {
  $jobs.set(
    $jobs.get().map((job) => (job.id === id ? { ...job, ...updates } : job))
  );
}

/**
 * Elimina un job de la lista
 */
export function removeJob(id: string) {
  $jobs.set($jobs.get().filter((job) => job.id !== id));
}

/**
 * Selecciona un job
 */
export function selectJob(id: string | null) {
  $selectedJobId.set(id);
}

/**
 * Limpia todo el estado de jobs
 */
export function clearJobs() {
  $jobs.set([]);
  $jobStats.set({
    total: 0,
    pending: 0,
    processing: 0,
    ready: 0,
    saved: 0,
    failed: 0,
  });
  $jobsError.set(null);
  $jobsLoading.set(false);
  $selectedJobId.set(null);
}
