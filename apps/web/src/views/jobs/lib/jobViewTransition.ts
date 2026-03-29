export interface JobViewTransitionNames {
  card: string;
  thumbnail: string;
  title: string;
}

export function getJobEditorPath(jobId: string): string {
  return `/jobs/${jobId}`;
}

export function getJobViewTransitionNames(jobId: string): JobViewTransitionNames {
  const baseName = `job-editor-${jobId}`;

  return {
    card: `${baseName}-card`,
    thumbnail: `${baseName}-thumbnail`,
    title: `${baseName}-title`,
  };
}
