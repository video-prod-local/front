export interface EngineAutotune {
  hardware: {
    vramBudgetGb: number;
    vramTargetPercent?: number;
    ramTotalGb: number;
    ramAvailGb: number;
    cpuCores: number;
    platform: string;
    device: string;
    engineMode: string;
  };
  suggestions: {
    quantization: 'auto' | '8' | '4';
    videoDurationSec: number;
    videoResolution: string;
    audioModel: string;
    audioModelQuality: string;
    visionModel?: string;
    speechModel?: string;
    contextTokens: number;
  };
  note: string;
}

export interface EngineStatus {
  version: string;
  environment: string;
  engine: { mode: 'mock' | 'local'; ok: boolean; isMock: boolean; note: string };
  runtime: {
    engineMode: 'mock' | 'local';
    python: string;
    script: string;
    audioScript: string;
    libsDir: string;
    device: 'auto' | 'dml' | 'cpu';
    timeoutSec: number;
    modelsDir: string;
    installedModels: string[];
    vramBudgetGb: number;
    vramTargetPercent?: number;
    contextTokens: number;
    contextDir: string;
    forceTier: string | null;
    poolEnabled: boolean;
    idleUnloadSec: number;
    loadedModels: string[];
    memoryNote: string;
  };
  hub: {
    baseUrl: string;
    mirrorUrl: string | null;
    modelsDir: string;
    modelsRoot: string;
    total: number;
    installed: number;
    note: string;
  };
  catalog: {
    provider: string;
    engineMode: string;
    total: number;
    available: number;
    issues: Array<{ file: string; message: string }>;
  };
  ffmpeg: { available: boolean; version: string | null; drawtext: boolean; path: string };
  llm: { mode: string; model: string; script?: string };
  qa: { mode: string; model?: string };
  vlm?: { model: string; script: string; maxFrames: number };
  stt?: { model: string; script: string };
  upscaler?: {
    realesrgan: { available: boolean; exe: string; modelsDir: string; model: string; reason: string | null };
    fallback: string;
  };
  storage: { dir: string; dataFile: string };
  queue: { active: number; maxConcurrent: number; workerEnabled: boolean; pollMs: number };
  limits: { uploadMaxImageMb: number; uploadMaxVideoMb?: number; queueMaxActivePerUser: number };
}
