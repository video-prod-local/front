import { useState } from 'react';
import { ChevronDown, X } from 'lucide-react';
import type { JobRecord } from '../../../types/job.ts';
import { Badge } from '../../../components/ui/Badge.tsx';
import type { BadgeTone } from '../../../components/ui/Badge.tsx';
import { Button } from '../../../components/ui/Button.tsx';
import { EmptyState } from '../../../components/ui/EmptyState.tsx';
import { Progress } from '../../../components/ui/Progress.tsx';
import { cn } from '../../../utils/cn.ts';
import { formatClock, formatDuration, formatRelative } from '../../../utils/format.ts';
import { ListChecks } from 'lucide-react';

const STATUS: Record<JobRecord['status'], { label: string; tone: BadgeTone }> = {
  queued: { label: 'Na fila', tone: 'neutral' },
  running: { label: 'Rodando', tone: 'accent' },
  done: { label: 'Concluído', tone: 'success' },
  failed: { label: 'Falhou', tone: 'danger' },
  cancelled: { label: 'Cancelado', tone: 'neutral' },
};

const TYPE: Record<JobRecord['type'], string> = {
  workflow: 'Fluxo',
  scene: 'Cena',
  generation: 'Take',
  model_install: 'Modelo',
  reference_analyze: 'Referência',
  editor_export: 'Editor (exportação)',
  asset_upscale: 'Ampliação (upscale)',
};

function describeResult(job: JobRecord): string | null {
  if (job.error) return `${job.error.code}: ${job.error.message}`;
  const result = job.result;
  if (!result) return null;
  if (typeof result['waitingApproval'] === 'string') {
    const map: Record<string, string> = { storyboard: 'Roteiro', keyframes: 'Keyframes', final: 'Corte final' };
    return `Parou aguardando aprovação: ${map[result['waitingApproval']] ?? result['waitingApproval']}`;
  }
  if (Array.isArray(result['needsReview']) && (result['needsReview'] as unknown[]).length > 0) {
    return `QA reprovada em ${(result['needsReview'] as unknown[]).length} cena(s) — revise e use “Renderizar cena”.`;
  }
  if (result['completed'] === true) return 'Fluxo concluído — projeto entregue.';
  if (typeof result['stage'] === 'string') return `Etapa “${String(result['stage'])}” concluída.`;
  return null;
}

export function ProjectJobsTab({
  jobs,
  active,
  onCancel,
  cancellingId,
}: {
  jobs: JobRecord[];
  active: boolean;
  onCancel: (jobId: string) => void;
  cancellingId: string | null;
}) {
  const [expanded, setExpanded] = useState<string | null>(null);

  if (jobs.length === 0) {
    return (
      <EmptyState
        icon={ListChecks}
        title="Nenhum job ainda"
        description={active ? 'Carregando fila…' : 'Execute o fluxo na aba Cenas/Aprovações ou aguarde — os jobs deste projeto aparecem aqui com logs.'}
        className="bg-surface/40 py-10"
      />
    );
  }

  return (
    <div className="space-y-2">
      {jobs.map((job) => {
        const status = STATUS[job.status];
        const isActive = job.status === 'queued' || job.status === 'running';
        const open = expanded === job.jobId;
        const resultText = describeResult(job);
        const startedMs = job.startedAt ? Date.parse(job.startedAt) : NaN;
        const elapsedSec =
          Number.isFinite(startedMs) && job.finishedAt && !isActive ? Math.max(0, Math.round((Date.parse(job.finishedAt) - startedMs) / 1000)) : null;
        const isScene = job.type === 'scene';

        return (
          <article key={job.jobId} className="rounded-2xl border border-line bg-surface shadow-card">
            <div className="flex flex-wrap items-center gap-3 px-4 py-3">
              <button type="button" onClick={() => setExpanded(open ? null : job.jobId)} aria-expanded={open} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                <ChevronDown className={cn('size-4 shrink-0 text-faint transition-transform', open && 'rotate-180')} aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone="primary">{TYPE[job.type]}</Badge>
                    {isScene && typeof job.params['stage'] === 'string' ? <Badge tone="neutral">etapa: {String(job.params['stage'])}</Badge> : null}
                    <span className="truncate text-xs font-medium text-ink">{job.currentStep ?? '—'}</span>
                    <Badge tone={status.tone} dot pulse={job.status === 'running'}>
                      {status.label}
                    </Badge>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[11px] text-faint">
                    <span>{job.jobId.slice(0, 8)}</span>
                    <span>· {formatRelative(job.createdAt)}</span>
                    {elapsedSec !== null ? <span>· {formatDuration(elapsedSec)}</span> : null}
                    {job.attempts > 0 ? (
                      <span>
                        · tentativa {job.attempts}/{job.maxAttempts}
                      </span>
                    ) : null}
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
                  <Button size="sm" variant="danger" loading={cancellingId === job.jobId} onClick={() => onCancel(job.jobId)}>
                    <X className="size-3.5" aria-hidden="true" /> Cancelar
                  </Button>
                ) : null}
              </div>
            </div>

            {resultText && !open ? (
              <div className={cn('border-t border-line px-4 py-2 text-[11px]', job.error ? 'text-danger' : 'text-muted')}>{resultText}</div>
            ) : null}

            {open ? (
              <div className="space-y-3 border-t border-line px-4 py-3">
                {resultText ? (
                  <div className={cn('rounded-lg px-3 py-2 text-xs', job.error ? 'border border-danger/30 bg-danger-soft text-danger' : 'bg-surface-2 text-muted')}>
                    {resultText}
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
  );
}

export default ProjectJobsTab;
