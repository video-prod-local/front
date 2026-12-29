import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { GenerationKind } from '../types/catalog.ts';

export interface DraftFormat {
  aspectRatio: string;
  resolution: string;
  durationSec: number;
}

export interface DraftState {
  kind: GenerationKind;
  formatByKind: Record<GenerationKind, DraftFormat>;
  modelIdByKind: Record<GenerationKind, string | null>;
  prompt: string;
  negativePrompt: string;
  advanced: { seed: string; steps: string; quantization: string };
  /** role do slot → assetId (nunca guardamos blobs no localStorage). */
  media: Record<string, string | null>;
  setKind: (kind: GenerationKind) => void;
  setFormat: (kind: GenerationKind, patch: Partial<DraftFormat>) => void;
  setModelId: (kind: GenerationKind, modelId: string | null) => void;
  setPrompt: (value: string) => void;
  setNegativePrompt: (value: string) => void;
  setAdvanced: (patch: Partial<{ seed: string; steps: string; quantization: string }>) => void;
  setMediaRole: (role: string, assetId: string | null) => void;
  clearMedia: () => void;
  resetAll: () => void;
}

const DEFAULT_FORMAT: Record<GenerationKind, DraftFormat> = {
  video: { aspectRatio: '16:9', resolution: '480p', durationSec: 5 },
  image: { aspectRatio: '16:9', resolution: '1024', durationSec: 5 },
};

const INITIAL = {
  kind: 'video' as GenerationKind,
  formatByKind: {
    video: { ...DEFAULT_FORMAT.video },
    image: { ...DEFAULT_FORMAT.image },
  },
  modelIdByKind: { video: null, image: null } as Record<GenerationKind, string | null>,
  prompt: '',
  negativePrompt: '',
  advanced: { seed: '', steps: '', quantization: '' },
  media: {} as Record<string, string | null>,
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
      setMediaRole: (role, assetId) =>
        set((state) => {
          const next = { ...state.media };
          if (assetId) next[role] = assetId;
          else delete next[role];
          return { media: next };
        }),
      clearMedia: () => set({ media: {} }),
      resetAll: () => set({ ...INITIAL }),
    }),
    {
      name: 'estudio-generate-draft',
      version: 2,
      // Mantém o rascunho salvo da versão 1 (sem quantization) em vez de descartá-lo.
      migrate: (persistedState) => {
        const base = (persistedState ?? {}) as Partial<DraftState>;
        const advanced = (base.advanced ?? {}) as Partial<DraftState['advanced']>;
        return {
          ...base,
          advanced: {
            seed: advanced.seed ?? '',
            steps: advanced.steps ?? '',
            quantization: advanced.quantization ?? '',
          },
        } as DraftState;
      },
      partialize: (state) => ({
        kind: state.kind,
        formatByKind: state.formatByKind,
        modelIdByKind: state.modelIdByKind,
        prompt: state.prompt,
        negativePrompt: state.negativePrompt,
        advanced: state.advanced,
        media: state.media,
      }),
    },
  ),
);
