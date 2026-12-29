import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ChevronDown, ListChecks, X } from 'lucide-react';
import type { JobRecord, JobStatus } from '../../../types/job.ts';
import { jobApi } from '../../../services/jobApi.ts';
import { toApiError } from '../../../services/apiClient.ts';
import { Badge } from '../../../components/ui/Badge.tsx';
import type { BadgeTone } from '../../../components/ui/Badge.tsx';
import { Button } from '../../../components/ui/Button.tsx';
import { EmptyState } from '../../../components/ui/EmptyState.tsx';
import { SegmentedControl } from '../../../components/ui/SegmentedControl.tsx';
import { Skeleton } from '../../../components/ui/Skeleton.tsx';
import { Progress } from '../../../components/ui/Progress.tsx';
import { cn } from '../../../utils/cn.ts';
import { formatClock, formatDuration, formatRelative } from '../../../utils/format.ts';

type Filter = 'all' | JobStatus;

const FILTERS: Array<{ value: Filter; label: string }> = [
  { value: 'all', label: 'Todos' },
  { value: 'queued', label: 'Na fila' },
  { value: 'running', label: 'Rodando' },
  { value: 'done', label: 'Concluídos' },
  { value: 'failed', label: 'Falhos' },
  { value: 'cancelled', label: 'Cancelados' },
];

const STATUS: Record<JobStatus, { label: string; tone: BadgeTone }> = {
  queued: { label: 'Na fila', tone: 'neutral' },
  running: { label: 'Rodando', tone: 'accent' },
  done: { label: 'Concluído', tone: 'success' },
  failed: { label: 'Falhou', tone: 'danger' },
  cancelled: { label: 'Cancelado', tone: 'neutral' },
};

const TYPE_LABEL: Record<JobRecord['type'], string> = {
  generation: 'Take',
  workflow: 'Fluxo',
  scene: 'Cena',
  model_install: 'Modelo',
  reference_analyze: 'Referência',
  editor_export: 'Editor (exportação)',
  asset_upscale: 'Ampliação (upscale)',
};

