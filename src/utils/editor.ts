import type { EditorClip } from '../types/editor.ts';

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function createClipId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return `c-${Date.now()}-${Math.floor(Math.random() * 1e9)}`;
}

/**
 * Divide um clipe em dois no ponto `atSec` (segundos a partir do início do
 * clipe; padrão = metade da duração). O clipe da direita herda asset/texto,
 * velocidade e volume, desloca o trecho inicial (`trimStartSec`) conforme a
 * velocidade e começa sem transição; o da esquerda mantém a transição original.
 */
export function splitClipInTwo(clip: EditorClip, atSec?: number): [EditorClip, EditorClip] {
  const minDur = 0.25;
  const maxLeft = Math.max(minDur, round3(clip.durationSec - minDur));
  const leftDuration = Math.min(maxLeft, Math.max(minDur, round3(atSec ?? clip.durationSec / 2)));
  const rightDuration = Math.max(minDur, round3(clip.durationSec - leftDuration));
  const speed = Number.isFinite(clip.speed) && clip.speed > 0 ? clip.speed : 1;
  const trimShift = clip.kind === 'video' || clip.kind === 'audio' ? round3(leftDuration * speed) : 0;
  const left: EditorClip = { ...clip, durationSec: leftDuration };
  const right: EditorClip = {
    ...clip,
    clipId: createClipId(),
    startSec: round3(clip.startSec + leftDuration),
    durationSec: rightDuration,
    trimStartSec: round3(clip.trimStartSec + trimShift),
    transition: 'none',
  };
  return [left, right];
}

/** Conta blocos de legenda válidos (com seta `-->`) num texto SRT. */
export function countSrtCues(srt: string): number {
  const matches = String(srt ?? '').match(/-->/g);
  return matches ? matches.length : 0;
}
