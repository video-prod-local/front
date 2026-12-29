import { useMemo, useState } from 'react';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { AudioLines, Download, Image as ImageIcon, Images, Loader2, Maximize2, Trash2 } from 'lucide-react';
import type { AssetView } from '../../../types/asset.ts';
import { assetApi } from '../../../services/assetApi.ts';
import { generationApi } from '../../../services/generationApi.ts';
import { toApiError } from '../../../services/apiClient.ts';
import { useGenerationDraft } from '../../../stores/generationDraftStore.ts';
import { Badge } from '../../../components/ui/Badge.tsx';
import { Button } from '../../../components/ui/Button.tsx';
import { EmptyState } from '../../../components/ui/EmptyState.tsx';
import { SegmentedControl } from '../../../components/ui/SegmentedControl.tsx';
import { Skeleton } from '../../../components/ui/Skeleton.tsx';
import { formatRelative, truncate } from '../../../utils/format.ts';

type Filter = 'all' | 'video' | 'image' | 'audio' | 'reference';

const FILTER_LABEL: Record<Filter, string> = {
  all: 'Tudo',
  video: 'Vídeos',
  image: 'Imagens',
  audio: 'Áudios',
  reference: 'Referências',
};

function assetLabel(asset: AssetView): string {
  if (asset.kind === 'upload' || asset.kind === 'reference') return asset.originalName ?? 'Referência';
  return truncate(String(asset.meta.prompt ?? 'Take gerado'), 70);
}

function assetKindLabel(asset: AssetView): string {
  if (asset.kind === 'upload' || asset.kind === 'reference') return 'Referência';
  return asset.mediaKind === 'video' ? 'Vídeo' : asset.mediaKind === 'audio' ? 'Áudio' : 'Imagem';
}

function fileName(asset: AssetView): string {
  const ext = asset.mime.includes('svg')
    ? 'svg'
    : asset.mime.includes('mp4')
      ? 'mp4'
      : asset.mime.includes('wav')
        ? 'wav'
        : (asset.mime.split('/')[1] ?? 'bin');
  return `${asset.kind}-${asset.generationId ?? asset.assetId}.${ext}`;
}

