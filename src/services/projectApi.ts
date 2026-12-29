import { deleteData, getData, postData } from './apiClient.ts';
import apiClient from './apiClient.ts';
import type { ApiListResponse } from '../types/api.ts';
import type { AssetView } from '../types/asset.ts';
import type { JobRecord } from '../types/job.ts';
import type { AspectRatio, GateKey, ProjectStatus, ProjectView } from '../types/project.ts';

export interface ProjectListParams {
  status?: ProjectStatus;
  limit?: number;
  cursor?: string;
}

export interface CreateProjectPayload {
  name: string;
  description?: string;
  format?: { aspectRatio?: AspectRatio; targetDurationSec?: number; fps?: number };
}

export interface ProjectUpdatePayload {
  name?: string;
  description?: string;
  context?: Record<string, unknown>;
  format?: { aspectRatio?: AspectRatio; targetDurationSec?: number; fps?: number };
}

export type ScenePayload = Partial<{
  title: string;
  action: string;
  durationSec: number;
  camera: string;
  onScreenText: string;
  narration: string;
  prompt: string;
  negativePrompt: string;
  seed: number | null;
  refAssetIds: string[];
}>;

export interface RunProjectResult {
  job: JobRecord;
  project: ProjectView;
}

export interface SaveTakePayload {
  projectId: string;
  sceneId?: string;
  target: 'keyframe' | 'clip' | 'reference';
  replace?: boolean;
}

export interface SaveTakeResult {
  project: ProjectView;
  asset: AssetView;
}

async function patchData<T>(url: string, body: unknown): Promise<T> {
  const response = await apiClient.patch<{ data: T }>(url, body);
  return response.data.data;
}

async function putData<T>(url: string, body: unknown): Promise<T> {
  const response = await apiClient.put<{ data: T }>(url, body);
  return response.data.data;
}

export const projectApi = {
  list(params: ProjectListParams = {}): Promise<ApiListResponse<ProjectView>> {
    return getData<ApiListResponse<ProjectView>>('/projects', { params });
  },
  create(payload: CreateProjectPayload): Promise<ProjectView> {
    return postData<ProjectView>('/projects', payload);
  },
  get(projectId: string): Promise<ProjectView> {
    return getData<ProjectView>(`/projects/${encodeURIComponent(projectId)}`);
  },
  update(projectId: string, payload: ProjectUpdatePayload): Promise<ProjectView> {
    return patchData<ProjectView>(`/projects/${encodeURIComponent(projectId)}`, payload);
  },
  remove(projectId: string): Promise<{ projectId: string; deleted: true }> {
    return deleteData<{ projectId: string; deleted: true }>(`/projects/${encodeURIComponent(projectId)}`);
  },
  addScene(projectId: string, payload: ScenePayload): Promise<ProjectView> {
    return postData<ProjectView>(`/projects/${encodeURIComponent(projectId)}/scenes`, payload);
  },
  updateScene(projectId: string, sceneId: string, payload: ScenePayload): Promise<ProjectView> {
    return patchData<ProjectView>(`/projects/${encodeURIComponent(projectId)}/scenes/${encodeURIComponent(sceneId)}`, payload);
  },
  deleteScene(projectId: string, sceneId: string): Promise<ProjectView> {
    return deleteData<ProjectView>(`/projects/${encodeURIComponent(projectId)}/scenes/${encodeURIComponent(sceneId)}`);
  },
  reorderScenes(projectId: string, sceneIds: string[]): Promise<ProjectView> {
    return putData<ProjectView>(`/projects/${encodeURIComponent(projectId)}/scenes/reorder`, { sceneIds });
  },
  rerunScene(projectId: string, sceneId: string, stage: 'keyframe' | 'render'): Promise<RunProjectResult> {
    return postData<RunProjectResult>(`/projects/${encodeURIComponent(projectId)}/scenes/${encodeURIComponent(sceneId)}/rerun`, { stage });
  },
  run(projectId: string, payload: { force?: boolean; fromNodeId?: string; autoApprove?: boolean } = {}): Promise<RunProjectResult> {
    return postData<RunProjectResult>(`/projects/${encodeURIComponent(projectId)}/run`, payload);
  },
  approveGate(projectId: string, gate: GateKey, note?: string): Promise<ProjectView> {
    return postData<ProjectView>(`/projects/${encodeURIComponent(projectId)}/gates/${gate}/approve`, note ? { note } : {});
  },
  rejectGate(projectId: string, gate: GateKey, note: string): Promise<ProjectView> {
    return postData<ProjectView>(`/projects/${encodeURIComponent(projectId)}/gates/${gate}/reject`, { note });
  },
  putWorkflow(projectId: string, workflow: unknown): Promise<ProjectView> {
    return putData<ProjectView>(`/projects/${encodeURIComponent(projectId)}/workflow`, workflow);
  },
  resetWorkflow(projectId: string): Promise<ProjectView> {
    return postData<ProjectView>(`/projects/${encodeURIComponent(projectId)}/workflow/reset`, {});
  },
};

export { patchData, putData };
