import type { BadgeTone } from '../components/ui/Badge.tsx';
import type { GateKey, ProjectStatus, ProjectView, SceneDoc, SceneStatus } from '../types/project.ts';

// ============================================================================
// Helpers puros de apresentação/regras da UI de projetos (testados no Vitest).
// As regras de verdade ficam na API; aqui só derivamos rótulos/estados para a UI.
// ============================================================================

export const PROJECT_STATUS_LABEL: Record<ProjectStatus, { label: string; tone: BadgeTone }> = {
  draft: { label: 'Rascunho', tone: 'neutral' },
  in_progress: { label: 'Em andamento', tone: 'info' },
  awaiting_approval: { label: 'Aguardando aprovação', tone: 'warning' },
  completed: { label: 'Concluído', tone: 'success' },
  archived: { label: 'Arquivado', tone: 'neutral' },
};

export const SCENE_STATUS_LABEL: Record<SceneStatus, { label: string; tone: BadgeTone }> = {
  draft: { label: 'Rascunho', tone: 'neutral' },
  keyframe_ready: { label: 'Keyframe pronto', tone: 'primary' },
  motion_ready: { label: 'Movimento ok', tone: 'info' },
  redraw_ready: { label: 'Redesenhado', tone: 'info' },
  qa_passed: { label: 'QA ok', tone: 'success' },
  qa_failed: { label: 'QA falhou', tone: 'danger' },
  clip_ready: { label: 'Clipe pronto', tone: 'info' },
  failed: { label: 'Falha', tone: 'danger' },
};

export const GATE_LABELS: Record<GateKey, string> = {
  storyboard: 'Roteiro',
  keyframes: 'Keyframes',
  final: 'Corte final',
};

export type GateDisplayStatus = 'approved' | 'invalidated' | 'pending' | 'rejected' | 'blocked';

export interface GateDisplay {
  status: GateDisplayStatus;
  label: string;
  tone: BadgeTone;
  /** Motivo quando bloqueado (ou aviso quando invalidado). */
  reason: string | null;
  canApprove: boolean;
  canReject: boolean;
}

const GATE_ORDER: GateKey[] = ['storyboard', 'keyframes', 'final'];

/** Motivo pelo qual o gate ainda não pode ser aprovado (null = pré-condições atendidas). */
export function gateBlockedReason(project: ProjectView, key: GateKey): string | null {
  const scenes = [...project.scenes].sort((a, b) => a.order - b.order);
  if (key === 'storyboard') {
    if (scenes.length === 0) return 'Adicione ao menos uma cena ao roteiro para poder aprovar.';
    let sum = 0;
    for (const scene of scenes) {
      const label = `Cena ${scene.order + 1}`;
      if (!scene.title.trim()) return `${label}: título vazio.`;
      if (!scene.action.trim()) return `${label}: preencha a ação (o que acontece na cena).`;
      if (!Number.isInteger(scene.durationSec) || scene.durationSec < 1 || scene.durationSec > 30) {
        return `${label}: duração deve ficar entre 1 e 30 s.`;
      }
      sum += scene.durationSec;
    }
    if (sum <= 0 || sum > 180) return `A soma das durações (${sum}s) precisa ficar entre 1 e 180 s.`;
    return null;
  }

  if (key === 'keyframes') {
    if (!project.gateValidity.storyboard) return 'Aprove o roteiro antes de aprovar os keyframes.';
    const missing = scenes.filter((scene) => !scene.keyframeAssetId);
    if (missing.length > 0) return `Gere os keyframes antes de aprovar (faltam ${missing.length} cena${missing.length === 1 ? '' : 's'}).`;
    return null;
  }

  // final
  if (!project.gateValidity.keyframes) return 'Aprove os keyframes antes de aprovar o corte final.';
  if (scenes.some((scene) => !scene.clipAssetId)) return 'Renderize todas as cenas antes de aprovar o corte final.';
  if (scenes.some((scene) => scene.qa.status === 'failed')) return 'Há cena com QA reprovada — refaça a cena antes de aprovar.';
  if (!project.finalAssetId) return 'Monte o vídeo final executando o fluxo.';
  return null;
}

