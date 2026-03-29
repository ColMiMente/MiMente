import type { JobStatus } from './stores/jobs.store';

export const JOB_STATUS_CONFIG: Record<
  JobStatus,
  { label: string; icon: string; color: string; bgColor: string }
> = {
  pending: {
    label: 'En cola',
    icon: '⏳',
    color: 'text-gray-400',
    bgColor: 'bg-gray-500/20',
  },
  downloading: {
    label: 'Descargando',
    icon: '📥',
    color: 'text-blue-400',
    bgColor: 'bg-blue-500/20',
  },
  transcribing: {
    label: 'Transcribiendo',
    icon: '🎧',
    color: 'text-purple-400',
    bgColor: 'bg-purple-500/20',
  },
  summarizing: {
    label: 'Resumiendo',
    icon: '🤖',
    color: 'text-orange-400',
    bgColor: 'bg-orange-500/20',
  },
  ready: {
    label: 'Listo',
    icon: '✅',
    color: 'text-green-400',
    bgColor: 'bg-green-500/20',
  },
  saved: {
    label: 'Guardado',
    icon: '💾',
    color: 'text-emerald-400',
    bgColor: 'bg-emerald-500/20',
  },
  failed: {
    label: 'Error',
    icon: '❌',
    color: 'text-red-400',
    bgColor: 'bg-red-500/20',
  },
};
