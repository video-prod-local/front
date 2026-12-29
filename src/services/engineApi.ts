import { getData } from './apiClient.ts';
import type { EngineStatus } from '../types/engine.ts';

export const engineApi = {
  status(): Promise<EngineStatus> {
    return getData<EngineStatus>('/engine/status');
  },
};
