import { getData, postData } from './apiClient.ts';
import type { CatalogModel, CatalogPlan, GenerationKind } from '../types/catalog.ts';

export interface PlanPayload {
  kind: GenerationKind;
  modelId: string;
  mode?: string;
  params?: Record<string, unknown>;
  media: Array<{ role: string }>;
  prompt?: string;
}

export const catalogApi = {
  listModels(kind?: GenerationKind): Promise<CatalogModel[]> {
    return getData<CatalogModel[]>('/catalog/models', { params: kind ? { kind } : {} });
  },
  getModel(modelId: string): Promise<CatalogModel> {
    return getData<CatalogModel>(`/catalog/models/${encodeURIComponent(modelId)}`);
  },
  plan(payload: PlanPayload): Promise<CatalogPlan> {
    return postData<CatalogPlan>('/catalog/plan', payload);
  },
};
