import { getData } from './apiClient.ts';
import type { EngineAutotune, EngineStatus } from '../types/engine.ts';

export const engineApi = {
  status(): Promise<EngineStatus> {
    return getData<EngineStatus>('/engine/status');
  },
  autotune(): Promise<EngineAutotune> {
    return getData<EngineAutotune>('/engine/autotune');
  },
};
