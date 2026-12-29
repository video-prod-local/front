import { deleteData, getData, putData } from './apiClient.ts';
import type { ApiKeyProviderView, ApiKeysListResult } from '../types/settings.ts';

export const settingsApi = {
  listKeys(): Promise<ApiKeysListResult> {
    return getData<ApiKeysListResult>('/settings/api-keys');
  },
  saveKey(providerId: string, apiKey: string): Promise<ApiKeyProviderView> {
    return putData<ApiKeyProviderView>(`/settings/api-keys/${encodeURIComponent(providerId)}`, { apiKey });
  },
  removeKey(providerId: string): Promise<{ provider: string; removed: boolean }> {
    return deleteData<{ provider: string; removed: boolean }>(`/settings/api-keys/${encodeURIComponent(providerId)}`);
  },
};
