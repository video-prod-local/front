import apiClient, { deleteData, getData, postData } from './apiClient.ts';
import type { ApiListResponse } from '../types/api.ts';
import type { AssetView } from '../types/asset.ts';
import type { JobRecord } from '../types/job.ts';

export interface AssetListParams {
  kind?: string;
  type?: 'image' | 'video' | 'audio';
  limit?: number;
  cursor?: string;
}

export const assetApi = {
  async upload(file: File, onProgress?: (percent: number) => void): Promise<AssetView> {
    const form = new FormData();
    form.append('file', file, file.name);
    const response = await apiClient.post<{ success: boolean; data: AssetView }>('/assets', form, {
      timeout: 120_000,
      onUploadProgress: (event) => {
        if (onProgress && event.total) onProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
      },
    });
    return response.data.data;
  },
  list(params: AssetListParams = {}): Promise<ApiListResponse<AssetView>> {
    return getData<ApiListResponse<AssetView>>('/assets', { params });
  },
  get(assetId: string): Promise<AssetView> {
    return getData<AssetView>(`/assets/${encodeURIComponent(assetId)}`);
  },
  remove(assetId: string): Promise<{ assetId: string; deleted: true }> {
    return deleteData<{ assetId: string; deleted: true }>(`/assets/${encodeURIComponent(assetId)}`);
  },
  /** Ampliação (upscale 2×/4×) de imagem/vídeo via ffmpeg (job `asset_upscale`). */
  upscale(assetId: string, factor: 2 | 4): Promise<{ job: JobRecord; asset: AssetView }> {
    return postData<{ job: JobRecord; asset: AssetView }>(`/assets/${encodeURIComponent(assetId)}/upscale`, { factor });
  },
};
