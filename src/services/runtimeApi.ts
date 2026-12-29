import { getData, postData } from './apiClient.ts';
import type { LoadedModelView, LoadModelPayload, RuntimeModelsResponse } from '../types/runtime.ts';

export const runtimeApi = {
  status(): Promise<RuntimeModelsResponse> {
    return getData<RuntimeModelsResponse>('/runtime/models');
  },
  load(modelId: string, payload: LoadModelPayload): Promise<{ loaded: boolean; model: LoadedModelView }> {
    return postData<{ loaded: boolean; model: LoadedModelView }>(`/runtime/models/${encodeURIComponent(modelId)}/load`, payload);
  },
  unload(modelId: string): Promise<{ modelId: string; unloaded: boolean }> {
    return postData<{ modelId: string; unloaded: boolean }>(`/runtime/models/${encodeURIComponent(modelId)}/unload`, {});
  },
  unloadAll(): Promise<{ unloaded: number }> {
    return postData<{ unloaded: number }>('/runtime/models/unload-all', {});
  },
};
