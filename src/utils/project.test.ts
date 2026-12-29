import { describe, expect, it } from 'vitest';
import { gateBlockedReason, gateDisplay, projectStepper } from './project.ts';
import type { GateDoc, ProjectView, SceneDoc } from '../types/project.ts';

function scene(overrides: Partial<SceneDoc> = {}): SceneDoc {
  return {
    sceneId: 's1',
    order: 0,
    title: 'Abertura',
    action: 'Mostrar o produto',
    durationSec: 5,
    camera: '',
    onScreenText: '',
    narration: '',
    prompt: 'produto na mesa',
    negativePrompt: '',
    seed: 1,
    refAssetIds: [],
    status: 'draft',
    keyframeAssetId: null,
    motionAssetId: null,
    redrawAssetId: null,
    clipAssetId: null,
    qa: { status: 'idle', score: null, checks: [], notes: [], checkedAt: null },
    error: null,
    version: 1,
    ...overrides,
  };
}

function gate(overrides: Partial<GateDoc> = {}): GateDoc {
  return { status: 'idle', hash: null, approvedAt: null, approvedBy: null, note: '', ...overrides };
}

function project(overrides: Partial<ProjectView> = {}): ProjectView {
  const now = '2026-12-29T12:00:00.000Z';
  return {
    projectId: 'p1',
    name: 'Projeto',
    description: '',
    status: 'in_progress',
    context: {
      briefing: '',
      objective: '',
      audience: '',
      tone: '',
      visualStyle: '',
      palette: [],
      negativePrompt: '',
      restrictions: [],
      characters: [],
      products: [],
    },
    format: { aspectRatio: '16:9', targetDurationSec: 30, fps: 24 },
    scenes: [scene()],
    gates: { storyboard: gate(), keyframes: gate(), final: gate() },
    workflow: { nodes: [], edges: [], updatedAt: null },
    finalAssetId: null,
    finalClipHash: null,
    referenceAssetIds: [],
    assets: {},
    activeJob: null,
    stats: { scenesTotal: 1, keyframesReady: 0, clipsReady: 0, qaPassed: 0, qaFailed: 0, durationSec: 5, progressPercent: 0 },
    hashes: { storyboard: 'hs', keyframes: 'hk', final: 'hf' },
    gateValidity: { storyboard: false, keyframes: false, final: false },
    createdAt: now,
    updatedAt: now,
    version: 1,
    ...overrides,
  };
}

describe('gateBlockedReason / gateDisplay', () => {
  it('roteiro sem cenas fica bloqueado; com cena válida fica pendente e aprovável', () => {
    const empty = project({ scenes: [] });
    expect(gateBlockedReason(empty, 'storyboard')).toContain('ao menos uma cena');
    expect(gateDisplay(empty, 'storyboard').status).toBe('blocked');

    const ready = project();
    const display = gateDisplay(ready, 'storyboard');
    expect(display.status).toBe('pending');
    expect(display.canApprove).toBe(true);
    expect(display.canReject).toBe(true);
  });

  it('keyframes e final ficam bloqueados até o gate anterior ser válido', () => {
    const p = project({ scenes: [scene({ keyframeAssetId: 'kf', clipAssetId: 'cl', qa: { status: 'passed', score: 1, checks: [], notes: [], checkedAt: null } })] });
    expect(gateDisplay(p, 'keyframes').status).toBe('blocked');
    expect(gateDisplay(p, 'keyframes').reason).toContain('Aprove o roteiro');
    p.gateValidity.storyboard = true;
    expect(gateDisplay(p, 'keyframes').status).toBe('pending');
    expect(gateDisplay(p, 'final').status).toBe('blocked');
    expect(gateDisplay(p, 'final').reason).toContain('Aprove os keyframes');
  });

  it('gate aprovado com hash divergente vira "invalidated" e pode ser reaprovado se as pré-condições permitirem', () => {
    const p = project({
      gates: { storyboard: gate({ status: 'approved', hash: 'antigo', note: '' }), keyframes: gate(), final: gate() },
      scenes: [],
    });
    const display = gateDisplay(p, 'storyboard');
    expect(display.status).toBe('invalidated');
    expect(display.canApprove).toBe(false); // sem cenas não dá para reaprovar
    p.gates.storyboard.hash = 'hs';
    p.gateValidity.storyboard = true;
    expect(gateDisplay(p, 'storyboard').status).toBe('approved');
  });

  it('gate rejeitado mostra motivo e permite rejeitar de novo/aprovar quando possível', () => {
    const p = project({ gates: { storyboard: gate({ status: 'rejected', note: 'Texto confuso' }), keyframes: gate(), final: gate() } });
    const display = gateDisplay(p, 'storyboard');
    expect(display.status).toBe('rejected');
    expect(display.reason).toBe('Texto confuso');
    expect(display.canApprove).toBe(true);
    expect(display.canReject).toBe(true);
  });

  it('corte final bloqueia se houver QA reprovada ou faltar clipe/final', () => {
    const p = project({
      gateValidity: { storyboard: true, keyframes: true, final: false },
      scenes: [scene({ clipAssetId: 'cl', qa: { status: 'failed', score: 0.4, checks: [], notes: [], checkedAt: null } })],
      finalAssetId: 'fin',
    });
    expect(gateBlockedReason(p, 'final')).toContain('QA reprovada');
    p.scenes[0]!.qa = { status: 'passed', score: 1, checks: [], notes: [], checkedAt: null };
    expect(gateBlockedReason(p, 'final')).toBeNull();
    expect(gateDisplay(p, 'final').status).toBe('pending');
  });
});

describe('projectStepper', () => {
  it('marca etapas concluídas e a primeira pendente como atual', () => {
    const p = project({ gateValidity: { storyboard: true, keyframes: false, final: false } });
    const steps = projectStepper(p);
    expect(steps.map((step) => step.state)).toEqual(['done', 'current', 'pending', 'pending', 'pending']);
  });

  it('projeto concluído deixa todas as etapas como done', () => {
    const p = project({
      status: 'completed',
      gateValidity: { storyboard: true, keyframes: true, final: true },
      scenes: [scene({ clipAssetId: 'cl' })],
      finalAssetId: 'fin',
    });
    expect(projectStepper(p).every((step) => step.state === 'done')).toBe(true);
  });
});
