export type QuantizationOption = 'auto' | '16' | '8' | '4' | '2' | '1';

export interface LoadedModelView {
  modelId: string;
  name: string;
  kind: 'image' | 'video' | 'audio' | 'text' | 'vision' | 'speech';
  options: { quantization: QuantizationOption; contextTokens: number };
  pipeline: string;
  precision: string;
  device: string;
  memoryTier: string;
  memoryTierLabel: string;
  quantizationBits: number;
  quantizedLayers: number;
  scheduler: string;
  loadSec: number;
  loadedAt: string;
  lastUsedAt: string;
  busy: boolean;
  planVramBytes: number;
  planRamBytes: number;
  estimatedVramGb: number;
  estimatedRamGb: number;
  weightsFp16Bytes: number | null;
  vramBudgetGb: number | null;
  ramTotalGb: number | null;
  contextTokens: number;
}

export interface RuntimePoolConfig {
  enabled: boolean;
  engineMode: 'mock' | 'local';
  device: 'auto' | 'dml' | 'cpu';
  vramBudgetGb: number;
  contextTokens: number;
  idleUnloadSec: number;
  forceTier: string | null;
  supportedPipelines: string[];
}

export interface RuntimeModelsResponse {
  models: LoadedModelView[];
  pool: RuntimePoolConfig;
}

export interface LoadModelPayload {
  quantization?: QuantizationOption;
  contextTokens?: number;
}
