import { deleteData, getData, postData } from './apiClient.ts';
import type { JobRecord } from '../types/job.ts';
import type { HubModelView } from '../types/hub.ts';

export const hubApi = {
  listModels(): Promise<HubModelView[]> {
    return getData<HubModelView[]>('/hub/models');
  },
  getModel(modelId: string): Promise<HubModelView> {
    return getData<HubModelView>(`/hub/models/${encodeURIComponent(modelId)}`);
  },
  install(modelId: string): Promise<{ job: JobRecord; model: HubModelView }> {
    return postData<{ job: JobRecord; model: HubModelView }>(`/hub/models/${encodeURIComponent(modelId)}/install`, {});
  },
  remove(modelId: string): Promise<{ modelId: string; removed: boolean; freedBytes: number }> {
    return deleteData<{ modelId: string; removed: boolean; freedBytes: number }>(`/hub/models/${encodeURIComponent(modelId)}`);
  },
};
