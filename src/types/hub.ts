import type { JobRecord } from './job.ts';
import type { LoadedModelView } from './runtime.ts';

export interface HubModelView {
  modelId: string;
  name: string;
  kind: 'video' | 'image' | 'audio' | 'text' | 'vision' | 'speech';
  description: string;
  licenseTier: 'open_permissive' | 'open_restricted' | 'non_commercial';
  minVramGb: number;
  status: 'active' | 'preview' | 'disabled';
  tags: string[];
  recommended: boolean;
  /** Modelo da comunidade sem filtro de conteúdo (badge 18+ no Explorador). */
  unfiltered: boolean;
  specialties: string[];
  recommendation: string;
  speed: 'fast' | 'medium' | 'slow' | null;
  modes: Array<{ id: string; label: string }>;
  pipeline: string | null;
  pipelineSupported: boolean;
  loaded: LoadedModelView | null;
  runtime: { pipeline: string; precision: string } | null;
  repo: string | null;
  revision: string | null;
  sourceUrl: string | null;
  notes: string | null;
  filesTotal: number;
  sizeBytes: number | null;
  installed: boolean;
  missingFiles: string[];
  localPath: string | null;
  activeJob: JobRecord | null;
  lastJob: JobRecord | null;
}
