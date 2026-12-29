import { deleteData, getData, postData } from './apiClient.ts';
import type { AnalyzeReferenceResult, ReferenceView } from '../types/reference.ts';

export const referenceApi = {
  /** Analisa uma referência (imagem/vídeo já enviado ou link) com o VLM local. */
  analyze(body: { assetId?: string; url?: string; force?: boolean }): Promise<AnalyzeReferenceResult> {
    return postData<AnalyzeReferenceResult>('/references/analyze', body, { timeout: 240_000 });
  },
  list(): Promise<{ items: ReferenceView[] }> {
    return getData<{ items: ReferenceView[] }>('/references');
  },
  removeLink(referenceId: string): Promise<{ referenceId: string; deleted: true }> {
    return deleteData<{ referenceId: string; deleted: true }>(`/references/${encodeURIComponent(referenceId)}`);
  },
};
