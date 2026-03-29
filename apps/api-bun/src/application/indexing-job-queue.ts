import { notionIndexer } from './notion-indexer';

export type IndexingJobStatus = 'pending' | 'running' | 'completed' | 'failed';

export interface IndexingJob {
  id: string;
  userId: string;
  notionPageId: string;
  status: IndexingJobStatus;
  currentStep: string;
  error: string | null;
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
}

class IndexingJobQueue {
  private readonly jobs = new Map<string, IndexingJob>();
  private readonly queuedJobIds: string[] = [];
  private readonly activeJobsByPage = new Map<string, string>();
  private isProcessing = false;

  enqueuePage(userId: string, notionPageId: string): IndexingJob {
    const pageKey = this.getPageKey(userId, notionPageId);
    const existingJobId = this.activeJobsByPage.get(pageKey);

    if (existingJobId) {
      const existingJob = this.jobs.get(existingJobId);
      if (existingJob && (existingJob.status === 'pending' || existingJob.status === 'running')) {
        return existingJob;
      }
    }

    const job: IndexingJob = {
      id: crypto.randomUUID(),
      userId,
      notionPageId,
      status: 'pending',
      currentStep: 'En cola para indexacion',
      error: null,
      createdAt: new Date().toISOString(),
      startedAt: null,
      completedAt: null,
    };

    this.jobs.set(job.id, job);
    this.queuedJobIds.push(job.id);
    this.activeJobsByPage.set(pageKey, job.id);

    void this.processQueue();

    return job;
  }

  getJob(jobId: string): IndexingJob | null {
    return this.jobs.get(jobId) || null;
  }

  private async processQueue(): Promise<void> {
    if (this.isProcessing) {
      return;
    }

    this.isProcessing = true;

    while (this.queuedJobIds.length > 0) {
      const jobId = this.queuedJobIds.shift();
      if (!jobId) {
        continue;
      }

      const job = this.jobs.get(jobId);
      if (!job || job.status !== 'pending') {
        continue;
      }

      job.status = 'running';
      job.currentStep = 'Indexando contenido en segundo plano';
      job.startedAt = new Date().toISOString();
      job.error = null;

      try {
        await notionIndexer.indexPageById(job.userId, job.notionPageId);
        job.status = 'completed';
        job.currentStep = 'Indexacion completada';
        job.completedAt = new Date().toISOString();
      } catch (error) {
        job.status = 'failed';
        job.currentStep = 'Error durante la indexacion';
        job.completedAt = new Date().toISOString();
        job.error = error instanceof Error ? error.message : String(error);
        console.error(`❌ [IndexingQueue] Error indexando ${job.notionPageId}:`, error);
      } finally {
        const pageKey = this.getPageKey(job.userId, job.notionPageId);
        if (this.activeJobsByPage.get(pageKey) === job.id) {
          this.activeJobsByPage.delete(pageKey);
        }
      }
    }

    this.isProcessing = false;
  }

  private getPageKey(userId: string, notionPageId: string): string {
    return `${userId}:${notionPageId}`;
  }
}

export const indexingJobQueue = new IndexingJobQueue();
