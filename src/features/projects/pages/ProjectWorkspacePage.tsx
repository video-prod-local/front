import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ArrowLeft, Check, Clapperboard, FileText, Image as ImageIcon, Play, ShieldCheck, Sparkles, X } from 'lucide-react';
import { jobApi } from '../../../services/jobApi.ts';
import { projectApi } from '../../../services/projectApi.ts';
import { toApiError } from '../../../services/apiClient.ts';
import type { ProjectView } from '../../../types/project.ts';
import { PROJECT_STATUS_LABEL, countPendingGates, gateDisplay, projectStepper } from '../../../utils/project.ts';
import { Badge } from '../../../components/ui/Badge.tsx';
import { Button } from '../../../components/ui/Button.tsx';
import { Skeleton } from '../../../components/ui/Skeleton.tsx';
import { cn } from '../../../utils/cn.ts';
import { ContextVaultTab } from '../components/ContextVaultTab.tsx';
import { ScenesTab } from '../components/ScenesTab.tsx';
import { ApprovalsTab } from '../components/ApprovalsTab.tsx';
import { ProjectJobsTab } from '../components/ProjectJobsTab.tsx';

type Tab = 'context' | 'scenes' | 'approvals' | 'jobs';

const TABS: Array<{ key: Tab; label: string; icon: typeof FileText }> = [
  { key: 'context', label: 'Contexto', icon: FileText },
  { key: 'scenes', label: 'Cenas', icon: ImageIcon },
  { key: 'approvals', label: 'Aprovações', icon: ShieldCheck },
  { key: 'jobs', label: 'Jobs', icon: Clapperboard },
];

function ProjectStepper({ project }: { project: ProjectView }) {
  const steps = projectStepper(project);
  return (
    <ol className="flex flex-wrap items-center gap-x-1 gap-y-2" aria-label="Etapas do projeto">
      {steps.map((step, index) => (
        <li key={step.key} className="flex items-center gap-1">
          <div className="flex items-center gap-1.5">
            <span
              className={cn(
                'flex size-6 items-center justify-center rounded-full font-mono text-[11px] font-bold',
                step.state === 'done'
                  ? 'bg-success/20 text-success'
                  : step.state === 'current'
                    ? 'bg-accent-soft text-accent ring-1 ring-accent/40'
                    : 'bg-surface-2 text-faint',
              )}
            >
              {step.state === 'done' ? <Check className="size-3.5" aria-hidden="true" /> : index + 1}
            </span>
            <span
              className={cn(
                'text-xs font-medium',
                step.state === 'done' ? 'text-ink' : step.state === 'current' ? 'text-accent' : 'text-faint',
              )}
            >
              {step.label}
            </span>
          </div>
          {index < steps.length - 1 ? (
            <span className={cn('mx-1.5 h-px w-5 sm:w-8', step.state === 'done' ? 'bg-success/40' : 'bg-line')} aria-hidden="true" />
          ) : null}
        </li>
      ))}
    </ol>
  );
}

