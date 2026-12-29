import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  ArrowDown,
  ArrowUp,
  Clapperboard,
  Eye,
  Image as ImageIcon,
  Pencil,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import type { ProjectView, SceneDoc, SceneDraft } from '../../../types/project.ts';
import { projectApi } from '../../../services/projectApi.ts';
import type { ScenePayload } from '../../../services/projectApi.ts';
import { toApiError } from '../../../services/apiClient.ts';
import { SCENE_STATUS_LABEL, emptySceneDraft, sceneToDraft, scenesSorted } from '../../../utils/project.ts';
import { Badge } from '../../../components/ui/Badge.tsx';
import { Button } from '../../../components/ui/Button.tsx';
import { EmptyState } from '../../../components/ui/EmptyState.tsx';
import { Modal } from '../../../components/ui/Modal.tsx';
import { cn } from '../../../utils/cn.ts';

const INPUT =
  'h-9 w-full rounded-lg border border-line-strong bg-surface-2 px-2.5 text-sm text-ink placeholder:text-faint focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30';
const TEXTAREA =
  'w-full resize-y rounded-lg border border-line-strong bg-surface-2 px-2.5 py-2 text-sm text-ink placeholder:text-faint focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30';

function draftToPayload(draft: SceneDraft): ScenePayload {
  const trimmedSeed = draft.seed.trim();
  return {
    title: draft.title.trim(),
    action: draft.action.trim(),
    durationSec: Math.min(30, Math.max(1, Math.round(Number(draft.durationSec) || 1))),
    camera: draft.camera.trim(),
    onScreenText: draft.onScreenText.trim(),
    narration: draft.narration.trim(),
    prompt: draft.prompt.trim(),
    negativePrompt: draft.negativePrompt.trim(),
    seed: trimmedSeed === '' ? null : Number(trimmedSeed),
  };
}

function SceneFields({
  draft,
  onChange,
  idPrefix,
  showInheritHint,
}: {
  draft: SceneDraft;
  onChange: (patch: Partial<SceneDraft>) => void;
  idPrefix: string;
  showInheritHint?: boolean;
}) {
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-[1fr_120px]">
        <div>
          <label htmlFor={`${idPrefix}-title`} className="mb-1 block text-xs font-medium text-muted">
            Título <span className="text-warning">*</span>
          </label>
          <input
            id={`${idPrefix}-title`}
            value={draft.title}
            onChange={(event) => onChange({ title: event.target.value })}
            maxLength={120}
            placeholder="Ex.: Abertura"
            className={INPUT}
          />
        </div>
        <div>
          <label htmlFor={`${idPrefix}-duration`} className="mb-1 block text-xs font-medium text-muted">
            Duração (1–30 s)
          </label>
          <input
            id={`${idPrefix}-duration`}
            type="number"
            min={1}
            max={30}
            value={draft.durationSec}
            onChange={(event) => onChange({ durationSec: Number(event.target.value) })}
            className={cn(INPUT, 'font-mono')}
          />
        </div>
      </div>

      <div>
        <label htmlFor={`${idPrefix}-action`} className="mb-1 block text-xs font-medium text-muted">
          Ação (o que acontece na cena) <span className="text-warning">*</span>
        </label>
        <textarea
          id={`${idPrefix}-action`}
          value={draft.action}
          onChange={(event) => onChange({ action: event.target.value })}
          rows={2}
          maxLength={2000}
          placeholder="Ex.: A xícara fumegante é servida sobre a mesa de madeira enquanto a câmera se aproxima."
          className={TEXTAREA}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={`${idPrefix}-camera`} className="mb-1 block text-xs font-medium text-muted">
            Câmera / enquadramento
          </label>
          <input
            id={`${idPrefix}-camera`}
            value={draft.camera}
            onChange={(event) => onChange({ camera: event.target.value })}
            maxLength={120}
            placeholder="Ex.: plano médio, travelling lento"
            className={INPUT}
          />
        </div>
        <div>
          <label htmlFor={`${idPrefix}-text`} className="mb-1 block text-xs font-medium text-muted">
            Texto na tela <span className="text-faint">(composto em pós)</span>
          </label>
          <input
            id={`${idPrefix}-text`}
            value={draft.onScreenText}
            onChange={(event) => onChange({ onScreenText: event.target.value })}
            maxLength={300}
            placeholder="Ex.: Café Aurora — torra artesanal"
            className={INPUT}
          />
        </div>
      </div>

      <div>
        <label htmlFor={`${idPrefix}-narration`} className="mb-1 block text-xs font-medium text-muted">
          Narração / legenda
        </label>
        <textarea
          id={`${idPrefix}-narration`}
          value={draft.narration}
          onChange={(event) => onChange({ narration: event.target.value })}
          rows={2}
          maxLength={2000}
          placeholder="Texto para locução ou legenda (opcional)."
          className={TEXTAREA}
        />
      </div>

      <div>
        <label htmlFor={`${idPrefix}-prompt`} className="mb-1 block text-xs font-medium text-muted">
          Prompt da cena {showInheritHint ? <span className="text-faint">(se vazio, o sistema compila a partir do contexto + ação)</span> : null}
        </label>
        <textarea
          id={`${idPrefix}-prompt`}
          value={draft.prompt}
          onChange={(event) => onChange({ prompt: event.target.value })}
          rows={2}
          maxLength={2000}
          placeholder="Descrição visual usada no keyframe e no movimento."
          className={TEXTAREA}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-[1fr_160px]">
        <div>
          <label htmlFor={`${idPrefix}-negative`} className="mb-1 block text-xs font-medium text-muted">
            Prompt negativo
          </label>
          <input
            id={`${idPrefix}-negative`}
            value={draft.negativePrompt}
            onChange={(event) => onChange({ negativePrompt: event.target.value })}
            maxLength={2000}
            placeholder="Ex.: borrão, texto, distorções"
            className={INPUT}
          />
        </div>
        <div>
          <label htmlFor={`${idPrefix}-seed`} className="mb-1 block text-xs font-medium text-muted">
            Seed <span className="text-faint">(vazio = aleatória)</span>
          </label>
          <input
            id={`${idPrefix}-seed`}
            value={draft.seed}
            onChange={(event) => onChange({ seed: event.target.value.replace(/[^\d]/g, '') })}
            inputMode="numeric"
            placeholder="Aleatória"
            className={cn(INPUT, 'font-mono')}
          />
        </div>
      </div>
    </div>
  );
}

