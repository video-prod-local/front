import type { GenerationKind } from './catalog.ts';

export interface PresetRecord {
  presetId: string;
  name: string;
  kind: GenerationKind;
  modelId: string;
  prompt: string;
  negativePrompt: string;
  advanced: { seed: string; steps: string; quantization: string };
  audioParams: Record<string, string>;
  format: { aspectRatio?: string; resolution?: string; durationSec?: number };
  createdAt: string;
  updatedAt: string;
}

export interface PresetCreatePayload {
  name: string;
  kind: GenerationKind;
  modelId: string;
  prompt?: string;
  negativePrompt?: string;
  advanced?: { seed?: string; steps?: string; quantization?: string };
  audioParams?: Record<string, string>;
  format?: { aspectRatio?: string; resolution?: string; durationSec?: number };
}
