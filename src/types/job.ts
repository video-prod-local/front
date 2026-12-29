export type JobStatus = 'queued' | 'running' | 'done' | 'failed' | 'cancelled';
export type JobType = 'workflow' | 'scene' | 'generation' | 'model_install' | 'reference_analyze' | 'editor_export' | 'asset_upscale';

export interface JobLogEntry {
  at: string;
  level: 'info' | 'warn' | 'error';
  message: string;
}

export interface JobRecord {
  jobId: string;
  projectId: string | null;
  sceneId: string | null;
  generationId: string | null;
  type: JobType;
  params: Record<string, unknown>;
  status: JobStatus;
  progress: number;
  currentNodeId: string | null;
  currentStep: string | null;
  logs: JobLogEntry[];
  result: Record<string, unknown> | null;
  error: { code: string; message: string } | null;
  attempts: number;
  maxAttempts: number;
  cancelRequested: boolean;
  lockKey: string | null;
  queuedAt: string;
  startedAt: string | null;
  finishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}
