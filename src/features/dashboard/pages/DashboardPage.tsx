import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { AudioLines, Clapperboard, Cpu, Film, Image as ImageIcon, ListChecks, Sparkles } from 'lucide-react';
import { generationApi } from '../../../services/generationApi.ts';
import { projectApi } from '../../../services/projectApi.ts';
import { useEngineStatus } from '../../../hooks/useEngineStatus.ts';
import { PROJECT_STATUS_LABEL } from '../../../utils/project.ts';
import { useGenerationDraft } from '../../../stores/generationDraftStore.ts';
import { Card } from '../../../components/ui/Card.tsx';
import { Badge } from '../../../components/ui/Badge.tsx';
import { Button } from '../../../components/ui/Button.tsx';
import { Skeleton } from '../../../components/ui/Skeleton.tsx';
import { formatRelative, truncate } from '../../../utils/format.ts';
import type { GenerationKind } from '../../../types/catalog.ts';

export default function DashboardPage() {
  const navigate = useNavigate();
  const draft = useGenerationDraft();
  const engine = useEngineStatus();
  const takesQuery = useQuery({
    queryKey: ['generations', 'dashboard'],
    queryFn: () => generationApi.list({ limit: 6 }),
    refetchInterval: (queryState) => {
      const items = queryState.state.data?.items ?? [];
      return items.some((item) => item.status === 'queued' || item.status === 'running') ? 2000 : false;
    },
  });
  const projectsQuery = useQuery({
    queryKey: ['projects', 'dashboard'],
    queryFn: () => projectApi.list({ limit: 3 }),
    refetchInterval: (queryState) => (queryState.state.data?.items ?? []).some((item) => item.activeJob) ? 2500 : false,
  });
  const recentProjects = projectsQuery.data?.items ?? [];

  const startNew = (kind: GenerationKind) => {
    draft.setKind(kind);
    navigate('/generate');
  };

  const data = engine.data;
  const takes = takesQuery.data?.items ?? [];
  const doneTakes = takes.filter((take) => take.status === 'done');

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-semibold text-ink">Seu estúdio está pronto.</h2>
        <p className="mt-1 text-sm text-muted">
          Gere imagens, vídeos e narrações na sua máquina com um formulário simples — ou use um projeto para garantir que o vídeo saia exatamente como você aprovou.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="relative overflow-hidden p-5">
          <div className="absolute -right-8 -top-8 size-36 rounded-full bg-primary/15 blur-2xl" aria-hidden="true" />
          <div className="flex items-start gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-primary-soft text-primary">
              <Clapperboard className="size-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="font-display text-base font-semibold text-ink">Novo vídeo</h3>
              <p className="mt-1 text-xs text-muted">Clipe curto a partir de texto e, se quiser, de uma imagem inicial — vídeo real de 2 s com AnimateDiff ou simulado de 2 a 10 s.</p>
              <Button className="mt-3" onClick={() => startNew('video')}>
                <Sparkles className="size-4" aria-hidden="true" /> Gerar vídeo
              </Button>
            </div>
          </div>
        </Card>

        <Card className="relative overflow-hidden p-5">
          <div className="absolute -right-8 -top-8 size-36 rounded-full bg-accent/10 blur-2xl" aria-hidden="true" />
          <div className="flex items-start gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-accent-soft text-accent">
              <ImageIcon className="size-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="font-display text-base font-semibold text-ink">Nova imagem</h3>
              <p className="mt-1 text-xs text-muted">Imagem em qualquer proporção, com referência opcional para guiar o resultado.</p>
              <Button variant="secondary" className="mt-3" onClick={() => startNew('image')}>
                <Sparkles className="size-4" aria-hidden="true" /> Gerar imagem
              </Button>
            </div>
          </div>
        </Card>

        <Card className="relative overflow-hidden p-5">
          <div className="absolute -right-8 -top-8 size-36 rounded-full bg-info/10 blur-2xl" aria-hidden="true" />
          <div className="flex items-start gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-surface-2 text-ink">
              <AudioLines className="size-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="font-display text-base font-semibold text-ink">Nova narração</h3>
              <p className="mt-1 text-xs text-muted">Texto para áudio com voz, emoção, velocidade, tom, volume e pausas ajustáveis.</p>
              <Button variant="secondary" className="mt-3" onClick={() => startNew('audio')}>
                <Sparkles className="size-4" aria-hidden="true" /> Gerar narração
              </Button>
            </div>
          </div>
        </Card>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-4">
          <div className="flex items-center gap-2 text-[11px] uppercase tracking-wide text-faint">
            <Film className="size-3.5" aria-hidden="true" /> Takes gerados
          </div>
          {takesQuery.isLoading ? <Skeleton className="mt-2 h-7 w-16" /> : <div className="mt-1 font-mono text-2xl font-semibold text-ink">{doneTakes.length}</div>}
          <div className="mt-0.5 text-[11px] text-faint">entre os 6 mais recentes</div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-2 text-[11px] uppercase tracking-wide text-faint">
            <ListChecks className="size-3.5" aria-hidden="true" /> Fila ativa
          </div>
          {engine.isLoading ? <Skeleton className="mt-2 h-7 w-16" /> : <div className="mt-1 font-mono text-2xl font-semibold text-ink">{data?.queue.active ?? 0}</div>}
          <div className="mt-0.5 text-[11px] text-faint">máx. {data?.queue.maxConcurrent ?? 1} por vez na GPU</div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-2 text-[11px] uppercase tracking-wide text-faint">
            <Cpu className="size-3.5" aria-hidden="true" /> Modelos disponíveis
          </div>
          {engine.isLoading ? <Skeleton className="mt-2 h-7 w-16" /> : (
            <div className="mt-1 font-mono text-2xl font-semibold text-ink">
              {data?.catalog.available ?? 0}
              <span className="text-base text-faint">/{data?.catalog.total ?? 0}</span>
            </div>
          )}
          <div className="mt-0.5 text-[11px] text-faint">no catálogo deste motor</div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-2 text-[11px] uppercase tracking-wide text-faint">
            <Sparkles className="size-3.5" aria-hidden="true" /> Motor
          </div>
          <div className="mt-1.5 flex items-center gap-2">
            {engine.isError ? <Badge tone="danger">API offline</Badge> : data ? <Badge tone={data.engine.isMock ? 'warning' : data.engine.ok ? 'success' : 'warning'}>{data.engine.isMock ? 'Simulado' : data.engine.ok ? 'Runtime local' : 'Runtime local · sem modelo'}</Badge> : <Skeleton className="h-5 w-24" />}
          </div>
          <Link to="/engine" className="mt-2 inline-block text-[11px] font-medium text-primary hover:underline">
            Ver diagnóstico do motor
          </Link>
        </Card>
      </div>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-base font-semibold text-ink">Projetos recentes</h3>
          <Link to="/projects" className="text-xs font-medium text-primary hover:underline">
            Ver todos os projetos
          </Link>
        </div>
        {recentProjects.length === 0 ? (
          <Card className="p-5 text-sm text-muted">
            Nenhum projeto ainda. Um projeto tem Cofre de Contexto, roteiro, keyframes e corte final aprovados por hash.{' '}
            <Link to="/projects" className="font-medium text-primary hover:underline">
              Criar primeiro projeto
            </Link>
            .
          </Card>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {recentProjects.map((project) => {
              const status = PROJECT_STATUS_LABEL[project.status];
              return (
                <Link key={project.projectId} to={`/projects/${project.projectId}`} className="group">
                  <Card className="h-full space-y-2 p-3.5 transition-colors group-hover:border-primary/60">
                    <div className="flex items-start justify-between gap-2">
                      <span className="truncate text-sm font-semibold text-ink">{project.name}</span>
                      <Badge tone={status.tone}>{status.label}</Badge>
                    </div>
                    <div className="flex flex-wrap gap-1.5 text-[11px] text-faint">
                      <span>{project.format.aspectRatio}</span>
                      <span>· {project.scenes.length} cena(s)</span>
                      <span>· {project.stats.progressPercent}%</span>
                    </div>
                    <p className="text-[11px] text-muted">
                      {project.activeJob ? `Executando: ${project.activeJob.currentStep ?? '…'} (${project.activeJob.progress}%)` : `Atualizado ${formatRelative(project.updatedAt)}`}
                    </p>
                  </Card>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-base font-semibold text-ink">Últimos takes</h3>
          <Link to="/generate" className="text-xs font-medium text-primary hover:underline">
            Abrir gerador
          </Link>
        </div>
        {takesQuery.isLoading ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <Skeleton className="h-48 rounded-2xl" />
            <Skeleton className="h-48 rounded-2xl" />
          </div>
        ) : takes.length === 0 ? (
          <Card className="p-6 text-center text-sm text-muted">
            Nenhum take ainda. <Link to="/generate" className="font-medium text-primary hover:underline">Crie o primeiro</Link>.
          </Card>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {takes.map((take) => {
              const asset = take.outputs[0];
              return (
                <Card key={take.generationId} className="flex gap-3 p-3">
                  <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line bg-black">
                    {asset ? (
                      asset.mediaKind === 'video' ? (
                        <video muted playsInline preload="metadata" src={asset.url} className="h-full w-full object-cover" />
                      ) : asset.mediaKind === 'audio' ? (
                        <span className="flex size-full items-center justify-center bg-surface-2 text-primary">
                          <AudioLines className="size-6" aria-hidden="true" />
                        </span>
                      ) : (
                        <img src={asset.url} alt="" className="h-full w-full object-cover" />
                      )
                    ) : (
                      <span className="size-2 rounded-full bg-muted pulse-dot" aria-hidden="true" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-xs font-semibold text-ink">{take.modelName}</span>
                      {take.isMock ? <Badge tone="warning">Simulado</Badge> : null}
                    </div>
                    <p className="mt-1 line-clamp-2 text-[11px] text-muted">{truncate(take.prompt || 'Sem prompt', 90)}</p>
                    <div className="mt-1.5 flex items-center gap-2 text-[11px] text-faint">
                      <span>{formatRelative(take.createdAt)}</span>
                      <span>·</span>
                      <span className="capitalize">{take.status === 'done' ? 'concluído' : take.status === 'queued' ? 'na fila' : take.status === 'running' ? 'gerando' : take.status === 'failed' ? 'falhou' : 'cancelado'}</span>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
