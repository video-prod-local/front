import { deleteData, getData, patchData, postData } from './apiClient.ts';
import type { EditorCreatePayload, EditorProjectView, EditorUpdatePayload } from '../types/editor.ts';
import type { AssetView } from '../types/asset.ts';
import type { JobRecord } from '../types/job.ts';

export const editorApi = {
  list(): Promise<{ items: EditorProjectView[] }> {
    return getData<{ items: EditorProjectView[] }>('/editor');
  },
  create(payload: EditorCreatePayload): Promise<EditorProjectView> {
    return postData<EditorProjectView>('/editor', payload);
  },
  get(editorProjectId: string): Promise<EditorProjectView> {
    return getData<EditorProjectView>(`/editor/${encodeURIComponent(editorProjectId)}`);
  },
  update(editorProjectId: string, payload: EditorUpdatePayload): Promise<EditorProjectView> {
    return patchData<EditorProjectView>(`/editor/${encodeURIComponent(editorProjectId)}`, payload);
  },
  remove(editorProjectId: string): Promise<{ editorProjectId: string; deleted: true }> {
    return deleteData<{ editorProjectId: string; deleted: true }>(`/editor/${encodeURIComponent(editorProjectId)}`);
  },
  exportVideo(editorProjectId: string): Promise<{ job: JobRecord; editorProject: EditorProjectView }> {
    return postData<{ job: JobRecord; editorProject: EditorProjectView }>(`/editor/${encodeURIComponent(editorProjectId)}/export`, {});
  },
  /** Extrai um frame do clipe (vídeo/imagem) como asset `reference` para usar no Gerador. */
  frame(editorProjectId: string, payload: { clipId: string; timeSec?: number }): Promise<AssetView> {
    return postData<AssetView>(`/editor/${encodeURIComponent(editorProjectId)}/frame`, payload, { timeout: 60_000 });
  },
  /** Transcreve um clipe de áudio com o Whisper local e gera legendas SRT (salvas no projeto por padrão). */
  transcribeSubtitles(
    editorProjectId: string,
    payload: { clipId?: string; language?: string; save?: boolean } = {},
  ): Promise<{ srt: string; text: string; cues: number; language: string; model: string; elapsedSec: number; saved: boolean; clipId: string }> {
    return postData(`/editor/${encodeURIComponent(editorProjectId)}/subtitles/transcribe`, payload, { timeout: 660_000 });
  },
};
