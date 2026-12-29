export interface AssetMeta {
  mock: boolean;
  provider?: string;
  modelId?: string;
  mode?: string;
  prompt?: string;
  negativePrompt?: string;
  width?: number;
  height?: number;
  durationSec?: number;
  fps?: number;
  sampleRate?: number;
  voice?: string;
  emotion?: string;
  seed?: number;
  steps?: number;
  etaSec?: number;
  elapsedSec?: number;
  params?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface AssetView {
  assetId: string;
  projectId: string | null;
  sceneId: string | null;
  generationId: string | null;
  kind: string;
  filename: string;
  originalName: string | null;
  mime: string;
  bytes: number;
  url: string;
  meta: AssetMeta;
  mediaKind: 'image' | 'video' | 'audio';
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  version: number;
}
