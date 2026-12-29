import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { AlertTriangle, CheckCircle2, Download, HardDriveDownload, RefreshCw, Trash2, X } from 'lucide-react';
import type { HubModelView } from '../../../types/hub.ts';
import { hubApi } from '../../../services/hubApi.ts';
import { jobApi } from '../../../services/jobApi.ts';
import { toApiError } from '../../../services/apiClient.ts';
import { Badge } from '../../../components/ui/Badge.tsx';
import { Button } from '../../../components/ui/Button.tsx';
import { Card, CardHeader } from '../../../components/ui/Card.tsx';
import { Modal } from '../../../components/ui/Modal.tsx';
import { Progress } from '../../../components/ui/Progress.tsx';
import { Skeleton } from '../../../components/ui/Skeleton.tsx';
import { formatBytes, formatEta, formatRelative } from '../../../utils/format.ts';

const LICENSE_LABEL: Record<HubModelView['licenseTier'], string> = {
  open_permissive: 'Licença aberta',
  open_restricted: 'Licença com restrições (OpenRAIL)',
  non_commercial: 'Não comercial',
};

export function ModelHub() {
  const queryClient = useQueryClient();
  const [removeTarget, setRemoveTarget] = useState<HubModelView | null>(null);
  const hadActiveRef = useRef(false);

  const query = useQuery({
    queryKey: ['hub', 'models'],
    queryFn: () => hubApi.listModels(),
    refetchInterval: (queryState) => ((queryState.state.data ?? []).some((model) => model.activeJob) ? 1000 : 5000),
  });
  const models = query.data ?? [];
  const hasActive = models.some((model) => Boolean(model.activeJob));

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ['hub', 'models'] });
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

  return (
    <Card className="p-4">
      <CardHeader
        title="Hub de modelos"
        description="Baixe uma vez direto de repositórios públicos (Hugging Face) para a sua máquina. Depois de instalado, gerar não usa internet."
        icon={<HardDriveDownload className="size-4" aria-hidden="true" />}
        action={
          <Button size="sm" variant="ghost" onClick={() => void query.refetch()} loading={query.isFetching} title="Atualizar estados">
            <RefreshCw className="size-3.5" aria-hidden="true" /> Atualizar
          </Button>
        }
      />

      <div className="mt-4 space-y-3">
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
        ) : models.length === 0 ? (
          <p className="rounded-xl border border-dashed border-line px-3 py-6 text-center text-xs text-muted">
            Nenhum modelo instalável declarado no catálogo (<code className="font-mono">catalog/models/*.yaml</code> com seção <code className="font-mono">install</code>).
          </p>
        ) : (
          models.map((model) => {
            const activeJob = model.activeJob;
            const failedJob = !activeJob && !model.installed && model.lastJob?.status === 'failed' ? model.lastJob : null;
            const installing = Boolean(activeJob);
            const cancelling = cancelMutation.isPending && cancelMutation.variables === activeJob?.jobId;
            const eta = activeJob?.status === 'running' && activeJob.progress > 2 ? Math.round((Date.now() - Date.parse(activeJob.startedAt ?? activeJob.createdAt)) / 1000 * ((100 - activeJob.progress) / Math.max(1, activeJob.progress))) : null;

            return (
              <div key={model.modelId} className="rounded-xl border border-line bg-surface-2/50 p-3.5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h3 className="text-sm font-semibold text-ink">{model.name}</h3>
                      <Badge tone={model.kind === 'video' ? 'info' : 'primary'}>{model.kind === 'video' ? 'Vídeo' : 'Imagem'}</Badge>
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
                      <Badge tone="neutral">{LICENSE_LABEL[model.licenseTier]}</Badge>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-muted">{model.description}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-faint">
                      {model.repo ? <span className="font-mono">origem: {model.repo}</span> : null}
                      <span>{model.filesTotal} arquivo(s)</span>
                      <span>· {model.sizeBytes ? formatBytes(model.sizeBytes) : 'tamanho calculado ao baixar'}</span>
                      {model.minVramGb > 0 ? <span>· VRAM mín. {model.minVramGb} GB</span> : null}
                      {model.runtime ? (
                        <span className="font-mono">
                          · runtime: {model.runtime.pipeline}/{model.runtime.precision}
                        </span>
                      ) : null}
                      {model.installed && model.lastJob?.finishedAt ? <span>· instalado {formatRelative(model.lastJob.finishedAt)}</span> : null}
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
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
                        title="Baixar os arquivos do modelo direto do repositório público"
                      >
                        <Download className="size-3.5" aria-hidden="true" /> {model.missingFiles.length > 0 && !failedJob ? 'Retomar download' : 'Instalar'}
                      </Button>
                    )}
                  </div>
                </div>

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

                {model.installed && model.localPath ? (
                  <p className="mt-2 font-mono text-[11px] text-faint">pasta local: {model.localPath}</p>
                ) : null}
              </div>
            );
          })
        )}
      </div>

      <p className="mt-3 text-[11px] text-faint">
        Sem ComfyUI: os arquivos baixados são lidos pelo nosso runtime local (<code className="font-mono">API/runtime/estudio_runtime.py</code>) direto de{' '}
        <code className="font-mono">models/&lt;modelo&gt;/</code>. A API só acessa a internet quando você clica em Instalar.
      </p>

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
            <Button
              variant="danger"
              loading={removeMutation.isPending}
              onClick={() => removeTarget && removeMutation.mutate(removeTarget.modelId)}
            >
              Remover arquivos
            </Button>
          </>
        }
      >
        <p className="text-sm text-muted">
          Os arquivos de <strong className="text-ink">{removeTarget?.name}</strong> ({removeTarget?.sizeBytes ? formatBytes(removeTarget.sizeBytes) : 'pesos baixados'}) serão
          apagados de <code className="font-mono text-[11px]">{removeTarget?.localPath}</code>. Você poderá baixar de novo depois; takes e projetos já gerados não
          são afetados.
        </p>
      </Modal>
    </Card>
  );
}

export default ModelHub;
