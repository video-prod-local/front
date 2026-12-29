export interface EngineStatus {
  version: string;
  environment: string;
  engine: { mode: 'mock' | 'comfy'; ok: boolean; isMock: boolean; note: string };
  comfy: { url: string; apiPrefix: string; ok: boolean; phase: string; note: string };
  catalog: {
    provider: string;
    engineMode: string;
    total: number;
    available: number;
    issues: Array<{ file: string; message: string }>;
  };
  ffmpeg: { available: boolean; version: string | null; drawtext: boolean; path: string };
  llm: { mode: string; baseUrl: string; model: string };
  qa: { mode: string };
  storage: { dir: string; dataFile: string };
  queue: { active: number; maxConcurrent: number; workerEnabled: boolean; pollMs: number };
  limits: { uploadMaxImageMb: number; queueMaxActivePerUser: number };
}
