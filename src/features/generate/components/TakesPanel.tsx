import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Clapperboard } from 'lucide-react';
import type { AssetView } from '../../../types/asset.ts';
import type { GenerationKind } from '../../../types/catalog.ts';
import type { GenerationView } from '../../../types/generation.ts';
import { generationApi } from '../../../services/generationApi.ts';
import { toApiError } from '../../../services/apiClient.ts';
import { SegmentedControl } from '../../../components/ui/SegmentedControl.tsx';
import { EmptyState } from '../../../components/ui/EmptyState.tsx';
import { Skeleton } from '../../../components/ui/Skeleton.tsx';
import { Button } from '../../../components/ui/Button.tsx';
import { TakeCard } from './TakeCard.tsx';

type Filter = 'all' | GenerationKind;

export function TakesPanel({
  onRepeat,
  onUseAsReference,
}: {
  onRepeat: (gen: GenerationView, varySeed: boolean) => void;
  onUseAsReference: (asset: AssetView) => void;
}) {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<Filter>('all');
  const [limit, setLimit] = useState(10);
  const hadActiveRef = useRef(false);

  const query = useQuery({
    queryKey: ['generations', 'recent', filter, limit],
    queryFn: () =>
      generationApi.list({
        limit,
        ...(filter === 'all' ? {} : { kind: filter }),
      }),
    refetchInterval: (queryState) => {
      const items = queryState.state.data?.items ?? [];
      return items.some((item) => item.status === 'queued' || item.status === 'running') ? 1000 : false;
    },
  });

  const items = query.data?.items ?? [];
  const activeCount = items.filter((item) => item.status === 'queued' || item.status === 'running').length;

  useEffect(() => {
    // Quando o último take ativo termina, atualiza biblioteca/fila/status do motor.
    if (activeCount > 0) {
      hadActiveRef.current = true;
      return;
    }
    if (hadActiveRef.current) {
      hadActiveRef.current = false;
      void queryClient.invalidateQueries({ queryKey: ['assets'] });
      void queryClient.invalidateQueries({ queryKey: ['jobs'] });
      void queryClient.invalidateQueries({ queryKey: ['engine', 'status'] });
    }
  }, [activeCount, queryClient]);

  return (
    <section aria-label="Takes gerados" className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-baseline gap-2">
          <h2 className="font-display text-base font-semibold text-ink">Takes</h2>
          {activeCount > 0 ? (
            <span className="text-[11px] font-medium text-accent">{activeCount} em andamento</span>
          ) : items.length > 0 ? (
            <span className="text-[11px] text-faint">{items.length} recente{items.length === 1 ? '' : 's'}</span>
          ) : null}
        </div>
        <SegmentedControl<Filter>
          ariaLabel="Filtrar takes"
          size="sm"
          value={filter}
          onChange={(value) => {
            setFilter(value);
            setLimit(10);
          }}
          options={[
            { value: 'all', label: 'Todos' },
            { value: 'video', label: 'Vídeos' },
            { value: 'image', label: 'Imagens' },
            { value: 'audio', label: 'Áudios' },
          ]}
        />
      </div>

      {query.isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-44 w-full rounded-2xl" />
          <Skeleton className="h-44 w-full rounded-2xl" />
        </div>
      ) : query.isError ? (
        <div className="rounded-2xl border border-danger/30 bg-danger-soft p-4 text-xs text-danger">
          <p className="font-medium">Não foi possível carregar os takes.</p>
          <p className="mt-0.5 opacity-90">{toApiError(query.error).message}</p>
          <Button size="sm" variant="secondary" className="mt-3" onClick={() => void query.refetch()}>
            Tentar novamente
          </Button>
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={Clapperboard}
          title="Nada por aqui ainda"
          description="Descreva uma cena no formulário ao lado e clique em Gerar. O take aparece aqui com o progresso ao vivo."
          className="bg-surface/40 py-12"
        />
      ) : (
        <>
          <div className="space-y-3">
            {items.map((gen) => (
              <TakeCard key={gen.generationId} generation={gen} onRepeat={onRepeat} onUseAsReference={onUseAsReference} />
            ))}
          </div>
          {items.length >= limit ? (
            <Button variant="outline" fullWidth onClick={() => setLimit((value) => Math.min(50, value + 10))}>
              Carregar mais
            </Button>
          ) : null}
        </>
      )}
    </section>
  );
}

export default TakesPanel;