export default function ProjectWorkspacePage() {
  const { projectId = '' } = useParams();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab | null>(null);
  const hadActiveJob = useRef(false);

  const projectQuery = useQuery({
    queryKey: ['project', projectId],
    queryFn: () => projectApi.get(projectId),
    enabled: Boolean(projectId),
    refetchInterval: (queryState) => (queryState.state.data?.activeJob ? 1500 : false),
  });

  const jobsQuery = useQuery({
    queryKey: ['project', projectId, 'jobs'],
    queryFn: () => jobApi.list({ projectId, limit: 50 }),
    enabled: Boolean(projectId),
    refetchInterval: (queryState) => {
      const jobs = queryState.state.data?.items ?? [];
      return jobs.some((job) => job.status === 'queued' || job.status === 'running') ? 2000 : false;
    },
  });

  const project = projectQuery.data;
  const activeJob = project?.activeJob ?? null;

  // Quando o último job ativo termina, atualiza projeto/projetos/fila.
  useEffect(() => {
    if (activeJob) {
      hadActiveJob.current = true;
      return;
    }
    if (hadActiveJob.current) {
      hadActiveJob.current = false;
      void queryClient.invalidateQueries({ queryKey: ['project', projectId] });
      void queryClient.invalidateQueries({ queryKey: ['project', projectId, 'jobs'] });
      void queryClient.invalidateQueries({ queryKey: ['projects'] });
      void queryClient.invalidateQueries({ queryKey: ['jobs'] });
    }
  }, [activeJob, projectId, queryClient]);

  const runMutation = useMutation({
    mutationFn: (payload: { autoApprove?: boolean } = {}) => projectApi.run(projectId, payload),
    onSuccess: (result, payload) => {
      hadActiveJob.current = true;
      queryClient.setQueryData(['project', projectId], result.project);
      void queryClient.invalidateQueries({ queryKey: ['project', projectId, 'jobs'] });
      void queryClient.invalidateQueries({ queryKey: ['projects'] });
      void queryClient.invalidateQueries({ queryKey: ['jobs'] });
      toast.success(
        payload?.autoApprove
          ? 'Modo Diretor: fluxo automático enfileirado — roteiro, keyframes, render, QA, montagem e gates são aprovados sozinhos até o vídeo final.'
          : 'Fluxo enfileirado — acompanhe o progresso aqui.',
      );
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  const cancelJobMutation = useMutation({
    mutationFn: (jobId: string) => jobApi.cancel(jobId),
    onSuccess: () => {
      toast.message('Cancelamento solicitado.');
      void queryClient.invalidateQueries({ queryKey: ['project', projectId] });
      void queryClient.invalidateQueries({ queryKey: ['project', projectId, 'jobs'] });
      void queryClient.invalidateQueries({ queryKey: ['jobs'] });
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  if (projectQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-72" />
        <Skeleton className="h-16 w-full rounded-2xl" />
        <Skeleton className="h-10 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    );
  }

  if (projectQuery.isError || !project) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-danger/30 bg-danger-soft p-5 text-sm text-danger">
        <p className="font-semibold">Projeto não encontrado.</p>
        <p className="mt-1 text-xs opacity-90">{projectQuery.isError ? toApiError(projectQuery.error).message : 'Sem dados.'}</p>
        <Link to="/projects" className="mt-3 inline-block">
          <Button variant="secondary" size="sm">
            Voltar para Projetos
          </Button>
        </Link>
      </div>
    );
  }

  const status = PROJECT_STATUS_LABEL[project.status];
  const pendingGates = countPendingGates(project);
  const jobs = jobsQuery.data?.items ?? [];
  const activeTab: Tab = tab ?? (project.scenes.length === 0 ? 'context' : 'scenes');
  const hasApprovedGate = (Object.keys(project.gates) as Array<keyof typeof project.gates>).some((key) => project.gates[key].status === 'approved');

  const counts: Record<Tab, string | null> = {
    context: null,
    scenes: String(project.scenes.length),
    approvals: pendingGates > 0 ? String(pendingGates) : null,
    jobs: jobs.length > 0 ? String(jobs.length) : null,
  };

  return (
    <div className="space-y-5">
      {/* Cabeçalho */}
      <div className="space-y-3">
        <Link to="/projects" className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-ink">
          <ArrowLeft className="size-3.5" aria-hidden="true" /> Projetos
        </Link>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-xl font-semibold text-ink sm:text-2xl">{project.name}</h2>
              <Badge tone={status.tone} dot pulse={project.status === 'in_progress' && Boolean(activeJob)}>
                {status.label}
              </Badge>
            </div>
            {project.description ? <p className="mt-1 max-w-2xl text-sm text-muted">{project.description}</p> : null}
            <div className="mt-2 flex flex-wrap gap-1.5">
              <Badge tone="neutral">{project.format.aspectRatio}</Badge>
              <Badge tone="neutral">{project.format.targetDurationSec}s alvo</Badge>
              <Badge tone="neutral">{project.format.fps} fps</Badge>
              <Badge tone="neutral">
                {project.stats.scenesTotal} cena{project.stats.scenesTotal === 1 ? '' : 's'}
              </Badge>
              {project.stats.durationSec > 0 ? <Badge tone="neutral">{project.stats.durationSec}s de vídeo</Badge> : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeJob ? (
              <>
                <div className="min-w-[200px] rounded-xl border border-accent/25 bg-accent-soft px-3 py-2">
                  <div className="flex items-center justify-between gap-3 text-xs text-accent">
                    <span className="truncate">{activeJob.currentStep ?? 'Executando…'}</span>
                    <span className="font-mono font-semibold">{activeJob.progress}%</span>
                  </div>
                </div>
                <Button
                  variant="danger"
                  size="sm"
                  loading={cancelJobMutation.isPending}
                  onClick={() => cancelJobMutation.mutate(activeJob.jobId)}
                >
                  <X className="size-3.5" aria-hidden="true" /> Cancelar
                </Button>
              </>
            ) : project.status === 'awaiting_approval' ? (
              <Button variant="primary" onClick={() => setTab('approvals')}>
                <ShieldCheck className="size-4" aria-hidden="true" /> Revisar e aprovar
              </Button>
            ) : (
              <>
                <Button onClick={() => runMutation.mutate({})} loading={runMutation.isPending} title="Executar o fluxo interno (briefing → roteiro → keyframes → render → montagem), parando nos gates de aprovação">
                  <Play className="size-4" aria-hidden="true" /> Executar fluxo
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => runMutation.mutate({ autoApprove: true })}
                  loading={runMutation.isPending}
                  title="Modo Diretor automático: gera roteiro, keyframes, render, QA e montagem e aprova os gates sozinho até o vídeo final (use quando quiser o fluxo de ponta a ponta sem revisar cada etapa)"
                >
                  <Sparkles className="size-4" aria-hidden="true" /> Modo Diretor
                </Button>
              </>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-line bg-surface px-4 py-3">
          <ProjectStepper project={project} />
        </div>
      </div>

      {/* Abas */}
      <div>
        <div className="flex gap-1 overflow-x-auto border-b border-line" role="tablist" aria-label="Seções do projeto">
          {TABS.map((item) => {
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.key)}
                className={cn(
                  'relative flex shrink-0 items-center gap-1.5 px-3.5 py-2.5 text-sm font-medium transition-colors',
                  active ? 'text-ink' : 'text-muted hover:text-ink',
                )}
              >
                <item.icon className="size-4" aria-hidden="true" />
                {item.label}
                {counts[item.key] ? (
                  <span className={cn('rounded-full px-1.5 py-0.5 font-mono text-[10px]', item.key === 'approvals' ? 'bg-warning-soft text-warning' : 'bg-surface-2 text-muted')}>
                    {counts[item.key]}
                  </span>
                ) : null}
                {active ? <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-primary" aria-hidden="true" /> : null}
              </button>
            );
          })}
        </div>

        <div className="pt-4" role="tabpanel">
          {activeJob && activeTab !== 'jobs' ? (
            <div className="mb-4 rounded-xl border border-accent/25 bg-accent-soft px-3.5 py-2.5 text-xs text-accent">
              Fluxo em execução ({activeJob.progress}% · {activeJob.currentStep ?? 'executando…'}). O projeto atualiza sozinho; edições ficam disponíveis quando
              terminar.
            </div>
          ) : null}

          {activeTab === 'context' ? <ContextVaultTab project={project} /> : null}
          {activeTab === 'scenes' ? <ScenesTab project={project} onRun={() => runMutation.mutate({})} running={runMutation.isPending} /> : null}
          {activeTab === 'approvals' ? <ApprovalsTab project={project} /> : null}
          {activeTab === 'jobs' ? (
            <ProjectJobsTab
              jobs={jobs}
              active={Boolean(activeJob)}
              onCancel={(jobId) => cancelJobMutation.mutate(jobId)}
              cancellingId={cancelJobMutation.isPending ? (cancelJobMutation.variables ?? null) : null}
            />
          ) : null}
        </div>
      </div>

      {/* Linha de status dos gates (resumo) */}
      {activeTab !== 'approvals' && hasApprovedGate ? (
        <p className="text-[11px] text-faint">
          Aprovações vigentes:{' '}
          {(['storyboard', 'keyframes', 'final'] as const)
            .filter((key) => gateDisplay(project, key).status === 'approved')
            .map((key) => gateDisplay(project, key).label + ' ' + key)
            .join(' · ')}
        </p>
      ) : null}
    </div>
  );
}
