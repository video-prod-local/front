import { useQuery } from '@tanstack/react-query';
import { engineApi } from '../services/engineApi.ts';

export function useEngineStatus() {
  return useQuery({
    queryKey: ['engine', 'status'],
    queryFn: () => engineApi.status(),
    refetchInterval: 10_000,
    staleTime: 5_000,
    retry: 1,
  });
}
