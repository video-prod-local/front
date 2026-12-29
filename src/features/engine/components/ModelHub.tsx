import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  AlertTriangle,
  AudioLines,
  Captions,
  CheckCircle2,
  Download,
  Eject,
  Eye,
  ExternalLink,
  Gauge,
  HardDriveDownload,
  Image as ImageIcon,
  MessageSquareText,
  Play,
  RefreshCw,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type { HubModelView } from '../../../types/hub.ts';
import type { QuantizationOption } from '../../../types/runtime.ts';
import { hubApi } from '../../../services/hubApi.ts';
import { runtimeApi } from '../../../services/runtimeApi.ts';
import { jobApi } from '../../../services/jobApi.ts';
import { toApiError } from '../../../services/apiClient.ts';
import { Badge } from '../../../components/ui/Badge.tsx';
import type { BadgeTone } from '../../../components/ui/Badge.tsx';
import { Button } from '../../../components/ui/Button.tsx';
import { Card, CardHeader } from '../../../components/ui/Card.tsx';
import { Modal } from '../../../components/ui/Modal.tsx';
import { Progress } from '../../../components/ui/Progress.tsx';
import { Skeleton } from '../../../components/ui/Skeleton.tsx';
import { formatBytes, formatEta, formatRelative } from '../../../utils/format.ts';
import { cn } from '../../../utils/cn.ts';

const LICENSE_LABEL: Record<HubModelView['licenseTier'], string> = {
  open_permissive: 'Licença aberta',
  open_restricted: 'Licença com restrições (OpenRAIL)',
  non_commercial: 'Não comercial',
};

const KIND_INFO: Record<HubModelView['kind'], { label: string; tone: BadgeTone }> = {
  image: { label: 'Imagem', tone: 'primary' },
  audio: { label: 'Áudio', tone: 'accent' },
  video: { label: 'Vídeo', tone: 'info' },
  text: { label: 'Texto (LLM)', tone: 'neutral' },
  vision: { label: 'Visão (VLM)', tone: 'accent' },
  speech: { label: 'Fala (STT)', tone: 'info' },
};

const SPEED_INFO: Record<'fast' | 'medium' | 'slow', { label: string; tone: BadgeTone }> = {
  fast: { label: 'Rápido', tone: 'success' },
  medium: { label: 'Médio', tone: 'neutral' },
  slow: { label: 'Lento', tone: 'warning' },
};

const PIPELINE_LABEL: Record<string, string> = {
  sd15: 'SD 1.5 (diffusers)',
  'sd15-lcm': 'SD 1.5 LCM (4–8 passos)',
  'sd-turbo': 'SD-Turbo (1–4 passos)',
  sdxl: 'SDXL (diffusers, até 1024 px) — modelo grande quantizável (8 bits ≈ 16 bits)',
  animatediff: 'AnimateDiff Lightning (vídeo curto 2–10 s · 8 fps)',
  piper: 'Piper TTS (ONNX, CPU)',
  kokoro: 'Kokoro-82M (ONNX, CPU, 24 kHz)',
  llm: 'LLM local (transformers, CPU) — roteiro/QA de projetos',
  vlm: 'VLM local (transformers, CPU) — analisa referências',
  stt: 'Whisper (STT, CPU) — transcrição e legendas SRT no Editor',
};

type ExplorerFilter = 'all' | 'recommended' | 'image' | 'video' | 'audio' | 'vision' | 'speech' | 'unfiltered' | 'installed';

const FILTERS: Array<{ value: ExplorerFilter; label: string }> = [
  { value: 'all', label: 'Todos' },
  { value: 'recommended', label: 'Recomendados' },
  { value: 'image', label: 'Imagem' },
  { value: 'video', label: 'Vídeo' },
  { value: 'audio', label: 'Áudio' },
  { value: 'vision', label: 'Visão' },
  { value: 'speech', label: 'Fala' },
  { value: 'unfiltered', label: 'Sem filtro (18+)' },
  { value: 'installed', label: 'Instalados' },
];