export default function JobsPage() {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<Filter>('all');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const query = useQuery({
    queryKey: ['jobs', 'list'],
    queryFn: () => jobApi.list({ limit: 60 }),
    refetchInterval: (queryState) => {
      const items = queryState.state.data?.items ?? [];
      return items.some((job) => job.status === 'queued' || job.status === 'running') ? 2000 : false;
    },
  });

  const items = query.data?.items ?? [];
  const hasActive = items.some((job) => job.status === 'queued' || job.status === 'running');

  useEffect(() => {
    if (!hasActive) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [hasActive]);

  const cancelMutation = useMutation({
    mutationFn: (jobId: string) => jobApi.cancel(jobId),
    onSuccess: () => {
      toast.message('Cancelamento solicitado.');
      void queryClient.invalidateQueries({ queryKey: ['jobs'] });
      void queryClient.invalidateQueries({ queryKey: ['generations'] });
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  const filtered = filter === 'all' ? items : items.filter((job) => job.status === filter);
  const counts = {
    queued: items.filter((job) => job.status === 'queued').length,
    running: items.filter((job) => job.status === 'running').length,
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold text-ink">Fila de jobs</h2>
          <p className="mt-1 text-sm text-muted">
            A GPU processa um job por vez. {counts.running > 0 ? `${counts.running} rodando` : 'nada rodando agora'}
            {counts.queued > 0 ? ` · ${counts.queued} na fila` : ''}.
          </p>
        </div>
        <SegmentedControl<Filter> ariaLabel="Filtrar jobs" value={filter} onChange={setFilter} options={FILTERS} size="sm" />
      </div>

      {query.isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-20 w-full rounded-2xl" />
          <Skeleton className="h-20 w-full rounded-2xl" />
        </div>
      ) : query.isError ? (
        <div className="rounded-2xl border border-danger/30 bg-danger-soft p-4 text-xs text-danger">
          <p className="font-medium">Não foi possível carregar a fila.</p>
          <p className="mt-0.5 opacity-90">{toApiError(query.error).message}</p>
          <Button size="sm" variant="secondary" className="mt-3" onClick={() => void query.refetch()}>
            Tentar novamente
          </Button>
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={ListChecks}
          title={items.length === 0 ? 'Nenhum job ainda' : 'Nenhum job com este filtro'}
          description="Os jobs aparecem aqui quando você gera um take em Gerar."
          className="bg-surface/40 py-14"
        />
      ) : (
        <div className="space-y-2">
          {filtered.map((job) => {
            const status = STATUS[job.status];
            const isActive = job.status === 'queued' || job.status === 'running';
            const open = expanded === job.jobId;
            const startedMs = job.startedAt ? Date.parse(job.startedAt) : NaN;
            const elapsedSec = Number.isFinite(startedMs)
              ? isActive
                ? Math.max(0, Math.round((now - startedMs) / 1000))
                : job.finishedAt
                  ? Math.max(0, Math.round((Date.parse(job.finishedAt) - startedMs) / 1000))
                  : null
              : null;

            return (
              <article key={job.jobId} className="rounded-2xl border border-line bg-surface shadow-card">
                <div className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <button
                    type="button"
                    onClick={() => setExpanded(open ? null : job.jobId)}
                    aria-expanded={open}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <ChevronDown className={cn('size-4 shrink-0 text-faint transition-transform', open && 'rotate-180')} aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge tone="primary">{TYPE_LABEL[job.type]}</Badge>
                        <span className="truncate text-xs font-medium text-ink">{job.currentStep ?? '—'}</span>
                        <Badge tone={status.tone} dot pulse={job.status === 'running'}>
                          {status.label}
                        </Badge>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[11px] text-faint">
                        <span>{job.jobId.slice(0, 8)}</span>
                        {job.generationId ? <span>take {job.generationId.slice(0, 8)}</span> : null}
                        <span>· {formatRelative(job.createdAt)}</span>
                        {elapsedSec !== null ? <span>· {formatDuration(elapsedSec)}</span> : null}
                        {job.attempts > 0 ? <span>· tentativa {job.attempts}/{job.maxAttempts}</span> : null}
                      </div>
                    </div>
                  </button>

                  <div className="flex w-full items-center gap-2 sm:w-auto">
                    {isActive ? (
                      <div className="w-28">
                        <Progress value={job.progress} estimated={job.status === 'queued'} size="sm" label={job.currentStep ?? undefined} />
                      </div>
                    ) : null}
                    {isActive ? (
                      <Button
                        size="sm"
                        variant="danger"
                        loading={cancelMutation.isPending && cancelMutation.variables === job.jobId}
                        onClick={() => cancelMutation.mutate(job.jobId)}
                      >
                        <X className="size-3.5" aria-hidden="true" /> Cancelar
                      </Button>
                    ) : null}
                  </div>
                </div>

                {open ? (
                  <div className="space-y-3 border-t border-line px-4 py-3">
                    {job.error ? (
                      <div className="rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-xs text-danger">
                        <span className="font-mono">{job.error.code}</span> — {job.error.message}
                      </div>
                    ) : null}
                    {job.result ? (
                      <div className="rounded-lg bg-surface-2 px-3 py-2 font-mono text-[11px] text-muted">
                        result: {JSON.stringify(job.result)}
                      </div>
                    ) : null}
                    <div>
                      <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-faint">Logs</div>
                      <div className="max-h-56 space-y-1 overflow-y-auto rounded-lg bg-canvas px-3 py-2 font-mono text-[11px]">
                        {job.logs.length === 0 ? (
                          <div className="text-faint">Sem logs.</div>
                        ) : (
                          job.logs.map((entry, index) => (
                            <div key={`${entry.at}-${index}`} className="flex gap-2">
                              <span className="shrink-0 text-faint">{formatClock(entry.at)}</span>
                              <span className={cn('shrink-0 uppercase', entry.level === 'error' ? 'text-danger' : entry.level === 'warn' ? 'text-warning' : 'text-accent')}>
                                {entry.level}
                              </span>
                              <span className="text-muted">{entry.message}</span>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