export default function LibraryPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const draft = useGenerationDraft();
  const [filter, setFilter] = useState<Filter>('all');

  const query = useInfiniteQuery({
    queryKey: ['library', 'assets', filter],
    queryFn: ({ pageParam }) =>
      assetApi.list({
        limit: 24,
        ...(pageParam ? { cursor: pageParam } : {}),
        ...(filter === 'video' ? { type: 'video' as const } : {}),
        ...(filter === 'image' ? { type: 'image' as const } : {}),
        ...(filter === 'audio' ? { type: 'audio' as const } : {}),
        ...(filter === 'reference' ? { kind: 'upload' } : {}),
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });

  const items = useMemo(() => {
    // A biblioteca lista takes avulsos e referências; assets de projeto ficam no workspace do projeto.
    const flat = (query.data?.pages.flatMap((page) => page.items) ?? []).filter((asset) => !asset.projectId);
    if (filter === 'image') return flat.filter((asset) => asset.kind !== 'upload' && asset.kind !== 'reference');
    return flat;
  }, [query.data, filter]);

  const deleteMutation = useMutation({
    mutationFn: async (asset: AssetView) => {
      if (asset.generationId) {
        try {
          return await generationApi.remove(asset.generationId);
        } catch (error) {
          if (toApiError(error).status !== 404) throw error;
        }
      }
      return assetApi.remove(asset.assetId);
    },
    onSuccess: () => {
      toast.success('Item excluído da biblioteca.');
      void queryClient.invalidateQueries({ queryKey: ['library'] });
      void queryClient.invalidateQueries({ queryKey: ['assets'] });
      void queryClient.invalidateQueries({ queryKey: ['generations'] });
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  const upscaleMutation = useMutation({
    mutationFn: ({ assetId, factor }: { assetId: string; factor: 2 | 4 }) => assetApi.upscale(assetId, factor),
    onSuccess: (_result, variables) => {
      toast.success(`Ampliação ${variables.factor}× enfileirada — o novo arquivo aparece na Biblioteca em instantes.`);
      window.setTimeout(() => void queryClient.invalidateQueries({ queryKey: ['library'] }), 1500);
      window.setTimeout(() => void queryClient.invalidateQueries({ queryKey: ['library'] }), 5000);
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  const download = (asset: AssetView) => {
    const anchor = document.createElement('a');
    anchor.href = asset.url;
    anchor.download = fileName(asset);
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  };

  const useAsReference = (asset: AssetView) => {
    draft.setMediaRole('start_image', asset.assetId);
    toast.success('Imagem adicionada como referência inicial no gerador.');
    navigate('/generate');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold text-ink">Biblioteca</h2>
          <p className="mt-1 text-sm text-muted">Takes gerados e imagens de referência ficam guardados aqui, na sua máquina.</p>
        </div>
        <SegmentedControl<Filter>
          ariaLabel="Filtrar biblioteca"
          value={filter}
          onChange={setFilter}
          options={(Object.keys(FILTER_LABEL) as Filter[]).map((value) => ({ value, label: FILTER_LABEL[value] }))}
        />
      </div>

      {query.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-64 w-full rounded-2xl" />
          ))}
        </div>
      ) : query.isError ? (
        <div className="rounded-2xl border border-danger/30 bg-danger-soft p-4 text-xs text-danger">
          <p className="font-medium">Não foi possível carregar a biblioteca.</p>
          <p className="mt-0.5 opacity-90">{toApiError(query.error).message}</p>
          <Button size="sm" variant="secondary" className="mt-3" onClick={() => void query.refetch()}>
            Tentar novamente
          </Button>
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={Images}
          title="Biblioteca vazia"
          description="Gere seu primeiro take em Gerar — imagens, vídeos e narrações concluídos aparecem aqui automaticamente, e as referências enviadas também."
          action={<Button onClick={() => navigate('/generate')}>Ir para Gerar</Button>}
          className="bg-surface/40 py-14"
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {items.map((asset) => {
              const isReference = asset.kind === 'upload' || asset.kind === 'reference';
              return (
                <article key={asset.assetId} className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
                  <div
                    className={`relative flex aspect-video items-center justify-center overflow-hidden ${asset.mediaKind === 'audio' ? 'bg-surface-2' : 'bg-black'}`}
                  >
                    {asset.mediaKind === 'video' ? (
                      <video controls preload="metadata" playsInline src={asset.url} className="h-full w-full object-contain" />
                    ) : asset.mediaKind === 'audio' ? (
                      <div className="flex w-full flex-col items-center gap-2 px-4">
                        <AudioLines className="size-7 text-primary" aria-hidden="true" />
                        <audio controls preload="metadata" src={asset.url} className="w-full" />
                      </div>
                    ) : (
                      <img src={asset.url} alt={assetLabel(asset)} className="h-full w-full object-cover" loading="lazy" />
                    )}
                    <div className="pointer-events-none absolute left-2 top-2 flex gap-1.5">
                      <Badge tone={isReference ? 'neutral' : asset.mediaKind === 'video' ? 'info' : asset.mediaKind === 'audio' ? 'accent' : 'primary'}>
                        {assetKindLabel(asset)}
                      </Badge>
                      {asset.meta.mock ? <Badge tone="warning">Simulado</Badge> : null}
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col gap-2 p-3.5">
                    <p className="line-clamp-2 text-xs text-ink" title={assetLabel(asset)}>
                      {assetLabel(asset)}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-faint">
                      <span>{formatRelative(asset.createdAt)}</span>
                      {asset.meta.mock ? <span className="text-warning">· não usar como entrega</span> : null}
                      {typeof asset.meta.width === 'number' && typeof asset.meta.height === 'number' ? (
                        <span className="font-mono">
                          · {asset.meta.width}×{asset.meta.height}
                        </span>
                      ) : null}
                      {typeof asset.meta.durationSec === 'number' ? <span className="font-mono">· {asset.meta.durationSec}s</span> : null}
                    </div>

                    <div className="mt-auto flex flex-wrap items-center gap-1.5 border-t border-line pt-2.5">
                      <Button size="sm" variant="secondary" onClick={() => download(asset)}>
                        <Download className="size-3.5" aria-hidden="true" /> Baixar
                      </Button>
                      {asset.mediaKind === 'image' ? (
                        <Button size="sm" variant="ghost" onClick={() => useAsReference(asset)} title="Usar como imagem inicial no gerador">
                          <ImageIcon className="size-3.5" aria-hidden="true" /> Usar como referência
                        </Button>
                      ) : null}
                      {(asset.mediaKind === 'image' || asset.mediaKind === 'video') && asset.mime !== 'image/svg+xml' ? (
                        <>
                          {([2, 4] as const).map((factor) => (
                            <Button
                              key={factor}
                              size="sm"
                              variant="ghost"
                              loading={
                                upscaleMutation.isPending &&
                                upscaleMutation.variables?.assetId === asset.assetId &&
                                upscaleMutation.variables?.factor === factor
                              }
                              onClick={() => upscaleMutation.mutate({ assetId: asset.assetId, factor })}
                              title={`Ampliar ${factor}× — imagens usam Real-ESRGAN se configurado (senão ffmpeg/lanczos); vídeos usam ffmpeg/lanczos; cria uma cópia na Biblioteca`}
                            >
                              <Maximize2 className="size-3.5" aria-hidden="true" /> {factor}×
                            </Button>
                          ))}
                        </>
                      ) : null}
                      <Button
                        size="sm"
                        variant="ghost"
                        className="ml-auto text-danger hover:bg-danger/10 hover:text-danger"
                        loading={deleteMutation.isPending && deleteMutation.variables?.assetId === asset.assetId}
                        onClick={() => deleteMutation.mutate(asset)}
                        title="Excluir da biblioteca"
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" /> Excluir
                      </Button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {query.hasNextPage ? (
            <div className="flex justify-center">
              <Button variant="outline" onClick={() => void query.fetchNextPage()} loading={query.isFetchingNextPage}>
                {query.isFetchingNextPage ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
                Carregar mais
              </Button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