const QUANT_OPTIONS: Array<{ value: QuantizationOption; label: string }> = [
  { value: 'auto', label: 'Automático (melhor plano que couber)' },
  { value: '16', label: '16 bits — fp16 original (melhor qualidade)' },
  { value: '8', label: '8 bits — recomendado para economizar VRAM (≈ 16 bits)' },
  { value: '4', label: '4 bits — experimental (qualidade menor)' },
  { value: '2', label: '2 bits — experimental (ruído)' },
  { value: '1', label: '1 bit — experimental (ruído)' },
];

function pipelineLabel(pipeline: string | null): string {
  if (!pipeline) return '—';
  return PIPELINE_LABEL[pipeline] ?? pipeline;
}

export function ModelHub() {
  const queryClient = useQueryClient();
  const [removeTarget, setRemoveTarget] = useState<HubModelView | null>(null);
  const [loadTarget, setLoadTarget] = useState<HubModelView | null>(null);
  const [quantization, setQuantization] = useState<QuantizationOption>('auto');
  const [contextTokens, setContextTokens] = useState('2048');
  const [filter, setFilter] = useState<ExplorerFilter>('all');
  const hadActiveRef = useRef(false);

  const query = useQuery({
    queryKey: ['hub', 'models'],
    queryFn: () => hubApi.listModels(),
    refetchInterval: (queryState) => ((queryState.state.data ?? []).some((model) => model.activeJob) ? 1000 : 5000),
  });
  const runtimeQuery = useQuery({
    queryKey: ['runtime', 'models'],
    queryFn: () => runtimeApi.status(),
    refetchInterval: 5000,
  });
  const models = query.data ?? [];
  const pool = runtimeQuery.data?.pool;
  const hasActive = models.some((model) => Boolean(model.activeJob));

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ['hub', 'models'] });
    void queryClient.invalidateQueries({ queryKey: ['runtime', 'models'] });
    void queryClient.invalidateQueries({ queryKey: ['engine', 'status'] });
    void queryClient.invalidateQueries({ queryKey: ['catalog'] });
    void queryClient.invalidateQueries({ queryKey: ['jobs'] });
  };

  useEffect(() => {
    if (hasActive) {
      hadActiveRef.current = true;
      return;
    }
    if (hadActiveRef.current) {
      hadActiveRef.current = false;
      invalidateAll();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasActive]);

  const installMutation = useMutation({
    mutationFn: (modelId: string) => hubApi.install(modelId),
    onSuccess: () => {
      hadActiveRef.current = true;
      toast.success('Download iniciado — o progresso aparece aqui.');
      invalidateAll();
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  const removeMutation = useMutation({
    mutationFn: (modelId: string) => hubApi.remove(modelId),
    onSuccess: (result) => {
      setRemoveTarget(null);
      toast.success(result.removed ? `Modelo removido (${formatBytes(result.freedBytes)} liberados).` : 'O modelo já não estava instalado.');
      invalidateAll();
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  const cancelMutation = useMutation({
    mutationFn: (jobId: string) => jobApi.cancel(jobId),
    onSuccess: () => {
      toast.message('Cancelamento solicitado.');
      invalidateAll();
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  const loadMutation = useMutation({
    mutationFn: (target: { modelId: string; quantization: QuantizationOption; contextTokens: number }) =>
      runtimeApi.load(target.modelId, { quantization: target.quantization, contextTokens: target.contextTokens }),
    onSuccess: (result) => {
      const loaded = result.model;
      toast.success(`"${loaded.name}" carregado (${loaded.quantizationBits} bits · ${loaded.contextTokens} tokens · ${loaded.memoryTierLabel || loaded.memoryTier}).`);
      setLoadTarget(null);
      invalidateAll();
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  const unloadMutation = useMutation({
    mutationFn: (modelId: string) => runtimeApi.unload(modelId),
    onSuccess: (result) => {
      toast.success(result.unloaded ? `Modelo "${result.modelId}" ejetado — memória liberada.` : 'O modelo já não estava carregado.');
      invalidateAll();
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  const openLoadModal = (model: HubModelView) => {
    setQuantization('auto');
    setContextTokens(String(pool?.contextTokens ?? 2048));
    setLoadTarget(model);
  };

  const submitLoad = () => {
    if (!loadTarget) return;
    const tokens = Number(contextTokens);
    if (!Number.isFinite(tokens) || tokens < 256 || tokens > 32768) {
      toast.error('O contexto (tokens) deve estar entre 256 e 32768.');
      return;
    }
    loadMutation.mutate({ modelId: loadTarget.modelId, quantization, contextTokens: Math.round(tokens) });
  };

  const visibleModels = models.filter((model) => {
    if (filter === 'recommended') return model.recommended;
    if (filter === 'image' || filter === 'video' || filter === 'audio' || filter === 'vision' || filter === 'speech') return model.kind === filter;
    if (filter === 'unfiltered') return model.unfiltered;
    if (filter === 'installed') return model.installed;
    return true;
  });

  const installedCount = models.filter((model) => model.installed).length;
  const loadedCount = models.filter((model) => model.loaded).length;

  return (
    <Card className="p-4">
      <CardHeader
        title="Explorador de modelos compatíveis"
        description="Modelos que o nosso runtime executa (imagem SD 1.5/LCM/Turbo e narração Piper), com especialidades, peso e recomendação. Baixe uma vez direto do Hugging Face; depois de instalado, gerar não usa internet."
        icon={<HardDriveDownload className="size-4" aria-hidden="true" />}
        action={
          <Button size="sm" variant="ghost" onClick={() => void query.refetch()} loading={query.isFetching} title="Atualizar estados">
            <RefreshCw className="size-3.5" aria-hidden="true" /> Atualizar
          </Button>
        }
      />

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filtrar modelos">
          {FILTERS.map((item) => (
            <button
              key={item.value}
              type="button"
              role="tab"
              aria-selected={filter === item.value}
              onClick={() => setFilter(item.value)}
              className={cn(
                'rounded-full border px-3 py-1 text-[11px] font-medium transition-colors',
                filter === item.value
                  ? 'border-primary bg-primary-soft text-primary'
                  : 'border-line bg-surface-2/60 text-muted hover:border-line-strong hover:text-ink',
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
        <span className="text-[11px] text-faint">
          {installedCount} instalado(s) · {loadedCount} carregado(s) na memória
        </span>
      </div>

      <div className="mt-3 space-y-3">
        {query.isLoading ? (
          <>
            <Skeleton className="h-36 w-full rounded-xl" />
            <Skeleton className="h-36 w-full rounded-xl" />
          </>
        ) : query.isError ? (
          <div className="rounded-xl border border-danger/30 bg-danger-soft p-3 text-xs text-danger">
            <p className="font-medium">Não foi possível carregar o Hub de modelos.</p>
            <p className="mt-0.5 opacity-90">{toApiError(query.error).message}</p>
            <Button size="sm" variant="secondary" className="mt-2" onClick={() => void query.refetch()}>
              Tentar novamente
            </Button>
          </div>
        ) : visibleModels.length === 0 ? (
          <p className="rounded-xl border border-dashed border-line px-3 py-6 text-center text-xs text-muted">
            Nenhum modelo neste filtro. Troque para “Todos” ou veja em <code className="font-mono">catalog/models/*.yaml</code> os modelos compatíveis com o runtime.
          </p>
        ) : (
          visibleModels.map((model) => {
            const activeJob = model.activeJob;
            const failedJob = !activeJob && !model.installed && model.lastJob?.status === 'failed' ? model.lastJob : null;
            const installing = Boolean(activeJob);
            const cancelling = cancelMutation.isPending && cancelMutation.variables === activeJob?.jobId;
            const eta =
              activeJob?.status === 'running' && activeJob.progress > 2
                ? Math.round(((Date.now() - Date.parse(activeJob.startedAt ?? activeJob.createdAt)) / 1000) * ((100 - activeJob.progress) / Math.max(1, activeJob.progress)))
                : null;
            const kindInfo = KIND_INFO[model.kind];
            const KindIcon =
              model.kind === 'audio'
                ? AudioLines
                : model.kind === 'video'
                  ? Play
                  : model.kind === 'text'
                    ? MessageSquareText
                    : model.kind === 'vision'
                      ? Eye
                      : model.kind === 'speech'
                        ? Captions
                        : ImageIcon;
            const loaded = model.loaded;
            const canLoad =
              model.installed &&
              model.pipelineSupported &&
              (model.kind === 'image' || (model.kind === 'video' && model.pipeline === 'animatediff'));
            const loadingThis = loadMutation.isPending && loadMutation.variables?.modelId === model.modelId;

            return (
              <div key={model.modelId} className="rounded-xl border border-line bg-surface-2/50 p-3.5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h3 className="text-sm font-semibold text-ink">{model.name}</h3>
                      <Badge tone={kindInfo.tone}>
                        <KindIcon className="size-3" aria-hidden="true" /> {kindInfo.label}
                      </Badge>
                      {model.recommended ? (
                        <Badge tone="primary">
                          <Star className="size-3" aria-hidden="true" /> Recomendado
                        </Badge>
                      ) : null}
                      {model.unfiltered ? <Badge tone="warning">Sem filtro · 18+</Badge> : null}
                      {model.speed ? (
                        <Badge tone={SPEED_INFO[model.speed].tone}>
                          <Gauge className="size-3" aria-hidden="true" /> {SPEED_INFO[model.speed].label}
                        </Badge>
                      ) : null}
                      {!model.pipelineSupported ? <Badge tone="warning">Em breve</Badge> : null}
                      {loaded ? (
                        <Badge tone="success">
                          <CheckCircle2 className="size-3" aria-hidden="true" /> Carregado · {loaded.quantizationBits} bits
                        </Badge>
                      ) : null}
                      {model.installed ? (
                        <Badge tone="success">
                          <CheckCircle2 className="size-3" aria-hidden="true" /> Instalado
                        </Badge>
                      ) : installing ? (
                        <Badge tone="accent" dot pulse>
                          {activeJob?.status === 'queued' ? 'Na fila' : 'Baixando'}
                        </Badge>
                      ) : failedJob ? (
                        <Badge tone="danger">Falhou</Badge>
                      ) : (
                        <Badge tone="neutral">Não instalado</Badge>
                      )}
                    </div>

                    <p className="mt-1.5 text-xs leading-relaxed text-muted">{model.description}</p>
                    {model.unfiltered ? (
                      <p className="mt-2 rounded-lg border border-warning/25 bg-warning-soft px-2.5 py-1.5 text-[11px] leading-relaxed text-warning">
                        Modelo da comunidade sem filtro de conteúdo — use com responsabilidade: apenas maiores de 18 anos, conteúdo legal e consentido; não gere
                        conteúdo com menores ou pessoas reais sem consentimento.
                      </p>
                    ) : null}

                    {model.recommendation ? (
                      <p className="mt-2 rounded-lg border border-primary/20 bg-primary-soft/60 px-2.5 py-1.5 text-[11px] leading-relaxed text-ink">
                        <span className="font-semibold text-primary">Quando escolher: </span>
                        {model.recommendation}
                      </p>
                    ) : null}

                    {model.specialties.length > 0 ? (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {model.specialties.map((specialty) => (
                          <span key={specialty} className="rounded-md border border-line bg-surface px-1.5 py-0.5 text-[10px] font-medium text-muted">
                            {specialty}
                          </span>
                        ))}
                      </div>
                    ) : null}

                    <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-faint">
                      <span className="inline-flex items-center gap-1 font-medium text-muted">
                        <HardDriveDownload className="size-3" aria-hidden="true" />
                        {model.sizeBytes ? formatBytes(model.sizeBytes) : 'tamanho calculado ao baixar'}
                      </span>
                      <span>· {model.filesTotal} arquivo(s)</span>
                      <span>· {model.minVramGb > 0 ? `VRAM mín. ${model.minVramGb} GB` : 'CPU — sem VRAM'}</span>
                      <span>· como roda: {pipelineLabel(model.pipeline)}</span>
                      <Badge tone="neutral">{LICENSE_LABEL[model.licenseTier]}</Badge>
                      {model.installed && model.lastJob?.finishedAt ? <span>· instalado {formatRelative(model.lastJob.finishedAt)}</span> : null}
                    </div>
                    {model.repo ? (
                      <div className="mt-1 text-[11px] text-faint">
                        Origem:{' '}
                        {model.sourceUrl ? (
                          <a href={model.sourceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-mono text-primary hover:underline">
                            {model.repo} <ExternalLink className="size-3" aria-hidden="true" />
                          </a>
                        ) : (
                          <span className="font-mono">{model.repo}</span>
                        )}
                      </div>
                    ) : null}
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {canLoad && loaded ? (
                      <>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => openLoadModal(model)}
                          loading={loadingThis}
                          title="Carregar de novo com outra quantização/contexto"
                        >
                          <RefreshCw className="size-3.5" aria-hidden="true" /> Recarregar…
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          loading={unloadMutation.isPending && unloadMutation.variables === model.modelId}
                          disabled={loaded.busy}
                          onClick={() => unloadMutation.mutate(model.modelId)}
                          title={loaded.busy ? 'Aguarde o take em andamento terminar' : 'Ejetar (liberar VRAM/RAM)'}
                        >
                          <Eject className="size-3.5" aria-hidden="true" /> Ejetar
                        </Button>
                      </>
                    ) : canLoad && !loaded ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => openLoadModal(model)}
                        loading={loadingThis}
                        title="Carregar na memória com quantização e contexto escolhidos (estilo LM Studio)"
                      >
                        <Play className="size-3.5" aria-hidden="true" /> Carregar…
                      </Button>
                    ) : null}

                    {model.installed ? (
                      <Button size="sm" variant="danger" onClick={() => setRemoveTarget(model)} title="Apagar os arquivos baixados deste modelo">
                        <Trash2 className="size-3.5" aria-hidden="true" /> Remover
                      </Button>
                    ) : installing && activeJob ? (
                      <Button size="sm" variant="danger" loading={cancelling} onClick={() => cancelMutation.mutate(activeJob.jobId)}>
                        <X className="size-3.5" aria-hidden="true" /> Cancelar
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        onClick={() => installMutation.mutate(model.modelId)}
                        loading={installMutation.isPending && installMutation.variables === model.modelId}
                        disabled={!model.pipelineSupported}
                        title={
                          model.pipelineSupported
                            ? 'Baixar os arquivos do modelo direto do repositório público'
                            : 'Este modelo usa um pipeline que o runtime ainda não executa'
                        }
                      >
                        <Download className="size-3.5" aria-hidden="true" />{' '}
                        {model.missingFiles.length > 0 && !failedJob ? 'Retomar download' : 'Instalar'}
                      </Button>
                    )}
                  </div>
                </div>

                {model.installed && model.kind === 'audio' && !loaded ? (
                  <p className="mt-2 text-[11px] text-faint">
                    Áudio roda em CPU sob demanda a cada narração (carrega só a voz escolhida, ~1,5 s) — não precisa deixar carregado no Motor.
                  </p>
                ) : null}
                {model.installed && model.kind === 'text' && !loaded ? (
                  <p className="mt-2 text-[11px] text-faint">
                    LLM usado nos Projetos (roteiro e QA) quando LLM_MODE=local / QA_MODE=local — roda em CPU sob demanda e lê o contexto do projeto em arquivo; não
                    aparece no Gerador nem precisa ficar carregado no Motor.
                  </p>
                ) : null}
                {model.installed && model.kind === 'vision' && !loaded ? (
                  <p className="mt-2 text-[11px] text-faint">
                    Modelo de visão usado nas Referências do Gerador (imagens, vídeos e links): é carregado em CPU só durante cada análise e descarregado em
                    seguida — não precisa ficar carregado no Motor.
                  </p>
                ) : null}
                {model.installed && model.kind === 'speech' && !loaded ? (
                  <p className="mt-2 text-[11px] text-faint">
                    Modelo de transcrição (Whisper) usado no Editor em “Legendas → Gerar do áudio”: transcreve o áudio da timeline em português e gera o SRT.
                    É carregado em CPU só durante cada transcrição e descarregado em seguida — não precisa ficar carregado no Motor.
                  </p>
                ) : null}

                {installing && activeJob ? (
                  <div className="mt-3 space-y-1.5 rounded-lg border border-accent/20 bg-accent-soft/50 px-3 py-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="min-w-0 truncate text-accent">{activeJob.currentStep ?? 'Baixando…'}</span>
                      <span className="shrink-0 font-mono font-semibold text-accent">{activeJob.progress}%</span>
                    </div>
                    <Progress value={activeJob.progress} estimated={activeJob.status === 'queued'} label={activeJob.currentStep ?? undefined} />
                    <div className="flex items-center justify-between text-[11px] text-faint">
                      <span>
                        {activeJob.status === 'queued' ? 'Na fila do worker (1 job por vez).' : 'Download direto do repositório público — pode continuar navegando.'}
                      </span>
                      {eta !== null && eta > 0 ? <span>restam ~{formatEta(eta)}</span> : null}
                    </div>
                  </div>
                ) : null}

                {model.missingFiles.length > 0 && !installing && !model.installed ? (
                  <div className="mt-3 flex items-start gap-2 rounded-lg border border-warning/25 bg-warning-soft px-3 py-2 text-[11px] text-warning">
                    <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      Faltam {model.missingFiles.length} de {model.filesTotal} arquivo(s) em <code className="font-mono">{model.localPath}/</code>. Clique em{' '}
                      <strong>Retomar download</strong> para continuar de onde parou.
                    </span>
                  </div>
                ) : null}

                {failedJob?.error ? (
                  <div className="mt-3 rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-[11px] text-danger">
                    <div className="font-semibold">
                      Última tentativa falhou <span className="font-mono font-normal">({failedJob.error.code})</span>
                    </div>
                    <p className="mt-0.5 opacity-90">{failedJob.error.message}</p>
                  </div>
                ) : null}

                {model.installed && model.localPath ? <p className="mt-2 font-mono text-[11px] text-faint">pasta local: {model.localPath}</p> : null}
              </div>
            );
          })
        )}
      </div>

      <p className="mt-3 text-[11px] text-faint">
        Sem ComfyUI: os arquivos baixados são lidos pelo nosso runtime local (<code className="font-mono">API/runtime/</code>) direto de{' '}
        <code className="font-mono">models/&lt;modelo&gt;/</code>. A API só acessa a internet quando você clica em Instalar.
      </p>

      {/* Modal de carregar modelo (opções estilo LM Studio) */}
      <Modal
        open={Boolean(loadTarget)}
        onClose={() => (loadMutation.isPending ? undefined : setLoadTarget(null))}
        title={loadTarget ? `Carregar ${loadTarget.name}` : 'Carregar modelo'}
        description="Escolha a quantização e o contexto. O modelo fica carregado na memória entre takes; dá para carregar vários ao mesmo tempo se couberem na VRAM/RAM."
        size="md"
        footer={
          <>
            <Button variant="ghost" disabled={loadMutation.isPending} onClick={() => setLoadTarget(null)}>
              Cancelar
            </Button>
            <Button onClick={submitLoad} loading={loadMutation.isPending}>
              <Play className="size-3.5" aria-hidden="true" /> Carregar modelo
            </Button>
          </>
        }
      >
        {loadTarget ? (
          <div className="space-y-4 text-sm">
            <div>
              <label htmlFor="load-quantization" className="mb-1 block text-xs font-medium text-muted">
                Quantização (bits dos pesos)
              </label>
              <select
                id="load-quantization"
                value={quantization}
                onChange={(event) => setQuantization(event.target.value as QuantizationOption)}
                disabled={loadMutation.isPending}
                className="h-10 w-full rounded-lg border border-line-strong bg-surface-2 px-3 text-sm text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
              >
                {QUANT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-faint">
                Em Automático o runtime tenta 16/8 bits na GPU inteira → GPU parcial (VAE na CPU) → RAM/CPU, e só depois 4/2/1 bits para caber. 8 bits é
                visualmente equivalente ao 16 bits; 4/2/1 são experimentais (4 degrada; 2/1 geram ruído).
              </p>
            </div>

            <div>
              <label htmlFor="load-context" className="mb-1 block text-xs font-medium text-muted">
                Contexto (tokens)
              </label>
              <input
                id="load-context"
                type="number"
                min={256}
                max={32768}
                step={256}
                value={contextTokens}
                onChange={(event) => setContextTokens(event.target.value)}
                disabled={loadMutation.isPending}
                className="h-10 w-full rounded-lg border border-line-strong bg-surface-2 px-3 font-mono text-sm text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
              <p className="mt-1 text-[11px] text-faint">
                Orçamento considerado no plano de memória (o conteúdo do contexto fica em arquivo, não em RAM). Padrão do sistema: {pool?.contextTokens ?? 2048} tokens.
                Faixa: 256–32768.
              </p>
            </div>

            {loadTarget.installed && loadTarget.loaded ? (
              <p className="rounded-lg border border-line bg-surface-2 px-3 py-2 text-[11px] text-muted">
                Este modelo já está carregado com {loadTarget.loaded.quantizationBits} bits e {loadTarget.loaded.contextTokens} tokens. Trocar os valores recarrega o
                modelo com a nova configuração.
              </p>
            ) : null}
            {pool && !pool.enabled ? (
              <p className="rounded-lg border border-warning/30 bg-warning-soft px-3 py-2 text-[11px] text-warning">
                O gerenciador de modelos carregados está desligado (RUNTIME_POOL_ENABLED=false).
              </p>
            ) : null}
            {pool && pool.engineMode === 'mock' ? (
              <p className="rounded-lg border border-warning/30 bg-warning-soft px-3 py-2 text-[11px] text-warning">
                Carregar modelos exige ENGINE_MODE=local no API/.env.
              </p>
            ) : null}
            {loadMutation.isError ? (
              <p className="rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-[11px] text-danger">{toApiError(loadMutation.error).message}</p>
            ) : null}
            <p className="text-[11px] text-faint">
              A carga leva alguns segundos (lê os pesos e aplica a quantização). Você acompanha os modelos carregados no card “Modelos carregados” acima do explorador.
            </p>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(removeTarget)}
        onClose={() => setRemoveTarget(null)}
        title="Remover modelo instalado?"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setRemoveTarget(null)}>
              Cancelar
            </Button>
            <Button variant="danger" loading={removeMutation.isPending} onClick={() => removeTarget && removeMutation.mutate(removeTarget.modelId)}>
              Remover arquivos
            </Button>
          </>
        }
      >
        <p className="text-sm text-muted">
          Os arquivos de <strong className="text-ink">{removeTarget?.name}</strong> ({removeTarget?.sizeBytes ? formatBytes(removeTarget.sizeBytes) : 'pesos baixados'}) serão
          apagados de <code className="font-mono text-[11px]">{removeTarget?.localPath}</code>. Você poderá baixar de novo depois; takes e projetos já gerados não são
          afetados.
        </p>
        {removeTarget?.loaded ? (
          <p className="mt-2 text-[11px] text-warning">Este modelo está carregado na memória; ejete-o antes de remover para liberar a VRAM/RAM.</p>
        ) : null}
      </Modal>
    </Card>
  );
}

export default ModelHub;
