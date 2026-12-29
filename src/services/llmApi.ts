import { postData } from './apiClient.ts';
import type { GenerationKind } from '../types/catalog.ts';

export interface EnhancePromptResult {
  enhanced: string;
  mode: 'local' | 'cloud' | 'template';
  model: string | null;
  note: string;
}

export const llmApi = {
  /** "Melhorar prompt": LLM local → nuvem (se houver chave) → template determinístico. */
  enhance(body: { kind: GenerationKind; prompt: string; modelId?: string }): Promise<EnhancePromptResult> {
    return postData<EnhancePromptResult>('/llm/enhance', body, { timeout: 180_000 });
  },
};
