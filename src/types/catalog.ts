export type GenerationKind = 'video' | 'image' | 'audio';

export type ParamGroup = 'basic' | 'advanced';
export type ParamUi = 'aspect' | 'segmented' | 'slider' | 'switch' | 'seed' | 'default';

export interface ParamSpec {
  name: string;
  label: string;
  type: 'enum' | 'int' | 'float' | 'bool' | 'seed' | 'text';
  default?: unknown;
  min?: number;
  max?: number;
  step?: number;
  options?: Array<string | number>;
  labels?: Record<string, string>;
  unit?: string;
  ui?: ParamUi;
  group?: ParamGroup;
  visibleIf?: string;
  runtimeKey?: string;
  description?: string;
}

export interface MediaSlotSpec {
  role: string;
  kinds: Array<'image' | 'video'>;
  label: string;
  required?: boolean;
  max?: number;
}

export interface ModeSpec {
  id: string;
  label: string;
  media: MediaSlotSpec[];
}

export interface CatalogModel {
  id: string;
  name: string;
  kind: GenerationKind;
  status: 'active' | 'preview' | 'disabled';
  licenseTier: 'open_permissive' | 'open_restricted' | 'non_commercial';
  minVramGb: number;
  tags: string[];
  description: string;
  prompt: { maxChars: number; supportsNegative: boolean };
  defaultMode?: string;
  params: ParamSpec[];
  modes: ModeSpec[];
  routes: Array<{ provider: string; modes: Record<string, { workflow?: string }>; eta: number | string; timeoutSec?: number }>;
  available: boolean;
  unavailableReason: string | null;
  unavailableMessage: string | null;
  isMock: boolean;
  recommended: boolean;
  /** Modelo da comunidade sem filtro de conteúdo (badge 18+). */
  unfiltered?: boolean;
  specialties?: string[];
  recommendation?: string;
  speed?: 'fast' | 'medium' | 'slow';
  runtime?: { pipeline: string; precision: string } | null;
  etaHint: number | null;
}

export interface ResolvedValues {
  width?: number;
  height?: number;
  fps?: number;
  frames?: number;
  durationSec?: number;
}

export interface CatalogPlan {
  modelId: string;
  modelName: string;
  kind: GenerationKind;
  provider: 'mock' | 'local';
  mode: string;
  modeLabel: string;
  params: Record<string, unknown>;
  resolved: ResolvedValues;
  etaSec: number | null;
  timeoutSec: number;
  warnings: string[];
  missingMedia: string[];
  ready: boolean;
  promptRequired: boolean;
  promptMaxChars: number;
  supportsNegative: boolean;
}
