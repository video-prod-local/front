import { describe, expect, it } from 'vitest';
import type { CatalogModel } from '../types/catalog.ts';
import { allowedRoles, pickMode } from './mode.ts';

const model = {
  id: 'mock-video',
  name: 'Vídeo simulado',
  kind: 'video',
  status: 'active',
  licenseTier: 'open_permissive',
  minVramGb: 0,
  tags: [],
  description: '',
  prompt: { maxChars: 2000, supportsNegative: false },
  defaultMode: 't2v',
  params: [],
  modes: [
    { id: 't2v', label: 'Texto para vídeo', media: [] },
    { id: 'i2v', label: 'Imagem para vídeo', media: [{ role: 'start_image', kinds: ['image'], label: 'Imagem inicial', required: true }] },
    {
      id: 'flf2v',
      label: 'Primeira e última',
      media: [
        { role: 'start_image', kinds: ['image'], label: 'Primeira imagem', required: true },
        { role: 'end_image', kinds: ['image'], label: 'Última imagem', required: true },
      ],
    },
  ],
  routes: [],
  available: true,
  unavailableReason: null,
  unavailableMessage: null,
  isMock: true,
  recommended: true,
  etaHint: 6,
} satisfies CatalogModel;

describe('pickMode', () => {
  it('sem mídias usa o modo texto (defaultMode)', () => {
    const result = pickMode(model, []);
    expect(result.mode.id).toBe('t2v');
    expect(result.missingMedia).toEqual([]);
  });

  it('com imagem inicial escolhe i2v', () => {
    const result = pickMode(model, ['start_image']);
    expect(result.mode.id).toBe('i2v');
  });

  it('com primeira e última imagem escolhe flf2v', () => {
    const result = pickMode(model, ['start_image', 'end_image']);
    expect(result.mode.id).toBe('flf2v');
  });

  it('com mídia incompleta informa o que falta', () => {
    const result = pickMode(model, ['end_image']);
    expect(result.mode.id).toBe('flf2v');
    expect(result.missingMedia).toEqual(['start_image']);
  });

  it('allowedRoles lista os papéis aceitos por qualquer modo', () => {
    expect([...allowedRoles(model)].sort()).toEqual(['end_image', 'start_image']);
  });
});
