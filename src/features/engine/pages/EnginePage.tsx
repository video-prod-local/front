import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Cpu, Database, Film, HardDrive, ListChecks, RefreshCw, Server, TerminalSquare, XCircle } from 'lucide-react';
import { useEngineStatus } from '../../../hooks/useEngineStatus.ts';
import { toApiError } from '../../../services/apiClient.ts';
import { Card, CardHeader } from '../../../components/ui/Card.tsx';
import { Badge } from '../../../components/ui/Badge.tsx';
import { Button } from '../../../components/ui/Button.tsx';
import { Skeleton } from '../../../components/ui/Skeleton.tsx';
import { ModelHub } from '../components/ModelHub.tsx';
import { ModelRuntimePanel } from '../components/ModelRuntimePanel.tsx';
import { AutotuneCard } from '../components/AutotuneCard.tsx';

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3 py-1.5 text-xs">
      <span className="shrink-0 text-muted">{label}</span>
      <span className="min-w-0 break-all text-right font-mono text-[11px] text-ink">{value}</span>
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
  const localMode = !status.engine.isMock;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold text-ink">Motor</h2>
          <p className="mt-1 text-sm text-muted">
            Runtime próprio de inferência, Hub de modelos, FFmpeg e armazenamento — tudo na sua máquina, sem ComfyUI e sem nuvem em tempo de geração.
          </p>
        </div>
        <Button variant="outline" onClick={() => void query.refetch()} loading={query.isFetching}>
          <RefreshCw className="size-4" aria-hidden="true" /> Testar conexão
        </Button>
      </div>

      {status.engine.isMock ? (
        <div className="flex items-start gap-2 rounded-xl border border-warning/30 bg-warning-soft px-4 py-3 text-xs text-warning">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <div>
            <strong className="font-semibold">Modo simulado ativo (ENGINE_MODE=mock).</strong> {status.engine.note}
          </div>
        </div>
      ) : status.runtime.installedModels.length === 0 ? (
        <div className="flex items-start gap-2 rounded-xl border border-warning/30 bg-warning-soft px-4 py-3 text-xs text-warning">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <div>
            <strong className="font-semibold">Modo local sem modelos instalados.</strong> Baixe um modelo no Hub abaixo para habilitar a geração real.
          </div>
        </div>
      ) : null}

      <AutotuneCard />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Card className="p-4">
          <CardHeader
            title="Motor"
            icon={<Cpu className="size-4" aria-hidden="true" />}
            action={
              <Badge tone={status.engine.isMock ? 'warning' : status.engine.ok ? 'success' : 'danger'}>
                {status.engine.isMock ? 'Simulado' : status.engine.ok ? 'Runtime local' : 'Sem modelo'}
              </Badge>
            }
          />
          <div className="mt-3 divide-y divide-line">
            <Row label="Modo (ENGINE_MODE)" value={status.engine.mode} />
            <Row label="Versão da API" value={status.version} />
            <Row label="Fila ativa" value={`${status.queue.active} · máx. ${status.queue.maxConcurrent} por vez`} />
            <Row label="Worker" value={status.queue.workerEnabled ? `ligado (poll ${status.queue.pollMs} ms)` : 'desligado'} />
          </div>
          <p className="mt-2 text-[11px] text-muted">{status.engine.note}</p>
        </Card>

        <Card className="p-4">
          <CardHeader
            title="Runtime local"
            icon={<TerminalSquare className="size-4" aria-hidden="true" />}
            action={<Badge tone={localMode ? 'success' : 'neutral'}>{localMode ? 'Ativo' : 'Aguardando (mock)'}</Badge>}
          />
          <div className="mt-3 divide-y divide-line">
            <Row label="Python (RUNTIME_PYTHON)" value={status.runtime.python} />
            <Row label="Script de imagem" value={status.runtime.script} />
            <Row label="Script de áudio (narração)" value={status.runtime.audioScript} />
            <Row label="Script de LLM (roteiro/QA)" value={status.llm.script ?? 'runtime/estudio_llm.py'} />
            <Row label="Script de visão (referências)" value={status.vlm?.script ?? 'runtime/estudio_vlm.py'} />
            <Row label="Script de transcrição (STT)" value={status.stt?.script ?? 'runtime/estudio_stt.py'} />
            <Row label="Bibliotecas (RUNTIME_LIBS_DIR)" value={status.runtime.libsDir} />
            <Row label="Dispositivo" value={status.runtime.device === 'auto' ? 'auto (DirectML → CPU)' : status.runtime.device} />
            <Row
              label="VRAM da GPU / alvo do plano"
              value={
                status.runtime.vramBudgetGb > 0
                  ? `${status.runtime.vramBudgetGb} GB · alvo ${status.runtime.vramTargetPercent ?? 80}% = ${
                      Math.round(status.runtime.vramBudgetGb * (status.runtime.vramTargetPercent ?? 80)) / 100
                    } GB (modelos grandes entram em 8 bits)`
                  : 'desconhecido (tenta GPU inteira)'
              }
            />
            <Row
              label="Contexto (tokens)"
              value={`${status.runtime.contextTokens} por take · arquivo em ${status.runtime.contextDir}`}
            />
            <Row label="Plano de memória" value={status.runtime.forceTier ? `forçado: ${status.runtime.forceTier}` : 'automático (GPU → GPU parcial → RAM)'} />
            <Row
              label="Modelos carregados"
              value={
                status.runtime.poolEnabled
                  ? `${status.runtime.loadedModels.length} carregado(s) · descarrega ociosos em ${status.runtime.idleUnloadSec > 0 ? `${Math.max(1, Math.round(status.runtime.idleUnloadSec / 60))} min` : 'nunca'}`
                  : 'pool desligado (RUNTIME_POOL_ENABLED=false)'
              }
            />
            <Row label="Timeout" value={`${status.runtime.timeoutSec} s`} />
            <Row label="Pasta de modelos" value={status.runtime.modelsDir} />
            <Row label="Modelos instalados" value={status.runtime.installedModels.length > 0 ? status.runtime.installedModels.join(', ') : 'nenhum'} />
          </div>
          <p className="mt-2 text-[11px] text-muted">
            Processo Python filho controlado pela API (<code className="font-mono">runtime/estudio_runtime.py</code>), com torch/diffusers e DirectML na GPU AMD (ou CPU).
            {' '}Nada de ComfyUI: o runtime e os modelos são gerenciados pelo próprio Estúdio.
          </p>
          <p className="mt-1 text-[11px] text-muted">{status.runtime.memoryNote}</p>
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
            <Row
              label="Upscale neural (Real-ESRGAN)"
              value={
                status.upscaler?.realesrgan.available
                  ? `${status.upscaler.realesrgan.model} · disponível (imagens)`
                  : 'não configurado — usando ffmpeg/lanczos'
              }
            />
          </div>
          {status.upscaler && !status.upscaler.realesrgan.available ? (
            <p className="mt-2 text-[11px] text-faint">
              Opcional: aponte <code className="font-mono">REALESRGAN_EXE</code> (e <code className="font-mono">REALESRGAN_MODELS_DIR</code>, se preciso) no API/.env para o upscale neural de imagens; vídeos continuam em ffmpeg/lanczos. {status.upscaler.realesrgan.reason}
            </p>
          ) : null}
          {!status.ffmpeg.available ? (
            <p className="mt-2 text-[11px] text-danger">Instale o ffmpeg ou ajuste FFMPEG_PATH no API/.env — sem ele, vídeos mock e montagem de projetos falham com FFMPEG_UNAVAILABLE.</p>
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
              GPU de referência para testes: AMD Radeon RX 580 2048SP (8 GB). Modelos reais só entram no catálogo com <code className="font-mono">minVramGb</code> compatível e
              benchmark registrado.
            </p>
          </div>
        </Card>

        <Card className="p-4">
          <CardHeader title="Armazenamento" icon={<HardDrive className="size-4" aria-hidden="true" />} />
          <div className="mt-3 divide-y divide-line">
            <Row label="Banco (JSON)" value={status.storage.dataFile} />
            <Row label="Storage" value={status.storage.dir} />
            <Row label="Upload máx. (imagem)" value={`${status.limits.uploadMaxImageMb} MB`} />
            <Row label="Upload máx. (vídeo/áudio)" value={`${status.limits.uploadMaxVideoMb ?? 120} MB`} />
            <Row label="Takes ativos máx." value={String(status.limits.queueMaxActivePerUser)} />
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-[11px] text-faint">
            <Database className="size-3.5" aria-hidden="true" /> Sem banco instalado: arquivo JSON local.
          </div>
        </Card>

        <Card className="p-4 md:col-span-2">
          <CardHeader title="Hub e LLM/QA" icon={<Server className="size-4" aria-hidden="true" />} />
          <div className="mt-3 divide-y divide-line">
            <Row label="Origem dos downloads (MODEL_HUB_BASE_URL)" value={status.hub.baseUrl} />
            <Row label="Espelho (fallback)" value={status.hub.mirrorUrl ?? 'não configurado'} />
            <Row label="Modelos instalados / instaláveis" value={`${status.hub.installed}/${status.hub.total}`} />
            <Row label="LLM" value={`${status.llm.mode} · ${status.llm.model}`} />
            <Row label="QA" value={status.qa.mode} />
            <Row label="Visão (referências)" value={`${status.vlm?.model ?? 'smolvlm-256m-instruct'} · ${status.vlm?.maxFrames ?? 3} quadro(s) por vídeo`} />
            <Row label="Transcrição (STT)" value={`${status.stt?.model ?? 'whisper-base'} · legendas SRT no Editor`} />
          </div>
          <p className="mt-2 text-[11px] text-muted">{status.hub.note}</p>
        </Card>
      </div>

      <ModelRuntimePanel />

      <ModelHub />

      <Card className="p-5">
        <CardHeader title="Como habilitar um modelo real (sem ComfyUI)" description="Passos para gerar imagens e narrações de verdade com o runtime próprio." />
        <ol className="mt-4 space-y-2.5 text-sm text-muted">
          {[
            'No Explorador de modelos acima, veja especialidades, peso e recomendação de cada modelo compatível e clique em Instalar (ex.: DreamShaper 8, ~2,1 GB; Narrador PT-BR Piper, ~380 MB). O download vai direto do repositório público para API/models/<modelo>/, com retomada e verificação.',
            'O runtime local usa um Python com torch; no Windows com GPU AMD, torch-directml (RUNTIME_PYTHON no API/.env). As bibliotecas diffusers/transformers e o Piper (áudio) ficam isoladas em API/runtime/pylibs — o script scripts/setup_runtime.ps1 prepara tudo.',
            'Ajuste ENGINE_MODE=local no API/.env e reinicie a API. No Gerador, o modelo instalado aparece disponível e o progresso real (passos do sampler / trechos da narração) vem do nosso runtime.',
            'Modelos carregados (estilo LM Studio): clique em Carregar… para escolher bits (16/8/4/2/1) e contexto (tokens) e manter o modelo na memória entre takes — vários modelos ao mesmo tempo se couberem na VRAM/RAM; ejete quando quiser. O Gerador também carrega sob demanda.',
            'Memória: em Automático o runtime tenta 16/8 bits na GPU inteira → GPU parcial (VAE na CPU) → RAM/CPU, e só depois 4/2/1 bits para caber. O contexto de cada take fica em arquivo (storage/context), não em memória. Sem GPU compatível, cai para CPU/RAM (mais lento).',
            'Narração (áudio): escolha voz, emoção, intensidade, velocidade, tom, volume e pausas no passo 5 do Gerador — roda em CPU, sem usar VRAM, ~7× mais rápido que o tempo real.',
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
