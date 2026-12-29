import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Cpu, Database, Film, HardDrive, ListChecks, RefreshCw, Server, XCircle } from 'lucide-react';
import { useEngineStatus } from '../../../hooks/useEngineStatus.ts';
import { toApiError } from '../../../services/apiClient.ts';
import { Card, CardHeader } from '../../../components/ui/Card.tsx';
import { Badge } from '../../../components/ui/Badge.tsx';
import { Button } from '../../../components/ui/Button.tsx';
import { Skeleton } from '../../../components/ui/Skeleton.tsx';

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3 py-1.5 text-xs">
      <span className="text-muted">{label}</span>
      <span className="text-right font-mono text-[11px] text-ink">{value}</span>
    </div>
  );
}

export default function EnginePage() {
  const query = useEngineStatus();

  if (query.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-56" />
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-44 rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  if (query.isError || !query.data) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-danger/30 bg-danger-soft p-5 text-sm text-danger">
        <p className="font-semibold">Não foi possível falar com a API local.</p>
        <p className="mt-1 text-xs opacity-90">{query.isError ? toApiError(query.error).message : 'Sem resposta.'}</p>
        <p className="mt-2 text-xs opacity-90">
          Verifique se a API está rodando na porta 3333 (<code className="font-mono">npm run dev</code> dentro de <code className="font-mono">API/</code>) e tente de novo.
        </p>
        <Button variant="secondary" size="sm" className="mt-3" onClick={() => void query.refetch()}>
          Testar conexão
        </Button>
      </div>
    );
  }

  const status = query.data;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold text-ink">Motor</h2>
          <p className="mt-1 text-sm text-muted">Diagnóstico do motor de geração, catálogo de modelos, ffmpeg e armazenamento local.</p>
        </div>
        <Button variant="outline" onClick={() => void query.refetch()} loading={query.isFetching}>
          <RefreshCw className="size-4" aria-hidden="true" /> Testar conexão
        </Button>
      </div>

      {status.engine.isMock ? (
        <div className="flex items-start gap-2 rounded-xl border border-warning/30 bg-warning-soft px-4 py-3 text-xs text-warning">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <div>
            <strong className="font-semibold">Modo simulado ativo.</strong> {status.engine.note}
          </div>
        </div>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Card className="p-4">
          <CardHeader
            title="Motor"
            icon={<Cpu className="size-4" aria-hidden="true" />}
            action={<Badge tone={status.engine.isMock ? 'warning' : status.engine.ok ? 'success' : 'danger'}>{status.engine.isMock ? 'Simulado' : status.engine.ok ? 'Online' : 'Offline'}</Badge>}
          />
          <div className="mt-3 divide-y divide-line">
            <Row label="Modo (ENGINE_MODE)" value={status.engine.mode} />
            <Row label="Versão da API" value={status.version} />
            <Row label="Ambiente" value={status.environment} />
            <Row label="Fila ativa" value={`${status.queue.active} · máx. ${status.queue.maxConcurrent} por vez`} />
            <Row label="Worker" value={status.queue.workerEnabled ? `ligado (poll ${status.queue.pollMs} ms)` : 'desligado'} />
          </div>
        </Card>

        <Card className="p-4">
          <CardHeader
            title="ComfyUI"
            icon={<Server className="size-4" aria-hidden="true" />}
            action={<Badge tone={status.comfy.ok ? 'success' : 'neutral'}>{status.comfy.phase}</Badge>}
          />
          <div className="mt-3 divide-y divide-line">
            <Row label="URL" value={status.comfy.url} />
            <Row label="Prefixo da API" value={status.comfy.apiPrefix} />
          </div>
          <p className="mt-2 text-[11px] text-muted">{status.comfy.note}</p>
        </Card>

        <Card className="p-4">
          <CardHeader
            title="FFmpeg"
            icon={<Film className="size-4" aria-hidden="true" />}
            action={
              status.ffmpeg.available ? (
                <Badge tone="success">
                  <CheckCircle2 className="size-3" aria-hidden="true" /> Encontrado
                </Badge>
              ) : (
                <Badge tone="danger">
                  <XCircle className="size-3" aria-hidden="true" /> Ausente
                </Badge>
              )
            }
          />
          <div className="mt-3 divide-y divide-line">
            <Row label="Versão" value={status.ffmpeg.version ?? '—'} />
            <Row label="Caminho" value={status.ffmpeg.path} />
            <Row label="drawtext (texto no vídeo)" value={status.ffmpeg.drawtext ? 'sim' : 'não'} />
          </div>
          {!status.ffmpeg.available ? (
            <p className="mt-2 text-[11px] text-danger">Instale o ffmpeg ou ajuste FFMPEG_PATH no API/.env — sem ele, takes de vídeo falham com FFMPEG_UNAVAILABLE.</p>
          ) : null}
        </Card>

        <Card className="p-4 md:col-span-2">
          <CardHeader
            title="Catálogo de modelos"
            icon={<ListChecks className="size-4" aria-hidden="true" />}
            description="Modelos são dados em catalog/models/*.yaml — arquivo inválido vira aviso e não derruba a API."
            action={
              <Badge tone={status.catalog.available > 0 ? 'success' : 'warning'}>
                {status.catalog.available}/{status.catalog.total} disponíveis
              </Badge>
            }
          />
          <div className="mt-3 space-y-2 text-xs">
            <Link to="/generate" className="font-medium text-primary hover:underline">
              Ver modelos no gerador →
            </Link>
            {status.catalog.issues.length > 0 ? (
              <div className="rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-danger">
                <div className="font-semibold">Problemas no catálogo</div>
                <ul className="mt-1 space-y-1 font-mono text-[11px]">
                  {status.catalog.issues.map((issue) => (
                    <li key={`${issue.file}-${issue.message}`}>
                      {issue.file}: {issue.message}
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="text-[11px] text-muted">Nenhum problema de YAML/template detectado.</p>
            )}
            <p className="text-[11px] text-faint">
              GPU de referência para testes: AMD Radeon RX 580 2048SP (8 GB). Modelos reais só entram no catálogo com <code className="font-mono">minVramGb</code> compatível.
            </p>
          </div>
        </Card>

        <Card className="p-4">
          <CardHeader title="Armazenamento" icon={<HardDrive className="size-4" aria-hidden="true" />} />
          <div className="mt-3 divide-y divide-line">
            <Row label="Banco (JSON)" value={status.storage.dataFile} />
            <Row label="Storage" value={status.storage.dir} />
            <Row label="Upload máx." value={`${status.limits.uploadMaxImageMb} MB`} />
            <Row label="Takes ativos máx." value={String(status.limits.queueMaxActivePerUser)} />
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-[11px] text-faint">
            <Database className="size-3.5" aria-hidden="true" /> Sem banco instalado: arquivo JSON local.
          </div>
        </Card>

        <Card className="p-4">
          <CardHeader title="LLM e QA (Fase 3)" />
          <div className="mt-3 divide-y divide-line">
            <Row label="LLM" value={`${status.llm.mode} · ${status.llm.model}`} />
            <Row label="Endpoint LLM" value={status.llm.baseUrl} />
            <Row label="QA" value={status.qa.mode} />
          </div>
          <p className="mt-2 text-[11px] text-muted">Roteiro por LLM local e QA por VLM entram junto com os projetos (Fases 2–3).</p>
        </Card>
      </div>

      <Card className="p-5">
        <CardHeader title="Para ir além do mock" description="Ordem sugerida quando os projetos e o motor real forem conectados." />
        <ol className="mt-4 space-y-2.5 text-sm text-muted">
          {[
            'Mantenha o ffmpeg instalado e no PATH (ou ajuste FFMPEG_PATH) — necessário para vídeos mock e para a montagem final.',
            'Instale o ComfyUI na sua GPU (RX 580 2048SP, 8 GB) e baixe apenas modelos que caibam em 8 GB de VRAM (minVramGb ≤ 8).',
            'Na Fase 3, ajuste ENGINE_MODE=comfy e COMFY_URL no API/.env — o progresso real virá do WebSocket do ComfyUI.',
            'Os pesos e node packs de cada modelo serão declarados no catálogo (catalog/models + catalog/workflows) com licença revisada.',
          ].map((step, index) => (
            <li key={step} className="flex gap-3">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-surface-2 font-mono text-[11px] font-bold text-accent">{index + 1}</span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
      </Card>
    </div>
  );
}
