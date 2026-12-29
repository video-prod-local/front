import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ArrowRight, FolderKanban, Plus, Trash2 } from 'lucide-react';
import type { AspectRatio } from '../../../types/project.ts';
import { projectApi } from '../../../services/projectApi.ts';
import { toApiError } from '../../../services/apiClient.ts';
import { PROJECT_STATUS_LABEL, countPendingGates, scenesSorted } from '../../../utils/project.ts';
import { Badge } from '../../../components/ui/Badge.tsx';
import { Button } from '../../../components/ui/Button.tsx';
import { Card } from '../../../components/ui/Card.tsx';
import { EmptyState } from '../../../components/ui/EmptyState.tsx';
import { Modal } from '../../../components/ui/Modal.tsx';
import { Progress } from '../../../components/ui/Progress.tsx';
import { SegmentedControl } from '../../../components/ui/SegmentedControl.tsx';
import { AspectRatioPicker } from '../../../components/ui/AspectRatioPicker.tsx';
import { Skeleton } from '../../../components/ui/Skeleton.tsx';
import { formatRelative } from '../../../utils/format.ts';

const ASPECT_OPTIONS: AspectRatio[] = ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'];

export default function ProjectsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ projectId: string; name: string } | null>(null);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('16:9');
  const [targetDurationSec, setTargetDurationSec] = useState(30);
  const [fps, setFps] = useState<'24' | '30'>('24');

  const query = useQuery({
    queryKey: ['projects', 'list'],
    queryFn: () => projectApi.list({ limit: 50 }),
    refetchInterval: (queryState) => (queryState.state.data?.items ?? []).some((item) => item.activeJob) ? 2500 : false,
  });

  const openCreate = () => {
    setName('');
    setDescription('');
    setAspectRatio('16:9');
    setTargetDurationSec(30);
    setFps('24');
    setCreateOpen(true);
  };

  const createMutation = useMutation({
    mutationFn: () =>
      projectApi.create({
        name: name.trim(),
        description: description.trim(),
        format: { aspectRatio, targetDurationSec, fps: Number(fps) },
      }),
    onSuccess: (project) => {
      setCreateOpen(false);
      toast.success('Projeto criado.');
      void queryClient.invalidateQueries({ queryKey: ['projects'] });
      navigate(`/projects/${project.projectId}`);
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  const deleteMutation = useMutation({
    mutationFn: (projectId: string) => projectApi.remove(projectId),
    onSuccess: () => {
      setDeleteTarget(null);
      toast.success('Projeto excluído.');
      void queryClient.invalidateQueries({ queryKey: ['projects'] });
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  const projects = query.data?.items ?? [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold text-ink">Projetos</h2>
          <p className="mt-1 text-sm text-muted">
            Garantia de contexto: aprove roteiro, keyframes e corte final. O que você aprova é exatamente o que sai.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="size-4" aria-hidden="true" /> Novo projeto
        </Button>
      </div>

      {query.isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-52 rounded-2xl" />
          ))}
        </div>
      ) : query.isError ? (
        <div className="rounded-2xl border border-danger/30 bg-danger-soft p-4 text-xs text-danger">
          <p className="font-medium">Não foi possível carregar os projetos.</p>
          <p className="mt-0.5 opacity-90">{toApiError(query.error).message}</p>
          <Button size="sm" variant="secondary" className="mt-3" onClick={() => void query.refetch()}>
            Tentar novamente
          </Button>
        </div>
      ) : projects.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="Nenhum projeto ainda"
          description="Crie um projeto para transformar seu briefing em vídeo aprovado cena por cena — com Cofre de Contexto, roteiro, keyframes e corte final aprovados por hash."
          action={
            <Button onClick={openCreate}>
              <Plus className="size-4" aria-hidden="true" /> Criar primeiro projeto
            </Button>
          }
          className="bg-surface/40 py-14"
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {projects.map((project) => {
            const status = PROJECT_STATUS_LABEL[project.status];
            const pending = countPendingGates(project);
            const job = project.activeJob;
            return (
              <Card key={project.projectId} className="flex flex-col gap-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="truncate font-display text-base font-semibold text-ink">{project.name}</h3>
                    <p className="mt-0.5 text-[11px] text-faint">Atualizado {formatRelative(project.updatedAt)}</p>
                  </div>
                  <Badge tone={status.tone} dot pulse={project.status === 'in_progress' && Boolean(job)}>
                    {status.label}
                  </Badge>
                </div>

                {project.description ? <p className="line-clamp-2 text-xs text-muted">{project.description}</p> : null}

                <div className="flex flex-wrap gap-1.5">
                  <Badge tone="neutral">{project.format.aspectRatio}</Badge>
                  <Badge tone="neutral">{project.format.targetDurationSec}s alvo</Badge>
                  <Badge tone="neutral">
                    {project.scenes.length} cena{project.scenes.length === 1 ? '' : 's'}
                  </Badge>
                  {pending > 0 && project.status !== 'draft' ? <Badge tone="warning">{pending} aprovação(ões) pendente(s)</Badge> : null}
                </div>

                {job ? (
                  <div className="space-y-1.5 rounded-lg border border-accent/20 bg-accent-soft/60 px-2.5 py-2">
                    <div className="flex items-center justify-between text-[11px] text-accent">
                      <span className="truncate">{job.currentStep ?? 'Executando…'}</span>
                      <span className="font-mono">{job.progress}%</span>
                    </div>
                    <Progress value={job.progress} estimated={job.status === 'queued'} size="sm" label={job.currentStep ?? undefined} />
                  </div>
                ) : (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] text-faint">
                      <span>
                        {project.stats.scenesTotal > 0
                          ? `${scenesSorted(project.scenes).filter((scene) => scene.clipAssetId).length}/${project.stats.scenesTotal} cenas renderizadas`
                          : 'Sem cenas ainda'}
                      </span>
                      <span className="font-mono">{project.stats.progressPercent}%</span>
                    </div>
                    <Progress value={project.stats.progressPercent} size="sm" />
                  </div>
                )}

                <div className="mt-auto flex items-center gap-1.5 border-t border-line pt-3">
                  <Link to={`/projects/${project.projectId}`} className="flex-1">
                    <Button variant="secondary" size="sm" fullWidth>
                      Abrir <ArrowRight className="size-3.5" aria-hidden="true" />
                    </Button>
                  </Link>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-danger hover:bg-danger/10 hover:text-danger"
                    onClick={() => setDeleteTarget({ projectId: project.projectId, name: project.name })}
                    title="Excluir projeto"
                    aria-label={`Excluir projeto ${project.name}`}
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Novo projeto */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Novo projeto"
        description="O contexto completo (briefing, estilo, personagens) você preenche depois, no Cofre de Contexto."
        size="md"
        footer={
          <>
            <Button variant="ghost" onClick={() => setCreateOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={() => createMutation.mutate()} loading={createMutation.isPending} disabled={name.trim().length === 0}>
              Criar projeto
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div>
            <label htmlFor="project-name" className="mb-1.5 block text-xs font-medium text-muted">
              Nome do projeto <span className="text-warning">*</span>
            </label>
            <input
              id="project-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={120}
              placeholder="Ex.: Café Aurora — campanha de inverno"
              className="h-10 w-full rounded-xl border border-line-strong bg-surface-2 px-3 text-sm text-ink placeholder:text-faint focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
          </div>

          <div>
            <label htmlFor="project-description" className="mb-1.5 block text-xs font-medium text-muted">
              Descrição curta <span className="text-faint">(opcional)</span>
            </label>
            <textarea
              id="project-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              rows={2}
              maxLength={2000}
              placeholder="Para quem é, onde será publicado…"
              className="w-full resize-y rounded-xl border border-line-strong bg-surface-2 px-3 py-2 text-sm text-ink placeholder:text-faint focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
          </div>

          <div>
            <div className="mb-1.5 text-xs font-medium text-muted">Proporção</div>
            <AspectRatioPicker options={ASPECT_OPTIONS} value={aspectRatio} onChange={(value) => setAspectRatio(value as AspectRatio)} />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor="project-duration" className="text-xs font-medium text-muted">
                Duração alvo
              </label>
              <span className="font-mono text-sm font-semibold text-ink">{targetDurationSec} s</span>
            </div>
            <input
              id="project-duration"
              type="range"
              min={5}
              max={180}
              step={5}
              value={targetDurationSec}
              onChange={(event) => setTargetDurationSec(Number(event.target.value))}
              className="w-full"
            />
            <div className="mt-1 flex justify-between font-mono text-[10px] text-faint">
              <span>5 s</span>
              <span>180 s</span>
            </div>
          </div>

          <div>
            <div className="mb-1.5 text-xs font-medium text-muted">FPS</div>
            <SegmentedControl<'24' | '30'>
              ariaLabel="FPS"
              value={fps}
              onChange={setFps}
              options={[
                { value: '24', label: '24 fps' },
                { value: '30', label: '30 fps' },
              ]}
            />
          </div>
        </div>
      </Modal>

      {/* Confirmar exclusão */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Excluir projeto?"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleteTarget(null)}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              loading={deleteMutation.isPending}
              onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget.projectId)}
            >
              Excluir projeto
            </Button>
          </>
        }
      >
        <p className="text-sm text-muted">
          O projeto <strong className="text-ink">{deleteTarget?.name}</strong> sai da lista. Os takes avulsos continuam na Biblioteca. Não é
          possível excluir com um fluxo em execução.
        </p>
      </Modal>
    </div>
  );
}
