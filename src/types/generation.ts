import type { AssetView } from './asset.ts';
import type { GenerationKind } from './catalog.ts';

export type GenerationStatus = 'queued' | 'running' | 'done' | 'failed' | 'cancelled';
export type GenerationStage = 'queued' | 'preparing' | 'loading' | 'sampling' | 'decoding' | 'saving';

export interface GenerationMediaRef {
  role: string;
  assetId: string;
}

export interface GenerationView {
  generationId: string;
  kind: GenerationKind;
  mode: string;
  modelId: string;
  modelName: string;
  provider: 'mock' | 'local';
  prompt: string;
  negativePrompt: string;
  params: Record<string, unknown>;
  media: GenerationMediaRef[];
  status: GenerationStatus;
  progress: number;
  progressEstimated: boolean;
  stage: GenerationStage | null;
  message: string;
  etaSec: number | null;
  previewAssetId: string | null;
  previewUrl: string | null;
  outputAssetIds: string[];
  outputs: AssetView[];
  generationTimeMs: number | null;
  error: { code: string; message: string } | null;
  isMock: boolean;
  projectId: string | null;
  warnings: string[];
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
}

export interface GenerationReferenceInput {
  assetId?: string;
  url?: string;
  title?: string;
  description: string;
}

export interface GenerationCreatePayload {
  kind: GenerationKind;
  modelId: string;
  mode?: string;
  prompt?: string;
  negativePrompt?: string;
  params?: Record<string, unknown>;
  media?: GenerationMediaRef[];
  /** Referências extras analisadas: as descrições entram no prompt do take. */
  references?: GenerationReferenceInput[];
}

export interface GenerationListParams {
  status?: GenerationStatus;
  kind?: GenerationKind;
  limit?: number;
  cursor?: string;
}
