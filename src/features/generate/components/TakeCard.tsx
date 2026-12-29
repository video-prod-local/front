import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import {
  AlertTriangle,
  AudioLines,
  Ban,
  Copy,
  Download,
  FolderPlus,
  Image as ImageIcon,
  Repeat,
  Shuffle,
  Trash2,
  X,
} from 'lucide-react';
import type { AssetView } from '../../../types/asset.ts';
import type { GenerationStatus, GenerationView } from '../../../types/generation.ts';
import { generationApi } from '../../../services/generationApi.ts';
import { toApiError } from '../../../services/apiClient.ts';
import { Badge } from '../../../components/ui/Badge.tsx';
import type { BadgeTone } from '../../../components/ui/Badge.tsx';
import { Button } from '../../../components/ui/Button.tsx';
import { cn } from '../../../utils/cn.ts';
import { formatEta, formatRelative, formatSeed, truncate } from '../../../utils/format.ts';
import { ProgressPanel } from './ProgressPanel.tsx';
import { SaveToProjectDialog } from './SaveToProjectDialog.tsx';

const STATUS: Record<GenerationStatus, { label: string; tone: BadgeTone }> = {
  queued: { label: 'Na fila', tone: 'neutral' },
  running: { label: 'Gerando', tone: 'accent' },
  done: { label: 'Concluído', tone: 'success' },
  failed: { label: 'Falhou', tone: 'danger' },
  cancelled: { label: 'Cancelado', tone: 'neutral' },
};

