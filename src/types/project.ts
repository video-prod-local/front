import type { AssetView } from './asset.ts';
import type { JobRecord } from './job.ts';

export type ProjectStatus = 'draft' | 'in_progress' | 'awaiting_approval' | 'completed' | 'archived';
export type AspectRatio = '16:9' | '9:16' | '1:1' | '4:3' | '3:4' | '21:9';
export type SceneStatus =
  | 'draft'
  | 'keyframe_ready'
  | 'motion_ready'
  | 'redraw_ready'
  | 'qa_passed'
  | 'qa_failed'
  | 'clip_ready'
  | 'failed';
export type GateKey = 'storyboard' | 'keyframes' | 'final';
export type GateStatus = 'idle' | 'pending' | 'approved' | 'rejected';
export type WorkflowNodeType = 'input' | 'llm' | 'gate' | 'image' | 'video' | 'redraw' | 'qa' | 'post' | 'compose' | 'output' | 'note';

export interface ContextCharacter {
  characterId: string;
  name: string;
  description: string;
  refAssetIds: string[];
}

export interface ContextProduct {
  productId: string;
  name: string;
  description: string;
  refAssetIds: string[];
}

export interface ProjectContext {
  briefing: string;
  objective: string;
  audience: string;
  tone: string;
  visualStyle: string;
  palette: string[];
  negativePrompt: string;
  restrictions: string[];
  characters: ContextCharacter[];
  products: ContextProduct[];
}

export interface ProjectFormat {
  aspectRatio: AspectRatio;
  targetDurationSec: number;
  fps: number;
}

export interface QaCheck {
  name: string;
  ok: boolean;
  note: string;
}

export interface SceneQa {
  status: 'idle' | 'passed' | 'failed';
  score: number | null;
  checks: QaCheck[];
  notes: string[];
  checkedAt: string | null;
}

export interface SceneDoc {
  sceneId: string;
  order: number;
  title: string;
  action: string;
  durationSec: number;
  camera: string;
  onScreenText: string;
  narration: string;
  prompt: string;
  negativePrompt: string;
  seed: number | null;
  refAssetIds: string[];
  status: SceneStatus;
  keyframeAssetId: string | null;
  motionAssetId: string | null;
  redrawAssetId: string | null;
  clipAssetId: string | null;
  qa: SceneQa;
  error: { code: string; message: string } | null;
  version: number;
}

export interface GateDoc {
  status: GateStatus;
  hash: string | null;
  approvedAt: string | null;
  approvedBy: string | null;
  note: string;
}

export interface WorkflowNode {
  id: string;
  type: WorkflowNodeType;
  label: string;
  position: { x: number; y: number };
  params: Record<string, unknown>;
  gate?: GateKey;
  notes?: string;
}

export interface WorkflowEdge {
  id: string;
  source: string;
  target: string;
}

export interface ProjectWorkflow {
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  updatedAt: string | null;
}

export interface ProjectStats {
  scenesTotal: number;
  keyframesReady: number;
  clipsReady: number;
  qaPassed: number;
  qaFailed: number;
  durationSec: number;
  progressPercent: number;
}

export interface ProjectView {
  projectId: string;
  name: string;
  description: string;
  status: ProjectStatus;
  context: ProjectContext;
  format: ProjectFormat;
  scenes: SceneDoc[];
  gates: Record<GateKey, GateDoc>;
  workflow: ProjectWorkflow;
  finalAssetId: string | null;
  finalClipHash: string | null;
  referenceAssetIds: string[];
  assets: Record<string, AssetView>;
  activeJob: JobRecord | null;
  stats: ProjectStats;
  hashes: Record<GateKey, string>;
  gateValidity: Record<GateKey, boolean>;
  createdAt: string;
  updatedAt: string;
  version: number;
}

export interface SceneDraft {
  title: string;
  action: string;
  durationSec: number;
  camera: string;
  onScreenText: string;
  narration: string;
  prompt: string;
  negativePrompt: string;
  seed: string;
}

export interface ContextDraft {
  briefing: string;
  objective: string;
  audience: string;
  tone: string;
  visualStyle: string;
  palette: string[];
  negativePrompt: string;
  restrictions: string[];
  characters: Array<{ characterId?: string; name: string; description: string }>;
  products: Array<{ productId?: string; name: string; description: string }>;
  format: ProjectFormat;
}