export function ScenesTab({
  project,
  onRun,
  running,
}: {
  project: ProjectView;
  onRun: () => void;
  running: boolean;
}) {
  const queryClient = useQueryClient();
  const projectId = project.projectId;
  const scenes = scenesSorted(project.scenes);
  const jobActive = Boolean(project.activeJob);

  const [addOpen, setAddOpen] = useState(false);
  const [addDraft, setAddDraft] = useState<SceneDraft>(emptySceneDraft);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<SceneDraft>(emptySceneDraft);
  const [deleteTarget, setDeleteTarget] = useState<SceneDoc | null>(null);
  const [previewScene, setPreviewScene] = useState<SceneDoc | null>(null);

  const applyProject = (updated: ProjectView) => {
    queryClient.setQueryData(['project', projectId], updated);
    void queryClient.invalidateQueries({ queryKey: ['projects'] });
    void queryClient.invalidateQueries({ queryKey: ['project', projectId, 'jobs'] });
  };
  const invalidateJobs = () => {
    void queryClient.invalidateQueries({ queryKey: ['project', projectId, 'jobs'] });
    void queryClient.invalidateQueries({ queryKey: ['jobs'] });
  };

  const addMutation = useMutation({
    mutationFn: () => projectApi.addScene(projectId, draftToPayload(addDraft)),
    onSuccess: (updated) => {
      applyProject(updated);
      setAddOpen(false);
      setAddDraft(emptySceneDraft());
      toast.success('Cena adicionada. Aprovações anteriores foram invalidadas se o roteiro já tinha sido aprovado.');
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  const updateMutation = useMutation({
    mutationFn: (sceneId: string) => projectApi.updateScene(projectId, sceneId, draftToPayload(editDraft)),
    onSuccess: (updated) => {
      applyProject(updated);
      setEditingId(null);
      toast.success('Cena atualizada.');
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  const deleteMutation = useMutation({
    mutationFn: (sceneId: string) => projectApi.deleteScene(projectId, sceneId),
    onSuccess: (updated) => {
      applyProject(updated);
      setDeleteTarget(null);
      toast.success('Cena excluída.');
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  const reorderMutation = useMutation({
    mutationFn: (sceneIds: string[]) => projectApi.reorderScenes(projectId, sceneIds),
    onSuccess: (updated) => {
      applyProject(updated);
      toast.message('Ordem atualizada — aprovações do roteiro precisam ser refeitas.');
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  const rerunMutation = useMutation({
    mutationFn: (args: { sceneId: string; stage: 'keyframe' | 'render' }) => projectApi.rerunScene(projectId, args.sceneId, args.stage),
    onSuccess: (result, args) => {
      applyProject(result.project);
      invalidateJobs();
      toast.success(
        args.stage === 'keyframe'
          ? 'Keyframe enfileirada — acompanhe na aba Jobs.'
          : 'Cena enfileirada para render — acompanhe na aba Jobs.',
      );
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  const openEdit = (scene: SceneDoc) => {
    setEditingId(scene.sceneId);
    setEditDraft(sceneToDraft(scene));
  };

  const moveScene = (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= scenes.length) return;
    const ids = scenes.map((scene) => scene.sceneId);
    const tmp = ids[index] as string;
    ids[index] = ids[targetIndex] as string;
    ids[targetIndex] = tmp;
    reorderMutation.mutate(ids);
  };

  const previewAsset = previewScene?.clipAssetId
    ? project.assets[previewScene.clipAssetId]
    : previewScene?.keyframeAssetId
      ? project.assets[previewScene.keyframeAssetId]
      : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted">
          {scenes.length === 0
            ? 'Nenhuma cena ainda. Adicione manualmente ou deixe a IA gerar o roteiro a partir do Cofre de Contexto.'
            : `${scenes.length} cena${scenes.length === 1 ? '' : 's'} · ${project.stats.durationSec}s no total · ${project.stats.keyframesReady} keyframe(s) · ${project.stats.clipsReady} clipe(s)`}
        </p>
        <div className="flex flex-wrap gap-2">
          {scenes.length === 0 ? (
            <Button onClick={onRun} loading={running} disabled={jobActive}>
              <Sparkles className="size-4" aria-hidden="true" /> Gerar roteiro com IA
            </Button>
          ) : null}
          <Button variant="secondary" onClick={() => { setAddDraft(emptySceneDraft()); setAddOpen(true); }} disabled={jobActive}>
            <Plus className="size-4" aria-hidden="true" /> Adicionar cena
          </Button>
        </div>
      </div>

      {scenes.length === 0 ? (
        <EmptyState
          icon={Clapperboard}
          title="Roteiro vazio"
          description="O botão “Gerar roteiro com IA” cria cenas automáticas (mock determinístico) a partir do briefing; você também pode adicionar cenas manualmente."
          className="bg-surface/40 py-10"
        />
      ) : (
        <div className="space-y-3">
          {scenes.map((scene, index) => {
            const status = SCENE_STATUS_LABEL[scene.status];
            const keyframe = scene.keyframeAssetId ? project.assets[scene.keyframeAssetId] : null;
            const clip = scene.clipAssetId ? project.assets[scene.clipAssetId] : null;
            const editing = editingId === scene.sceneId;
            const rerunStage = rerunMutation.isPending ? rerunMutation.variables?.stage : undefined;
            const rerunHere = rerunMutation.isPending && rerunMutation.variables?.sceneId === scene.sceneId;
            const keyframeBlocked = !project.gateValidity.storyboard;
            const renderBlocked = !project.gateValidity.keyframes;

            return (
              <article key={scene.sceneId} className="rounded-2xl border border-line bg-surface p-4 shadow-card">
                <div className="flex flex-col gap-4 sm:flex-row">
                  {/* Miniatura */}
                  <div className="shrink-0">
                    <button
                      type="button"
                      onClick={() => setPreviewScene(scene)}
                      disabled={!keyframe && !clip}
                      className={cn(
                        'relative flex h-24 w-40 items-center justify-center overflow-hidden rounded-xl border border-line bg-black',
                        (keyframe || clip) ? 'hover:border-primary' : 'cursor-default',
                      )}
                      aria-label={keyframe || clip ? `Ver preview da cena ${scene.order + 1}` : 'Sem preview'}
                    >
                      {keyframe ? (
                        <img src={keyframe.url} alt={`Keyframe da cena ${scene.order + 1}`} className="h-full w-full object-cover" />
                      ) : (
                        <span className="flex flex-col items-center gap-1 text-[11px] text-faint">
                          <ImageIcon className="size-4" aria-hidden="true" /> Sem keyframe
                        </span>
                      )}
                      {clip ? (
                        <span className="absolute bottom-1 right-1 rounded bg-black/70 p-1 text-accent" title="Clipe pronto">
                          <Video className="size-3.5" aria-hidden="true" />
                        </span>
                      ) : null}
                      {keyframe || clip ? (
                        <span className="absolute right-1 top-1 rounded bg-black/70 p-1 text-white" aria-hidden="true">
                          <Eye className="size-3.5" />
                        </span>
                      ) : null}
                    </button>
                    <div className="mt-1.5 flex justify-center gap-1">
                      <button
                        type="button"
                        onClick={() => moveScene(index, -1)}
                        disabled={index === 0 || jobActive || reorderMutation.isPending}
                        aria-label="Mover cena para cima"
                        className="rounded-md border border-line bg-surface-2 p-1 text-muted hover:text-ink disabled:opacity-30"
                      >
                        <ArrowUp className="size-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveScene(index, 1)}
                        disabled={index === scenes.length - 1 || jobActive || reorderMutation.isPending}
                        aria-label="Mover cena para baixo"
                        className="rounded-md border border-line bg-surface-2 p-1 text-muted hover:text-ink disabled:opacity-30"
                      >
                        <ArrowDown className="size-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {/* Conteúdo */}
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs text-faint">{String(scene.order + 1).padStart(2, '0')}</span>
                          <h3 className="text-sm font-semibold text-ink">{scene.title}</h3>
                          <Badge tone="neutral" className="font-mono">
                            {scene.durationSec}s
                          </Badge>
                        </div>
                        {scene.camera ? <p className="mt-0.5 text-[11px] text-faint">Câmera: {scene.camera}</p> : null}
                      </div>
                      <Badge tone={status.tone} dot pulse={scene.status === 'failed' || scene.status === 'qa_failed'}>
                        {status.label}
                      </Badge>
                    </div>

                    <p className="text-xs leading-relaxed text-muted">{scene.action || <span className="italic text-faint">Sem ação descrita — edite a cena para preencher.</span>}</p>

                    {scene.prompt ? (
                      <p className="line-clamp-2 text-[11px] text-faint" title={scene.prompt}>
                        <span className="font-medium text-muted">Prompt: </span>
                        {scene.prompt}
                      </p>
                    ) : null}

                    {scene.onScreenText ? (
                      <div className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface-2 px-2 py-1 text-[11px] text-muted">
                        <span className="text-faint">Texto na tela (pós):</span> {scene.onScreenText}
                      </div>
                    ) : null}

                    {scene.error ? (
                      <div className="rounded-lg border border-danger/30 bg-danger-soft px-2.5 py-2 text-[11px] text-danger">
                        <span className="font-mono">{scene.error.code}</span> — {scene.error.message}
                      </div>
                    ) : null}

                    {scene.qa.status === 'failed' ? (
                      <div className="rounded-lg border border-danger/30 bg-danger-soft px-2.5 py-2 text-[11px] text-danger">
                        <div className="font-semibold">QA reprovada (score {scene.qa.score ?? '—'})</div>
                        <ul className="mt-1 space-y-0.5">
                          {scene.qa.checks
                            .filter((check) => !check.ok)
                            .map((check) => (
                              <li key={check.name}>
                                ✗ {check.name}: {check.note}
                              </li>
                            ))}
                        </ul>
                      </div>
                    ) : null}

                    {scene.qa.status === 'passed' ? (
                      <div className="text-[11px] text-success">✓ QA aprovada (score {scene.qa.score ?? '—'})</div>
                    ) : null}

                    {clip ? (
                      <video controls preload="metadata" playsInline src={clip.url} className="max-h-44 w-full max-w-md rounded-xl border border-line bg-black" />
                    ) : null}

                    {/* Ações */}
                    <div className="flex flex-wrap items-center gap-1.5 border-t border-line pt-2.5">
                      <Button size="sm" variant="ghost" onClick={() => (editing ? setEditingId(null) : openEdit(scene))} disabled={jobActive && !editing}>
                        <Pencil className="size-3.5" aria-hidden="true" /> {editing ? 'Fechar edição' : 'Editar'}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => rerunMutation.mutate({ sceneId: scene.sceneId, stage: 'keyframe' })}
                        loading={rerunHere && rerunStage === 'keyframe'}
                        disabled={jobActive || keyframeBlocked}
                        title={keyframeBlocked ? 'Aprove o roteiro para liberar “Regenerar keyframe”.' : 'Gerar um novo keyframe para esta cena'}
                      >
                        <RefreshCw className="size-3.5" aria-hidden="true" /> Regenerar keyframe
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => rerunMutation.mutate({ sceneId: scene.sceneId, stage: 'render' })}
                        loading={rerunHere && rerunStage === 'render'}
                        disabled={jobActive || renderBlocked}
                        title={renderBlocked ? 'Aprove os keyframes para liberar “Renderizar cena”.' : 'Gerar movimento, QA e clipe desta cena'}
                      >
                        <Video className="size-3.5" aria-hidden="true" /> Renderizar cena
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="ml-auto text-danger hover:bg-danger/10 hover:text-danger"
                        onClick={() => setDeleteTarget(scene)}
                        disabled={jobActive}
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" /> Excluir
                      </Button>
                    </div>

                    {editing ? (
                      <div className="mt-2 space-y-3 rounded-xl border border-line bg-surface-2/40 p-3">
                        <p className="rounded-lg border border-warning/25 bg-warning-soft px-2.5 py-1.5 text-[11px] text-warning">
                          Alterar título, ação, duração, câmera, prompt, seed ou referências limpa o keyframe e os clipes desta cena. Aprovações a jusante são
                          invalidadas.
                        </p>
                        <SceneFields draft={editDraft} onChange={(patch) => setEditDraft((current) => ({ ...current, ...patch }))} idPrefix={`edit-${scene.sceneId}`} />
                        <div className="flex justify-end gap-2">
                          <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>
                            <X className="size-3.5" aria-hidden="true" /> Cancelar
                          </Button>
                          <Button
                            size="sm"
                            onClick={() => updateMutation.mutate(scene.sceneId)}
                            loading={updateMutation.isPending}
                            disabled={editDraft.title.trim() === '' || editDraft.action.trim() === ''}
                          >
                            Salvar cena
                          </Button>
                        </div>
                      </div>
                    ) : null}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Adicionar cena */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Adicionar cena"
        description="Cenas entram no roteiro e são aprovadas na aba Aprovações."
        size="lg"
        footer={
          <>
            <Button variant="ghost" onClick={() => setAddOpen(false)}>
              Cancelar
            </Button>
            <Button
              onClick={() => addMutation.mutate()}
              loading={addMutation.isPending}
              disabled={addDraft.title.trim() === '' || addDraft.action.trim() === ''}
            >
              Adicionar cena
            </Button>
          </>
        }
      >
        <SceneFields draft={addDraft} onChange={(patch) => setAddDraft((current) => ({ ...current, ...patch }))} idPrefix="add-scene" showInheritHint />
      </Modal>

      {/* Confirmar exclusão */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Excluir cena?"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleteTarget(null)}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              loading={deleteMutation.isPending}
              onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget.sceneId)}
            >
              Excluir cena
            </Button>
          </>
        }
      >
        <p className="text-sm text-muted">
          A cena <strong className="text-ink">{deleteTarget?.title}</strong> será removida do roteiro. Se o roteiro estava aprovado, a aprovação de keyframes,
          corte final e a montagem atual são invalidadas.
        </p>
      </Modal>

      {/* Preview */}
      <Modal
        open={Boolean(previewScene)}
        onClose={() => setPreviewScene(null)}
        title={previewScene ? `Cena ${previewScene.order + 1} · ${previewScene.title}` : 'Preview'}
        size="lg"
      >
        {previewScene && previewAsset ? (
          <div className="space-y-2">
            {previewAsset.mediaKind === 'video' ? (
              <video controls autoPlay loop playsInline src={previewAsset.url} className="max-h-[60vh] w-full rounded-xl bg-black" />
            ) : (
              <img src={previewAsset.url} alt={`Preview da cena ${previewScene.order + 1}`} className="max-h-[60vh] w-full rounded-xl object-contain" />
            )}
            {previewScene.qa.checks.length > 0 ? (
              <ul className="space-y-1 text-xs text-muted">
                {previewScene.qa.checks.map((check) => (
                  <li key={check.name}>
                    <span className={check.ok ? 'text-success' : 'text-danger'}>{check.ok ? '✓' : '✗'}</span> {check.name}: {check.note}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : (
          <p className="py-6 text-center text-sm text-muted">Sem asset para mostrar.</p>
        )}
      </Modal>
    </div>
  );
}

export default ScenesTab;