/** Estado efetivo do gate para a UI (considerando hash atual, pré-requisitos e conteúdo). */
export function gateDisplay(project: ProjectView, key: GateKey): GateDisplay {
  const gate = project.gates[key];
  const valid = project.gateValidity[key];
  const blockedReason = gateBlockedReason(project, key);

  if (valid) {
    return { status: 'approved', label: 'Aprovado', tone: 'success', reason: null, canApprove: false, canReject: false };
  }
  if (gate.status === 'approved') {
    return {
      status: 'invalidated',
      label: 'Aprovação invalidada',
      tone: 'warning',
      reason: gate.note || 'O conteúdo mudou depois desta aprovação — aprove novamente o snapshot atual.',
      canApprove: blockedReason === null,
      canReject: false,
    };
  }
  if (gate.status === 'rejected') {
    return {
      status: 'rejected',
      label: 'Rejeitado',
      tone: 'danger',
      reason: gate.note || 'Rejeitado — edite o conteúdo e aprove de novo.',
      canApprove: blockedReason === null,
      canReject: true,
    };
  }
  if (blockedReason !== null) {
    return { status: 'blocked', label: 'Bloqueado', tone: 'neutral', reason: blockedReason, canApprove: false, canReject: false };
  }
  return {
    status: 'pending',
    label: 'Aguardando aprovação',
    tone: 'warning',
    reason: 'Revise o snapshot abaixo. Aprovar libera a próxima etapa do fluxo.',
    canApprove: true,
    canReject: true,
  };
}

export interface StepperStep {
  key: 'storyboard' | 'keyframes' | 'render' | 'final' | 'completed';
  label: string;
  state: 'done' | 'current' | 'pending';
}

/** Linha de etapas do projeto (não é grafo): Roteiro → Keyframes → Render → Corte final → Concluído. */
export function projectStepper(project: ProjectView): StepperStep[] {
  const storyboard = project.gateValidity.storyboard;
  const keyframes = project.gateValidity.keyframes;
  const render = project.scenes.length > 0 && project.scenes.every((scene) => Boolean(scene.clipAssetId)) && Boolean(project.finalAssetId);
  const final = project.gateValidity.final;
  const doneFlags = [storyboard, keyframes, render, final, project.status === 'completed'];
  const labels: Array<{ key: StepperStep['key']; label: string }> = [
    { key: 'storyboard', label: 'Roteiro' },
    { key: 'keyframes', label: 'Keyframes' },
    { key: 'render', label: 'Render' },
    { key: 'final', label: 'Corte final' },
    { key: 'completed', label: 'Concluído' },
  ];
  const firstPending = doneFlags.findIndex((done) => !done);
  return labels.map((item, index) => ({
    ...item,
    state: doneFlags[index] ? 'done' : index === firstPending ? 'current' : 'pending',
  }));
}

export function countPendingGates(project: ProjectView): number {
  return GATE_ORDER.filter((key) => {
    const display = gateDisplay(project, key);
    return display.status === 'pending' || display.status === 'rejected' || display.status === 'invalidated';
  }).length;
}

export function scenesSorted(scenes: SceneDoc[]): SceneDoc[] {
  return [...scenes].sort((a, b) => a.order - b.order);
}

export function sceneToDraft(scene: SceneDoc): {
  title: string;
  action: string;
  durationSec: number;
  camera: string;
  onScreenText: string;
  narration: string;
  prompt: string;
  negativePrompt: string;
  seed: string;
} {
  return {
    title: scene.title,
    action: scene.action,
    durationSec: scene.durationSec,
    camera: scene.camera,
    onScreenText: scene.onScreenText,
    narration: scene.narration,
    prompt: scene.prompt,
    negativePrompt: scene.negativePrompt,
    seed: scene.seed === null ? '' : String(scene.seed),
  };
}

export function emptySceneDraft(): {
  title: string;
  action: string;
  durationSec: number;
  camera: string;
  onScreenText: string;
  narration: string;
  prompt: string;
  negativePrompt: string;
  seed: string;
} {
  return {
    title: '',
    action: '',
    durationSec: 5,
    camera: '',
    onScreenText: '',
    narration: '',
    prompt: '',
    negativePrompt: '',
    seed: '',
  };
}

export function assetExtLabel(mime: string): string {
  if (mime.includes('svg')) return 'SVG';
  if (mime.includes('mp4')) return 'MP4';
  return mime.split('/')[1]?.toUpperCase() ?? 'ARQ';
}
