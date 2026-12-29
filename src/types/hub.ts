import type { JobRecord } from './job.ts';

export interface HubModelView {
  modelId: string;
  name: string;
  kind: 'video' | 'image';
  description: string;
  licenseTier: 'open_permissive' | 'open_restricted' | 'non_commercial';
  minVramGb: number;
  status: 'active' | 'preview' | 'disabled';
  tags: string[];
  runtime: { pipeline: string; precision: string } | null;
  repo: string | null;
  revision: string | null;
  sourceUrl: string | null;
  notes: string | null;
  filesTotal: number;
  sizeBytes: number | null;
  installed: boolean;
  missingFiles: string[];
  localPath: string | null;
  activeJob: JobRecord | null;
  lastJob: JobRecord | null;
}
