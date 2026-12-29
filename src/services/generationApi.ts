import { deleteData, getData, postData } from './apiClient.ts';
import type { ApiListResponse } from '../types/api.ts';
import type { GenerationCreatePayload, GenerationListParams, GenerationView } from '../types/generation.ts';
import type { SaveTakePayload, SaveTakeResult } from './projectApi.ts';

export const generationApi = {
  create(payload: GenerationCreatePayload, idempotencyKey?: string): Promise<GenerationView> {
    const headers = idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined;
    return postData<GenerationView>('/generations', payload, headers ? { headers } : undefined);
  },
  list(params: GenerationListParams = {}): Promise<ApiListResponse<GenerationView>> {
    return getData<ApiListResponse<GenerationView>>('/generations', { params });
  },
  get(generationId: string): Promise<GenerationView> {
    return getData<GenerationView>(`/generations/${encodeURIComponent(generationId)}`);
  },
  cancel(generationId: string): Promise<GenerationView> {
    return postData<GenerationView>(`/generations/${encodeURIComponent(generationId)}/cancel`, {});
  },
  remove(generationId: string): Promise<{ generationId: string; deleted: true }> {
    return deleteData<{ generationId: string; deleted: true }>(`/generations/${encodeURIComponent(generationId)}`);
  },
  saveToProject(generationId: string, payload: SaveTakePayload): Promise<SaveTakeResult> {
    return postData<SaveTakeResult>(`/generations/${encodeURIComponent(generationId)}/save-to-project`, payload);
  },
};
