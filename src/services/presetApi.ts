import { deleteData, getData, postData } from './apiClient.ts';
import type { PresetCreatePayload, PresetRecord } from '../types/preset.ts';

export const presetApi = {
  list(): Promise<PresetRecord[]> {
    return getData<PresetRecord[]>('/presets');
  },
  create(payload: PresetCreatePayload): Promise<PresetRecord> {
    return postData<PresetRecord>('/presets', payload);
  },
  remove(presetId: string): Promise<{ presetId: string; deleted: true }> {
    return deleteData<{ presetId: string; deleted: true }>(`/presets/${encodeURIComponent(presetId)}`);
  },
};
