import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { GenerationKind } from '../types/catalog.ts';

export interface DraftFormat {
  aspectRatio: string;
  resolution: string;
  durationSec: number;
  /** Dimensões personalizadas de imagem (px). Ambos presentes = usa width×height no lugar de proporção+qualidade. */
  width?: number | null;
  height?: number | null;
}

/** Referência extra do passo 4 (imagem, vídeo ou link) analisada pelo VLM local. */
export interface DraftReference {
  /** assetId (imagem/vídeo enviado) ou referenceId (link). */
  id: string;
  source: 'asset' | 'link';
  kind: 'image' | 'video' | 'link';
  title: string;
  url: string | null;
  thumbnailUrl: string | null;
  /** Descrição gerada na análise — entra no prompt quando `include` e não vazia. */
  description: string;
  include: boolean;
  analyzed: boolean;
  warning?: string | null;
}

export interface DraftState {
  kind: GenerationKind;
  formatByKind: Record<GenerationKind, DraftFormat>;
  modelIdByKind: Record<GenerationKind, string | null>;
  prompt: string;
  negativePrompt: string;
  advanced: { seed: string; steps: string; quantization: string };
  /** Parâmetros de narração (voz, emoção, velocidade, tom, volume, pausas) como texto. */
  audioParams: Record<string, string>;
  /** role do slot → assetId (nunca guardamos blobs no localStorage). */
  media: Record<string, string | null>;
  /** Referências extras (imagem/vídeo/link) do passo 4 — análise vira texto no prompt. */
  references: DraftReference[];
  setKind: (kind: GenerationKind) => void;
  setFormat: (kind: GenerationKind, patch: Partial<DraftFormat>) => void;
  setModelId: (kind: GenerationKind, modelId: string | null) => void;
  setPrompt: (value: string) => void;
  setNegativePrompt: (value: string) => void;
  setAdvanced: (patch: Partial<{ seed: string; steps: string; quantization: string }>) => void;
  setAudioParam: (name: string, value: string) => void;
  resetAudioParams: () => void;
  setMediaRole: (role: string, assetId: string | null) => void;
  clearMedia: () => void;
  addReference: (reference: DraftReference) => void;
  updateReference: (id: string, patch: Partial<DraftReference>) => void;
  removeReference: (id: string) => void;
  clearReferences: () => void;
  resetAll: () => void;
}

const DEFAULT_FORMAT: Record<GenerationKind, DraftFormat> = {
  video: { aspectRatio: '16:9', resolution: '480p', durationSec: 5 },
  image: { aspectRatio: '16:9', resolution: '1024', durationSec: 5 },
  audio: { aspectRatio: '1:1', resolution: '512', durationSec: 5 },
};

const INITIAL = {
  kind: 'video' as GenerationKind,
  formatByKind: {
    video: { ...DEFAULT_FORMAT.video },
    image: { ...DEFAULT_FORMAT.image },
    audio: { ...DEFAULT_FORMAT.audio },
  },
  modelIdByKind: { video: null, image: null, audio: null } as Record<GenerationKind, string | null>,
  prompt: '',
  negativePrompt: '',
  advanced: { seed: '', steps: '', quantization: '' },
  audioParams: {} as Record<string, string>,
  media: {} as Record<string, string | null>,
  references: [] as DraftReference[],
};

export const useGenerationDraft = create<DraftState>()(
  persist(
    (set) => ({
      ...INITIAL,
      setKind: (kind) => set({ kind }),
      setFormat: (kind, patch) =>
        set((state) => ({
          formatByKind: { ...state.formatByKind, [kind]: { ...state.formatByKind[kind], ...patch } },
        })),
      setModelId: (kind, modelId) =>
        set((state) => ({ modelIdByKind: { ...state.modelIdByKind, [kind]: modelId } })),
      setPrompt: (value) => set({ prompt: value }),
      setNegativePrompt: (value) => set({ negativePrompt: value }),
      setAdvanced: (patch) => set((state) => ({ advanced: { ...state.advanced, ...patch } })),
      setAudioParam: (name, value) => set((state) => ({ audioParams: { ...state.audioParams, [name]: value } })),
      resetAudioParams: () => set({ audioParams: {} }),
      setMediaRole: (role, assetId) =>
        set((state) => {
          const next = { ...state.media };
          if (assetId) next[role] = assetId;
          else delete next[role];
          return { media: next };
        }),
      clearMedia: () => set({ media: {} }),
      addReference: (reference) =>
        set((state) => ({
          references: state.references.some((item) => item.id === reference.id)
            ? state.references.map((item) => (item.id === reference.id ? { ...item, ...reference } : item))
            : [...state.references, reference],
        })),
      updateReference: (id, patch) =>
        set((state) => ({ references: state.references.map((item) => (item.id === id ? { ...item, ...patch } : item)) })),
      removeReference: (id) => set((state) => ({ references: state.references.filter((item) => item.id !== id) })),
      clearReferences: () => set({ references: [] }),
      resetAll: () => set({ ...INITIAL }),
    }),
    {
      name: 'estudio-generate-draft',
      version: 4,
      // Mantém o rascunho salvo de versões anteriores (v1 sem quantization/áudio; v2 sem áudio; v3 sem referências extras).
      migrate: (persistedState) => {
        const base = (persistedState ?? {}) as Partial<DraftState>;
        const advanced = (base.advanced ?? {}) as Partial<DraftState['advanced']>;
        const formatByKind = (base.formatByKind ?? {}) as Partial<Record<GenerationKind, DraftFormat>>;
        const modelIdByKind = (base.modelIdByKind ?? {}) as Partial<Record<GenerationKind, string | null>>;
        return {
          ...base,
          formatByKind: {
            video: { ...DEFAULT_FORMAT.video, ...(formatByKind.video ?? {}) },
            image: { ...DEFAULT_FORMAT.image, ...(formatByKind.image ?? {}) },
            audio: { ...DEFAULT_FORMAT.audio, ...(formatByKind.audio ?? {}) },
          },
          modelIdByKind: {
            video: modelIdByKind.video ?? null,
            image: modelIdByKind.image ?? null,
            audio: modelIdByKind.audio ?? null,
          },
          advanced: {
            seed: advanced.seed ?? '',
            steps: advanced.steps ?? '',
            quantization: advanced.quantization ?? '',
          },
          audioParams: base.audioParams ?? {},
          references: Array.isArray(base.references) ? base.references : [],
        } as DraftState;
      },
      partialize: (state) => ({
        kind: state.kind,
        formatByKind: state.formatByKind,
        modelIdByKind: state.modelIdByKind,
        prompt: state.prompt,
        negativePrompt: state.negativePrompt,
        advanced: state.advanced,
        audioParams: state.audioParams,
        media: state.media,
        references: state.references,
      }),
    },
  ),
);
