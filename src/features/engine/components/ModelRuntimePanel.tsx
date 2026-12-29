import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Cpu, Eject, HardDrive, Layers, RefreshCw } from 'lucide-react';
import { runtimeApi } from '../../../services/runtimeApi.ts';
import { toApiError } from '../../../services/apiClient.ts';
import { Card, CardHeader } from '../../../components/ui/Card.tsx';
import { Badge } from '../../../components/ui/Badge.tsx';
import { Button } from '../../../components/ui/Button.tsx';
import { Skeleton } from '../../../components/ui/Skeleton.tsx';
import { formatRelative } from '../../../utils/format.ts';

// Modelos carregados (estilo LM Studio): o pipeline fica residente na memória
// (GPU/RAM) entre takes; vários modelos podem ficar carregados ao mesmo tempo
// desde que caibam no orçamento de VRAM/RAM. Aqui dá para ver e ejetar.
export function ModelRuntimePanel() {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['runtime', 'models'],
    queryFn: () => runtimeApi.status(),
    refetchInterval: 5000,
  });

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ['runtime', 'models'] });
    void queryClient.invalidateQueries({ queryKey: ['hub', 'models'] });
    void queryClient.invalidateQueries({ queryKey: ['engine', 'status'] });
    void queryClient.invalidateQueries({ queryKey: ['catalog'] });
  };

  const unloadMutation = useMutation({
    mutationFn: (modelId: string) => runtimeApi.unload(modelId),
    onSuccess: (result) => {
      toast.success(result.unloaded ? `Modelo "${result.modelId}" ejetado — memória liberada.` : 'O modelo já não estava carregado.');
      invalidateAll();
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  const unloadAllMutation = useMutation({
    mutationFn: () => runtimeApi.unloadAll(),
    onSuccess: (result) => {
      toast.success(`${result.unloaded} modelo(s) ejetado(s).`);
      invalidateAll();
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  const data = query.data;
  const models = data?.models ?? [];
  const pool = data?.pool;
  const busy = models.some((model) => model.busy);

  return (
    <Card className="p-4">
      <CardHeader
        title="Modelos carregados"
        description="Estilo LM Studio: o modelo fica carregado na memória entre takes e vários podem ficar carregados ao mesmo tempo se couberem na VRAM/RAM."
        icon={<Layers className="size-4" aria-hidden="true" />}
        action={
          <div className="flex items-center gap-2">
            {models.length > 0 ? (
              <Button
                size="sm"
                variant="ghost"
                loading={unloadAllMutation.isPending}
                disabled={busy}
                onClick={() => unloadAllMutation.mutate()}
                title={busy ? 'Aguarde o take em andamento terminar' : 'Ejetar todos os modelos carregados'}
              >
                <Eject className="size-3.5" aria-hidden="true" /> Ejetar todos
              </Button>
            ) : null}
            <Button size="sm" variant="ghost" onClick={() => void query.refetch()} loading={query.isFetching} title="Atualizar">
              <RefreshCw className="size-3.5" aria-hidden="true" /> Atualizar
            </Button>
          </div>
        }
      />

      {query.isLoading ? (
        <Skeleton className="mt-4 h-24 w-full rounded-xl" />
      ) : query.isError ? (
        <div className="mt-4 rounded-xl border border-danger/30 bg-danger-soft p-3 text-xs text-danger">
          <p className="font-medium">Não foi possível carregar os modelos carregados.</p>
          <p className="mt-0.5 opacity-90">{toApiError(query.error).message}</p>
        </div>
      ) : (
        <>
          {pool ? (
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-faint">
              <span className="inline-flex items-center gap-1">
                <Cpu className="size-3" aria-hidden="true" />
                Orçamento: {pool.vramBudgetGb > 0 ? `${pool.vramBudgetGb} GB de VRAM` : 'VRAM desconhecida'} · RAM disponível
              </span>
              <span>· contexto padrão {pool.contextTokens} tokens (em arquivo)</span>
              <span>
                · {pool.idleUnloadSec > 0 ? `descarrega ociosos em ${Math.max(1, Math.round(pool.idleUnloadSec / 60))} min` : 'não descarrega sozinho'}
              </span>
              {pool.forceTier ? <span className="font-mono">· tier forçado: {pool.forceTier}</span> : null}
            </div>
          ) : null}

          {pool && pool.engineMode === 'mock' ? (
            <p className="mt-3 rounded-xl border border-warning/30 bg-warning-soft px-3 py-2 text-[11px] text-warning">
              Carregar modelos exige o modo local: ajuste <code className="font-mono">ENGINE_MODE=local</code> no <code className="font-mono">API/.env</code> e reinicie a API.
            </p>
          ) : null}
          {pool && !pool.enabled ? (
            <p className="mt-3 rounded-xl border border-warning/30 bg-warning-soft px-3 py-2 text-[11px] text-warning">
              O gerenciador de modelos carregados está desligado (<code className="font-mono">RUNTIME_POOL_ENABLED=false</code>): cada take carrega o modelo do zero.
            </p>
          ) : null}

          {models.length === 0 ? (
            <p className="mt-4 rounded-xl border border-dashed border-line px-3 py-5 text-center text-xs text-muted">
              Nenhum modelo carregado agora. Use <strong className="text-ink">Carregar…</strong> em um modelo instalado no Hub abaixo — ou simplesmente gere um take: o
              Gerador carrega sob demanda com a quantização e o contexto escolhidos.
            </p>
          ) : (
            <div className="mt-4 grid gap-3 lg:grid-cols-2">
              {models.map((model) => (
                <div key={model.modelId} className="rounded-xl border border-line bg-surface-2/50 p-3.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="text-sm font-semibold text-ink">{model.name}</h3>
                        {model.busy ? (
                          <Badge tone="accent" dot pulse>
                            Gerando
                          </Badge>
                        ) : (
                          <Badge tone="success">Carregado</Badge>
                        )}
                        <Badge tone="neutral">{model.memoryTierLabel || model.memoryTier}</Badge>
                        <Badge tone={model.quantizationBits === 16 ? 'success' : model.quantizationBits >= 8 ? 'primary' : 'warning'}>
                          {model.quantizationBits} bits
                        </Badge>
                        <Badge tone="neutral">{model.contextTokens} tokens</Badge>
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-faint">
                        <span className="inline-flex items-center gap-1">
                          <HardDrive className="size-3" aria-hidden="true" />
                          ~{model.estimatedVramGb} GB VRAM + ~{model.estimatedRamGb} GB RAM (estimado)
                        </span>
                        <span>· carga {model.loadSec.toFixed(1)} s</span>
                        <span>· {model.pipeline}</span>
                        {model.scheduler ? <span className="font-mono">· {model.scheduler}</span> : null}
                      </div>
                      <div className="mt-1 text-[11px] text-faint">
                        carregado {formatRelative(model.loadedAt)} · último uso {formatRelative(model.lastUsedAt)} · dispositivo {model.device}
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="danger"
                      loading={unloadMutation.isPending && unloadMutation.variables === model.modelId}
                      disabled={model.busy}
                      onClick={() => unloadMutation.mutate(model.modelId)}
                      title={model.busy ? 'Aguarde o take em andamento terminar' : 'Ejetar (liberar VRAM/RAM)'}
                    >
                      <Eject className="size-3.5" aria-hidden="true" /> Ejetar
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </Card>
  );
}

export default ModelRuntimePanel;
