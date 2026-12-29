import type { CatalogModel, ParamSpec } from '../types/catalog.ts';

// Parâmetros de narração (TTS) exibidos no Gerador Guiado para modelos de áudio.
export const AUDIO_BASIC_PARAMS = ['voice', 'emotion', 'emotionIntensity', 'speed'] as const;
export const AUDIO_EXTRA_PARAMS = ['pitch', 'volume', 'sentencePauseMs'] as const;
export const AUDIO_PARAM_ORDER = [...AUDIO_BASIC_PARAMS, ...AUDIO_EXTRA_PARAMS] as const;

export const VOICE_FALLBACK_LABELS: Record<string, string> = {
  faber: 'Faber — narrador (pt-BR)',
  cadu: 'Cadu — jovem (pt-BR)',
  jeff: 'Jeff — grave (pt-BR)',
  edresson: 'Edresson — natural (pt-BR)',
  tugao: 'Tugão — Portugal (pt-PT)',
  simulada: 'Simulada (bipes)',
};

export const EMOTION_FALLBACK_LABELS: Record<string, string> = {
  neutro: 'Neutro',
  alegre: 'Alegre',
  empolgado: 'Empolgado',
  serio: 'Sério',
  triste: 'Triste',
  calmo: 'Calmo',
  suspense: 'Suspense',
  sussurro: 'Sussurro',
};

/** Specs de áudio do modelo (na ordem de exibição: voz, emoção, intensidade, velocidade, tom, volume, pausa). */
export function audioParamSpecs(model: CatalogModel | null): ParamSpec[] {
  if (!model || model.kind !== 'audio') return [];
  const byName = new Map(model.params.map((param) => [param.name, param] as const));
  return AUDIO_PARAM_ORDER.map((name) => byName.get(name)).filter((spec): spec is ParamSpec => Boolean(spec));
}

/** Valor efetivo (string) de um parâmetro de áudio: o escolhido no rascunho ou o default do catálogo. */
export function effectiveAudioValue(spec: ParamSpec, values: Record<string, string>): string {
  const chosen = values[spec.name];
  if (chosen !== undefined && chosen !== '') return chosen;
  if (spec.default !== undefined && spec.default !== null) return String(spec.default);
  if (spec.min !== undefined) return String(spec.min);
  if (spec.options && spec.options.length > 0) return String(spec.options[0]);
  return '';
}

/** Converte o rascunho de áudio nos params tipados que vão para o plano e para o take. */
export function buildAudioParams(specs: ParamSpec[], values: Record<string, string>): Record<string, unknown> {
  const params: Record<string, unknown> = {};
  for (const spec of specs) {
    const raw = effectiveAudioValue(spec, values);
    if (raw === '') continue;
    if (spec.type === 'float' || spec.type === 'int') {
      const numeric = Number(raw);
      params[spec.name] = Number.isFinite(numeric) ? numeric : raw;
    } else if (spec.type === 'bool') {
      params[spec.name] = raw === 'true';
    } else {
      params[spec.name] = raw;
    }
  }
  return params;
}

/** Rótulo legível de voz/emoção (para o resumo e o TakeCard). */
export function audioOptionLabel(model: CatalogModel | null, paramName: 'voice' | 'emotion', value: unknown): string {
  const raw = String(value ?? '');
  if (!raw) return '';
  const spec = model?.params.find((param) => param.name === paramName);
  const fromCatalog = spec?.labels?.[raw];
  if (fromCatalog) return fromCatalog;
  const fallback = paramName === 'voice' ? VOICE_FALLBACK_LABELS[raw] : EMOTION_FALLBACK_LABELS[raw];
  return fallback ?? raw;
}
