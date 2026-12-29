export type ReferenceKind = 'image' | 'video' | 'audio' | 'link';

export interface ReferenceAnalysis {
  text: string;
  engine: 'transformers' | 'metadata';
  model: string | null;
  kind: 'image' | 'video' | 'link';
  frames: number;
  imageAnalysis?: string | null;
  elapsedSec: number;
  analyzedAt: string;
}

export interface ReferenceView {
  id: string;
  source: 'asset' | 'link';
  kind: ReferenceKind;
  title: string;
  url: string | null;
  thumbnailUrl: string | null;
  mime: string | null;
  bytes: number | null;
  mediaKind: 'image' | 'video' | 'audio' | null;
  siteName: string | null;
  analyzed: boolean;
  analysis: ReferenceAnalysis | null;
  createdAt: string;
  updatedAt: string;
}

export interface AnalyzeReferenceResult {
  reference: ReferenceView;
  warning: string | null;
}