function downloadAsset(asset: AssetView) {
  const anchor = document.createElement('a');
  anchor.href = asset.url;
  anchor.download = `${asset.kind}-${asset.generationId ?? asset.assetId}.${asset.mime.includes('svg') ? 'svg' : asset.mime.includes('mp4') ? 'mp4' : asset.mime.split('/')[1] ?? 'bin'}`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

export function TakeCard({
  generation: gen,
  onRepeat,
  onUseAsReference,
}: {
  generation: GenerationView;
  onRepeat: (gen: GenerationView, varySeed: boolean) => void;
  onUseAsReference: (asset: AssetView) => void;
}) {
  const queryClient = useQueryClient();
  const [expandedPrompt, setExpandedPrompt] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['generations'] });
    void queryClient.invalidateQueries({ queryKey: ['assets'] });
    void queryClient.invalidateQueries({ queryKey: ['jobs'] });
  };

  const cancelMutation = useMutation({
    mutationFn: () => generationApi.cancel(gen.generationId),
    onSuccess: () => {
      toast.message('Cancelamento solicitado.');
      invalidate();
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  const deleteMutation = useMutation({
    mutationFn: () => generationApi.remove(gen.generationId),
    onSuccess: () => {
      toast.success('Take excluído.');
      invalidate();
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  const status = STATUS[gen.status];
  const isActive = gen.status === 'queued' || gen.status === 'running';
  const firstImageOutput = gen.outputs.find((output) => output.mediaKind === 'image') ?? null;
  const seed = gen.params['seed'];
  const width = typeof gen.params['width'] === 'number' ? gen.params['width'] : undefined;
  const height = typeof gen.params['height'] === 'number' ? gen.params['height'] : undefined;
  const durationSec = typeof gen.params['durationSec'] === 'number' ? gen.params['durationSec'] : undefined;

  const copySeed = async () => {
    if (typeof seed !== 'number') return;
    try {
      await navigator.clipboard.writeText(String(seed));
      toast.success('Seed copiada.');
    } catch {
      toast.error('Não foi possível copiar a seed.');
    }
  };

  return (
    <article className="space-y-3 rounded-2xl border border-line bg-surface p-3.5 shadow-card" aria-label={`Take ${gen.modelName}`}>
      {/* Cabeçalho */}
      <header className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-sm font-semibold text-ink">{gen.modelName}</span>
            <Badge tone={gen.kind === 'video' ? 'info' : gen.kind === 'audio' ? 'accent' : 'primary'} className="uppercase">
              {gen.kind === 'video' ? 'Vídeo' : gen.kind === 'audio' ? 'Áudio' : 'Imagem'}
            </Badge>
          </div>
          <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-faint">
            <span className="font-mono">{gen.mode}</span>
            <span>·</span>
            <span>{formatRelative(gen.createdAt)}</span>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {gen.isMock ? (
            <Badge tone="warning" title="Gerado no modo simulado — não use como entrega final.">
              Simulado
            </Badge>
          ) : null}
          <Badge tone={status.tone} dot pulse={gen.status === 'running'}>
            {status.label}
          </Badge>
        </div>
      </header>

      {/* Faixa de mock */}
      {gen.isMock && gen.status === 'done' ? (
        <div className="flex items-center gap-2 rounded-lg border border-warning/30 bg-warning-soft px-2.5 py-1.5 text-[11px] font-medium text-warning">
          <AlertTriangle className="size-3.5 shrink-0" aria-hidden="true" />
          Simulado — não use como entrega final.
        </div>
      ) : null}

      {/* Corpo por estado */}
      {gen.status === 'queued' ? (
        <div className="space-y-1.5 rounded-xl bg-surface-2 px-3 py-3">
          <div className="flex items-center gap-2 text-xs text-muted">
            <span className="size-1.5 rounded-full bg-muted pulse-dot" aria-hidden="true" />
            {gen.message || 'Na fila…'}
          </div>
          {gen.etaSec !== null ? <div className="text-[11px] text-faint">Tempo estimado: {formatEta(gen.etaSec)}</div> : null}
        </div>
      ) : null}

      {gen.status === 'running' ? (
        <div className="rounded-xl bg-surface-2 px-3 py-3">
          <ProgressPanel
            progress={gen.progress}
            estimated={gen.progressEstimated}
            message={gen.message}
            etaSec={gen.etaSec}
            startedAt={gen.startedAt}
            previewUrl={gen.previewUrl}
          />
        </div>
      ) : null}

      {gen.status === 'failed' ? (
        <div className="space-y-2 rounded-xl border border-danger/30 bg-danger-soft px-3 py-3">
          <div className="text-xs font-medium text-danger">{gen.error?.message ?? 'Falha ao gerar o take.'}</div>
          {gen.error?.code ? <div className="font-mono text-[11px] text-danger/80">{gen.error.code}</div> : null}
          <div className="flex flex-wrap gap-2 pt-1">
            <Button size="sm" variant="secondary" onClick={() => onRepeat(gen, false)}>
              <Repeat className="size-3.5" aria-hidden="true" /> Tentar novamente
            </Button>
            <Link to="/engine">
              <Button size="sm" variant="ghost">
                Ver no Motor
              </Button>
            </Link>
          </div>
        </div>
      ) : null}

      {gen.status === 'cancelled' ? (
        <div className="flex items-center gap-2 rounded-xl bg-surface-2 px-3 py-3 text-xs text-muted">
          <Ban className="size-4" aria-hidden="true" /> Cancelado — nenhum arquivo foi gerado.
        </div>
      ) : null}

      {gen.status === 'done' && gen.outputs.length > 0 ? (
        <div className={`grid gap-2 ${gen.outputs.length > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}>
          {gen.outputs.map((asset) => (
            <div key={asset.assetId} className="relative overflow-hidden rounded-xl border border-line bg-black">
              {asset.mediaKind === 'video' ? (
                <video controls preload="metadata" playsInline src={asset.url} className="max-h-[340px] w-full bg-black" />
              ) : asset.mediaKind === 'audio' ? (
                <div className="flex items-center gap-2.5 bg-surface-2 p-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                    <AudioLines className="size-4" aria-hidden="true" />
                  </span>
                  <audio controls preload="metadata" src={asset.url} className="h-9 min-w-0 flex-1" />
                </div>
              ) : (
                <img src={asset.url} alt={truncate(gen.prompt || 'Take gerado', 80)} className="max-h-[340px] w-full object-contain" />
              )}
              {gen.isMock ? (
                <span className="pointer-events-none absolute left-2 top-2 rounded-md bg-warning/90 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#1b1408]">
                  Simulado
                </span>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}

      {/* Prompt / texto da narração */}
      {gen.prompt ? (
        <button
          type="button"
          onClick={() => setExpandedPrompt((value) => !value)}
          className="block w-full text-left text-xs text-muted hover:text-ink"
          title={expandedPrompt ? 'Recolher texto' : 'Ver texto completo'}
        >
          <span className={cn('block', !expandedPrompt && 'truncate')}>
            <span className="font-medium text-faint">{gen.kind === 'audio' ? 'Texto: ' : 'Prompt: '}</span>
            {gen.prompt}
          </span>
        </button>
      ) : null}

      {/* Metadados */}
      {gen.status === 'done' ? (
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[11px] text-muted">
          {typeof seed === 'number' ? (
            <button
              type="button"
              onClick={() => void copySeed()}
              className="inline-flex items-center gap-1 rounded-md border border-line bg-surface-2 px-1.5 py-0.5 text-accent transition-colors hover:border-accent/50"
              title="Copiar seed"
            >
              seed {formatSeed(seed)} <Copy className="size-3" aria-hidden="true" />
            </button>
          ) : null}
          {width && height ? (
            <span>
              {width}×{height}
            </span>
          ) : null}
          {durationSec !== undefined && gen.kind === 'video' ? <span>{durationSec}s</span> : null}
          {gen.kind === 'audio' ? (
            <>
              {typeof gen.outputs[0]?.meta.durationSec === 'number' ? <span>{Number(gen.outputs[0].meta.durationSec).toFixed(1)}s</span> : null}
              {typeof gen.params['voice'] === 'string' ? <span>voz {gen.params['voice']}</span> : null}
              {typeof gen.params['emotion'] === 'string' ? <span>{gen.params['emotion']}</span> : null}
              {typeof gen.params['speed'] === 'number' ? <span>{Number(gen.params['speed']).toFixed(2)}×</span> : null}
            </>
          ) : null}
          {gen.generationTimeMs !== null ? <span>{(gen.generationTimeMs / 1000).toFixed(1)}s</span> : null}
        </div>
      ) : null}

      {/* Avisos */}
      {gen.warnings.length > 0 && gen.status !== 'failed' ? (
        <div className="rounded-lg border border-warning/25 bg-warning-soft px-2.5 py-1.5 text-[11px] text-warning">{gen.warnings.join(' ')}</div>
      ) : null}

      {/* Ações */}
      <footer className="flex flex-wrap items-center gap-1.5 border-t border-line pt-2.5">
        {isActive ? (
          <Button
            size="sm"
            variant="danger"
            loading={cancelMutation.isPending || gen.message === 'Cancelando…'}
            disabled={gen.message === 'Cancelando…'}
            onClick={() => cancelMutation.mutate()}
          >
            <X className="size-3.5" aria-hidden="true" /> {gen.message === 'Cancelando…' ? 'Cancelando…' : 'Cancelar'}
          </Button>
        ) : null}

        {gen.status === 'done' ? (
          <>
            {gen.outputs[0] ? (
              <Button size="sm" variant="secondary" onClick={() => downloadAsset(gen.outputs[0] as AssetView)}>
                <Download className="size-3.5" aria-hidden="true" /> Baixar
              </Button>
            ) : null}
            <Button size="sm" variant="ghost" onClick={() => onRepeat(gen, false)} title="Gerar de novo com os mesmos parâmetros">
              <Repeat className="size-3.5" aria-hidden="true" /> Repetir
            </Button>
            {gen.kind !== 'audio' ? (
              <>
                <Button size="sm" variant="ghost" onClick={() => onRepeat(gen, true)} title="Mesmos parâmetros, nova seed">
                  <Shuffle className="size-3.5" aria-hidden="true" /> Variar seed
                </Button>
                {firstImageOutput ? (
                  <Button size="sm" variant="ghost" onClick={() => onUseAsReference(firstImageOutput)} title="Usar esta imagem como referência inicial no gerador">
                    <ImageIcon className="size-3.5" aria-hidden="true" /> Usar como referência
                  </Button>
                ) : null}
                <Button size="sm" variant="ghost" onClick={() => setSaveOpen(true)} title="Salvar este take em um projeto (keyframe, clipe ou referência)">
                  <FolderPlus className="size-3.5" aria-hidden="true" /> Salvar no projeto…
                </Button>
              </>
            ) : null}
          </>
        ) : null}

        {!isActive ? (
          <Button
            size="sm"
            variant="ghost"
            className="ml-auto text-danger hover:bg-danger/10 hover:text-danger"
            loading={deleteMutation.isPending}
            onClick={() => deleteMutation.mutate()}
            title="Excluir take"
          >
            <Trash2 className="size-3.5" aria-hidden="true" /> Excluir
          </Button>
        ) : null}
      </footer>

      {gen.status === 'done' && gen.kind !== 'audio' ? (
        <SaveToProjectDialog open={saveOpen} onClose={() => setSaveOpen(false)} generation={gen} />
      ) : null}
    </article>
  );
}

export default TakeCard;
