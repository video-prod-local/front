import { describe, expect, it } from 'vitest';
import type { CatalogModel } from '../types/catalog.ts';
import { audioOptionLabel, audioParamSpecs, buildAudioParams, effectiveAudioValue } from './audio.ts';

const narratorModel: CatalogModel = {
  id: 'piper-pt-br',
  name: 'Narrador PT-BR (Piper)',
  kind: 'audio',
  status: 'active',
  licenseTier: 'open_permissive',
  minVramGb: 0,
  tags: [],
  description: '',
  prompt: { maxChars: 5000, supportsNegative: false },
  defaultMode: 't2a',
  params: [
    {
      name: 'voice',
      label: 'Voz',
      type: 'enum',
      options: ['faber', 'cadu', 'jeff', 'edresson', 'tugao'],
      labels: { faber: 'Faber — narrador (pt-BR)', cadu: 'Cadu — jovem (pt-BR)' },
      default: 'faber',
    },
    {
      name: 'emotion',
      label: 'Emoção',
      type: 'enum',
      options: ['neutro', 'alegre', 'empolgado'],
      labels: { neutro: 'Neutro', alegre: 'Alegre', empolgado: 'Empolgado' },
      default: 'neutro',
    },
    { name: 'emotionIntensity', label: 'Intensidade', type: 'float', min: 0.3, max: 1, step: 0.1, default: 0.7 },
    { name: 'speed', label: 'Velocidade', type: 'float', min: 0.6, max: 1.6, step: 0.05, default: 1 },
    { name: 'pitch', label: 'Tom', type: 'float', min: -6, max: 6, step: 0.5, default: 0 },
    { name: 'volume', label: 'Volume', type: 'float', min: -12, max: 12, step: 1, default: 0 },
    { name: 'sentencePauseMs', label: 'Pausa', type: 'int', min: 0, max: 1500, step: 50, default: 350 },
    // Parâmetro que não é de áudio (não deve entrar nos controles de narração)
    { name: 'quantization', label: 'Memória', type: 'enum', options: ['auto'], default: 'auto' },
  ],
  modes: [{ id: 't2a', label: 'Texto para narração', media: [] }],
  routes: [],
  available: true,
  unavailableReason: null,
  unavailableMessage: null,
  isMock: false,
  recommended: true,
  etaHint: 6,
};

describe('audio utils', () => {
  it('audioParamSpecs devolve só os parâmetros de narração, na ordem de exibição', () => {
    expect(audioParamSpecs(narratorModel).map((spec) => spec.name)).toEqual([
      'voice',
      'emotion',
      'emotionIntensity',
      'speed',
      'pitch',
      'volume',
      'sentencePauseMs',
    ]);
    expect(audioParamSpecs({ ...narratorModel, kind: 'image' })).toEqual([]);
  });

  it('effectiveAudioValue usa o rascunho e cai no default do catálogo', () => {
    const voice = narratorModel.params[0]!;
    expect(effectiveAudioValue(voice, {})).toBe('faber');
    expect(effectiveAudioValue(voice, { voice: 'cadu' })).toBe('cadu');
    expect(effectiveAudioValue(voice, { voice: '' })).toBe('faber');
  });

  it('buildAudioParams monta os params tipados (enum texto, float/int número) a partir do rascunho', () => {
    const specs = audioParamSpecs(narratorModel);
    expect(buildAudioParams(specs, {})).toEqual({
      voice: 'faber',
      emotion: 'neutro',
      emotionIntensity: 0.7,
      speed: 1,
      pitch: 0,
      volume: 0,
      sentencePauseMs: 350,
    });
    expect(
      buildAudioParams(specs, {
        voice: 'cadu',
        emotion: 'empolgado',
        emotionIntensity: '0.9',
        speed: '1.2',
        pitch: '-2',
        volume: '3',
        sentencePauseMs: '500',
      }),
    ).toEqual({
      voice: 'cadu',
      emotion: 'empolgado',
      emotionIntensity: 0.9,
      speed: 1.2,
      pitch: -2,
      volume: 3,
      sentencePauseMs: 500,
    });
  });

  it('audioOptionLabel mostra o rótulo legível do catálogo ou o de reserva', () => {
    expect(audioOptionLabel(narratorModel, 'voice', 'cadu')).toBe('Cadu — jovem (pt-BR)');
    expect(audioOptionLabel(narratorModel, 'emotion', 'alegre')).toBe('Alegre');
    expect(audioOptionLabel(null, 'voice', 'tugao')).toContain('Tugão');
    expect(audioOptionLabel(null, 'emotion', 'triste')).toBe('Triste');
  });
});
