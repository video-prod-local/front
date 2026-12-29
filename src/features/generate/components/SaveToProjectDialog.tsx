import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { FolderPlus } from 'lucide-react';
import type { GenerationView } from '../../../types/generation.ts';
import { generationApi } from '../../../services/generationApi.ts';
import { projectApi } from '../../../services/projectApi.ts';
import { toApiError } from '../../../services/apiClient.ts';
import { Button } from '../../../components/ui/Button.tsx';
import { Modal } from '../../../components/ui/Modal.tsx';
import { SegmentedControl } from '../../../components/ui/SegmentedControl.tsx';
import { cn } from '../../../utils/cn.ts';

type Target = 'keyframe' | 'clip' | 'reference';

export function SaveToProjectDialog({
  open,
  onClose,
  generation,
}: {
  open: boolean;
  onClose: () => void;
  generation: GenerationView;
}) {
  const queryClient = useQueryClient();
  const defaultTarget: Target = generation.kind === 'image' ? 'keyframe' : 'clip';
  const [projectId, setProjectId] = useState('');
  const [sceneId, setSceneId] = useState('');
  const [target, setTarget] = useState<Target>(defaultTarget);
  const [replace, setReplace] = useState(false);

  const projectsQuery = useQuery({
    queryKey: ['projects', 'save-dialog'],
    queryFn: () => projectApi.list({ limit: 50 }),
    enabled: open,
  });
  const projects = projectsQuery.data?.items ?? [];

  useEffect(() => {
    if (!open) return;
    setTarget(defaultTarget);
    setReplace(false);
    setSceneId('');
    const first = projectsQuery.data?.items[0];
    if (first && !projectId) setProjectId(first.projectId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (open && !projectId && projects.length > 0) setProjectId(projects[0]?.projectId ?? '');
  }, [open, projectId, projects]);

  useEffect(() => {
    setSceneId('');
    setReplace(false);
  }, [projectId, target]);

  const projectQuery = useQuery({
    queryKey: ['project', projectId],
    queryFn: () => projectApi.get(projectId),
    enabled: open && Boolean(projectId),
    staleTime: 5_000,
  });
  const project = projectQuery.data;
  const scenes = project?.scenes ?? [];
  const selectedScene = scenes.find((scene) => scene.sceneId === sceneId) ?? null;
  const needsScene = target !== 'reference';
  const occupied =
    target === 'keyframe' ? Boolean(selectedScene?.keyframeAssetId) : target === 'clip' ? Boolean(selectedScene?.clipAssetId) : false;

  const mutation = useMutation({
    mutationFn: () =>
      generationApi.saveToProject(generation.generationId, {
        projectId,
        target,
        ...(needsScene ? { sceneId } : sceneId ? { sceneId } : {}),
        ...(occupied && replace ? { replace: true } : {}),
      }),
    onSuccess: (result) => {
      toast.success('Take salvo no projeto.');
      queryClient.setQueryData(['project', projectId], result.project);
      void queryClient.invalidateQueries({ queryKey: ['projects'] });
      void queryClient.invalidateQueries({ queryKey: ['generations'] });
      onClose();
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  const disabledReason = !projectId
    ? 'Escolha um projeto.'
    : needsScene && !sceneId
      ? 'Escolha a cena de destino.'
      : occupied && !replace
        ? `A cena já tem ${target === 'keyframe' ? 'keyframe' : 'clipe'} — marque "substituir".`
        : null;

  const targetOptions: Array<{ value: Target; label: string }> =
    generation.kind === 'image'
      ? [
          { value: 'keyframe', label: 'Keyframe da cena' },
          { value: 'reference', label: 'Referência' },
        ]
      : [
          { value: 'clip', label: 'Clipe da cena' },
          { value: 'reference', label: 'Referência' },
        ];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Salvar no projeto"
      description="O arquivo do take é copiado para o projeto e passa a valer nas aprovações."
      size="md"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            onClick={() => mutation.mutate()}
            loading={mutation.isPending}
            disabled={Boolean(disabledReason)}
            title={disabledReason ?? undefined}
          >
            <FolderPlus className="size-4" aria-hidden="true" /> Salvar no projeto
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {projectsQuery.isLoading ? (
          <p className="py-4 text-center text-sm text-muted">Carregando projetos…</p>
        ) : projectsQuery.isError ? (
          <p className="py-4 text-center text-sm text-danger">{toApiError(projectsQuery.error).message}</p>
        ) : projects.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line p-5 text-center text-sm text-muted">
            <p>Você ainda não tem projetos.</p>
            <Link to="/projects" onClick={onClose} className="mt-2 inline-block font-medium text-primary hover:underline">
              Criar um projeto
            </Link>
          </div>
        ) : (
          <>
            <div>
              <label htmlFor="save-project" className="mb-1.5 block text-xs font-medium text-muted">
                Projeto
              </label>
              <select
                id="save-project"
                value={projectId}
                onChange={(event) => setProjectId(event.target.value)}
                className="h-10 w-full rounded-xl border border-line-strong bg-surface-2 px-3 text-sm text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
              >
                <option value="">Selecione…</option>
                {projects.map((item) => (
                  <option key={item.projectId} value={item.projectId}>
                    {item.name} ({item.scenes.length} cena{item.scenes.length === 1 ? '' : 's'})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="mb-1.5 text-xs font-medium text-muted">Salvar como</div>
              <SegmentedControl<Target>
                ariaLabel="Destino no projeto"
                value={target}
                onChange={(value) => setTarget(value)}
                options={targetOptions}
              />
            </div>

            <div>
              <label htmlFor="save-scene" className="mb-1.5 block text-xs font-medium text-muted">
                Cena {needsScene ? <span className="font-semibold text-warning">obrigatória</span> : <span className="text-faint">(opcional)</span>}
              </label>
              <select
                id="save-scene"
                value={sceneId}
                onChange={(event) => {
                  setSceneId(event.target.value);
                  setReplace(false);
                }}
                disabled={!project}
                className="h-10 w-full rounded-xl border border-line-strong bg-surface-2 px-3 text-sm text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:opacity-50"
              >
                <option value="">{needsScene ? 'Selecione a cena…' : 'Nenhuma (referência do projeto)'}</option>
                {scenes.map((scene) => {
                  const has = target === 'keyframe' ? Boolean(scene.keyframeAssetId) : target === 'clip' ? Boolean(scene.clipAssetId) : false;
                  return (
                    <option key={scene.sceneId} value={scene.sceneId}>
                      {String(scene.order + 1).padStart(2, '0')} · {scene.title}
                      {has ? ' — já tem ' + (target === 'keyframe' ? 'keyframe' : 'clipe') : ''}
                    </option>
                  );
                })}
              </select>
              {!needsScene ? (
                <p className="mt-1 text-[11px] text-faint">
                  Sem cena: vira referência do projeto inteiro (entra no hash do contexto). Com cena: entra também nas referências da cena.
                </p>
              ) : null}
              {projectQuery.isLoading && projectId ? <p className="mt-1 text-[11px] text-faint">Carregando cenas…</p> : null}
            </div>

            {occupied ? (
              <label
                className={cn(
                  'flex cursor-pointer items-start gap-2 rounded-xl border px-3 py-2.5 text-xs',
                  replace ? 'border-warning/50 bg-warning-soft text-warning' : 'border-line bg-surface-2 text-muted',
                )}
              >
                <input
                  type="checkbox"
                  checked={replace}
                  onChange={(event) => setReplace(event.target.checked)}
                  className="mt-0.5 accent-[var(--color-warning)]"
                />
                <span>
                  Substituir o {target === 'keyframe' ? 'keyframe' : 'clipe'} atual da cena. As aprovações seguintes serão invalidadas (o snapshot mudou).
                </span>
              </label>
            ) : null}

            <p className="rounded-lg border border-line bg-surface-2/60 px-3 py-2 text-[11px] text-muted">
              Salvar altera o snapshot: aprovações de Keyframes/Corte final (ou do Roteiro, no caso de referência do projeto) precisam ser refeitas.
            </p>

            {disabledReason ? <p className="text-[11px] text-warning">{disabledReason}</p> : null}
          </>
        )}
      </div>
    </Modal>
  );
}

export default SaveToProjectDialog;
