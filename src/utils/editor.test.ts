import { describe, expect, it } from 'vitest';
import type { EditorClip } from '../types/editor.ts';
import { countSrtCues, splitClipInTwo } from './editor.ts';

function makeClip(overrides: Partial<EditorClip> = {}): EditorClip {
  return {
    clipId: 'clip-1',
    track: 'video',
    kind: 'video',
    assetId: 'asset-1',
    startSec: 2,
    trimStartSec: 1,
    durationSec: 4,
    volume: 1,
    speed: 1,
    text: '',
    fontSize: 'medium',
    position: 'bottom',
    transition: 'fade',
    name: 'Clipe',
    ...overrides,
  };
}

describe('splitClipInTwo', () => {
  it('divide vídeo ao meio deslocando trim, início e transição', () => {
    const [left, right] = splitClipInTwo(makeClip());
    expect(left.clipId).toBe('clip-1');
    expect(left.startSec).toBe(2);
    expect(left.durationSec).toBe(2);
    expect(left.trimStartSec).toBe(1);
    expect(left.transition).toBe('fade');
    expect(right.clipId).not.toBe('clip-1');
    expect(right.startSec).toBe(4);
    expect(right.durationSec).toBe(2);
    expect(right.trimStartSec).toBe(3);
    expect(right.transition).toBe('none');
    expect(right.assetId).toBe('asset-1');
  });

  it('considera a velocidade no trim (2×) e aceita ponto de corte explícito', () => {
    const [left, right] = splitClipInTwo(makeClip({ kind: 'audio', track: 'audio', speed: 2, durationSec: 3 }), 1);
    expect(left.durationSec).toBe(1);
    expect(right.startSec).toBe(3);
    expect(right.durationSec).toBe(2);
    expect(right.trimStartSec).toBe(3); // 1 s * 2× = 2 s no arquivo + 1 s original
    expect(left.track).toBe('audio');
  });

  it('imagem/texto não deslocam trim e respeitam duração mínima', () => {
    const [left, right] = splitClipInTwo(makeClip({ kind: 'image', trimStartSec: 0, durationSec: 0.4 }), 0.1);
    expect(left.durationSec).toBe(0.25);
    expect(right.durationSec).toBe(0.25);
    expect(right.trimStartSec).toBe(0);
    expect(right.startSec).toBe(2.25);
  });
});

describe('countSrtCues', () => {
  it('conta apenas setas de tempo', () => {
    expect(countSrtCues('')).toBe(0);
    expect(countSrtCues('sem legenda')).toBe(0);
    expect(countSrtCues('1\n00:00:00,000 --> 00:00:01,000\nOi\n\n2\n00:00:01,000 --> 00:00:02,000\nTchau\n')).toBe(2);
  });
});
