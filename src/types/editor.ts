import type { AssetView } from './asset.ts';
import type { JobRecord } from './job.ts';
import type { AspectRatio } from './project.ts';

export type EditorTrack = 'video' | 'text' | 'audio';
export type EditorClipKind = 'video' | 'image' | 'audio' | 'text';
export type EditorResolution = '480p' | '720p';
export type EditorFontSize = 'small' | 'medium' | 'large';
export type EditorTextPosition = 'top' | 'center' | 'bottom';
export type EditorTransition = 'none' | 'fade';

export interface EditorClip {
  clipId: string;
  track: EditorTrack;
  kind: EditorClipKind;
  assetId: string | null;
  startSec: number;
  trimStartSec: number;
  durationSec: number;
  volume: number;
  speed: number;
  text: string;
  fontSize: EditorFontSize;
  position: EditorTextPosition;
  /** Transição do clipe de vídeo/imagem (texto/áudio usam sempre 'none'). */
  transition: EditorTransition;
  name: string;
}

export type EditorClipInput = Omit<Partial<EditorClip>, 'track' | 'kind' | 'startSec' | 'durationSec'> & {
  track: EditorTrack;
  kind: EditorClipKind;
  startSec: number;
  durationSec: number;
};

export interface EditorProjectView {
  editorProjectId: string;
  name: string;
  aspectRatio: AspectRatio;
  resolution: EditorResolution;
  fps: number;
  clips: EditorClip[];
  /** Legendas em SRT (opcional) — gravadas com drawtext do ffmpeg na exportação. */
  subtitles: string;
  exportAssetId: string | null;
  assets: Record<string, AssetView>;
  durationSec: number;
  activeJob: JobRecord | null;
  createdAt: string;
  updatedAt: string;
  version: number;
}

export interface EditorCreatePayload {
  name: string;
  aspectRatio?: AspectRatio;
  resolution?: EditorResolution;
  fps?: 24 | 30;
}

export interface EditorUpdatePayload {
  name?: string;
  aspectRatio?: AspectRatio;
  resolution?: EditorResolution;
  fps?: 24 | 30;
  clips?: EditorClipInput[];
  subtitles?: string;
}
