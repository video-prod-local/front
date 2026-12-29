import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Check, CheckCircle2, Clapperboard, Copy, FileText, Image as ImageIcon, Lock, ThumbsDown, X } from 'lucide-react';
import type { GateKey, ProjectView } from '../../../types/project.ts';
import { projectApi } from '../../../services/projectApi.ts';
import { toApiError } from '../../../services/apiClient.ts';
import { GATE_LABELS, gateDisplay, scenesSorted } from '../../../utils/project.ts';
import { Badge } from '../../../components/ui/Badge.tsx';
import { Button } from '../../../components/ui/Button.tsx';
import { Card } from '../../../components/ui/Card.tsx';
import { Modal } from '../../../components/ui/Modal.tsx';
import { truncate } from '../../../utils/format.ts';
import { cn } from '../../../utils/cn.ts';

const GATE_ICONS: Record<GateKey, typeof FileText> = {
  storyboard: FileText,
  keyframes: ImageIcon,
  final: Clapperboard,
};

const GATE_ORDER: GateKey[] = ['storyboard', 'keyframes', 'final'];

export function ApprovalsTab({ project }: { project: ProjectView }) {
  const queryClient = useQueryClient();
  const projectId = project.projectId;
  const [rejectTarget, setRejectTarget] = useState<GateKey | null>(null);
  const [rejectNote, setRejectNote] = useState('');
  const scenes = scenesSorted(project.scenes);
  const jobBusy = Boolean(project.activeJob);

  const applyProject = (updated: ProjectView) => {
    queryClient.setQueryData(['project', projectId], updated);
    void queryClient.invalidateQueries({ queryKey: ['projects'] });
    void queryClient.invalidateQueries({ queryKey: ['project', projectId, 'jobs'] });
  };

  const approveMutation = useMutation({
    mutationFn: (gate: GateKey) => projectApi.approveGate(projectId, gate),
    onSuccess: (updated, gate) => {
      applyProject(updated);
      toast.success(`${GATE_LABELS[gate]} aprovado${gate === 'final' ? ' — projeto concluído!' : '.'}`);
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  const rejectMutation = useMutation({
    mutationFn: (vars: { gate: GateKey; note: string }) => projectApi.rejectGate(projectId, vars.gate, vars.note),
    onSuccess: (updated, vars) => {
      applyProject(updated);
      setRejectTarget(null);
      setRejectNote('');
      toast.message(`${GATE_LABELS[vars.gate]} rejeitado — edite o conteúdo e aprove de novo.`);
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  const copyHash = async (hash: string) => {
    try {
      await navigator.clipboard.writeText(hash);
      toast.success('Hash copiado.');
    } catch {
      toast.error('Não foi possível copiar o hash.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface px-4 py-3 sm:flex-row sm:items-center">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          {GATE_ORDER.map((key, index) => {
            const display = gateDisplay(project, key);
            return (
              <div key={key} className="flex items-center gap-2">
                <div className="flex items-center gap-1.5">
                  <span
                    className={cn(
                      'flex size-5 items-center justify-center rounded-full text-[10px] font-bold',
                      display.status === 'approved'
                        ? 'bg-success/20 text-success'
                        : display.status === 'pending' || display.status === 'invalidated'
                          ? 'bg-warning/20 text-warning'
                          : display.status === 'rejected'
                            ? 'bg-danger/20 text-danger'
                            : 'bg-surface-3 text-faint',
                    )}
                  >
                    {display.status === 'approved' ? <Check className="size-3" aria-hidden="true" /> : index + 1}
                  </span>
                  <span className={cn('text-xs font-medium', display.status === 'approved' ? 'text-ink' : 'text-muted')}>{GATE_LABELS[key]}</span>
                </div>
                {index < GATE_ORDER.length - 1 ? <span className="mx-1 h-px w-5 bg-line-strong" aria-hidden="true" /> : null}
              </div>
            );
          })}
        </div>
        <p className="text-[11px] text-faint">
          Você está aprovando exatamente o snapshot atual. Qualquer alteração depois disso invalida esta aprovação.
        </p>
      </div>

      {jobBusy ? (
        <div className="rounded-xl border border-accent/25 bg-accent-soft px-3.5 py-2.5 text-xs text-accent">
          Fluxo em execução ({project.activeJob?.progress ?? 0}%) — aguarde terminar para aprovar ou rejeitar.
        </div>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-3">
        {GATE_ORDER.map((key) => {
          const gate = project.gates[key];
          const display = gateDisplay(project, key);
          const Icon = GATE_ICONS[key];
          const shownHash = gate.status === 'approved' && gate.hash ? gate.hash : project.hashes[key];
          const hashLabel = gate.status === 'approved' && gate.hash ? 'hash aprovado' : 'hash atual';
          const approving = approveMutation.isPending && approveMutation.variables === key;
          const finalAsset = project.finalAssetId ? project.assets[project.finalAssetId] : null;

          return (
            <Card key={key} className={cn('flex flex-col p-4', display.status === 'approved' && 'border-success/30')} aria-label={`Gate ${GATE_LABELS[key]}`}>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div
                    className={cn(
                      'flex size-8 items-center justify-center rounded-lg',
                      display.status === 'approved'
                        ? 'bg-success/15 text-success'
                        : display.status === 'pending' || display.status === 'invalidated'
                          ? 'bg-warning/15 text-warning'
                          : display.status === 'rejected'
                            ? 'bg-danger/15 text-danger'
                            : 'bg-surface-2 text-muted',
                    )}
                  >
                    <Icon className="size-4" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-ink">{GATE_LABELS[key]}</h3>
                    <p className="text-[11px] text-faint">
                      {key === 'storyboard' ? 'Roteiro e cenas' : key === 'keyframes' ? 'Imagens aprovadas por cena' : 'Vídeo final montado'}
                    </p>
                  </div>
                </div>
                <Badge tone={display.tone} dot pulse={display.status === 'pending' && !jobBusy}>
                  {display.label}
                </Badge>
              </div>

              {/* Corpo */}
              <div className="mt-3 flex-1 space-y-2">
                {key === 'storyboard' ? (
                  scenes.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-line px-3 py-4 text-center text-xs text-muted">Nenhuma cena no roteiro ainda.</p>
                  ) : (
                    <ol className="space-y-1.5">
                      {scenes.map((scene) => (
                        <li key={scene.sceneId} className="flex items-start gap-2 rounded-lg bg-surface-2/60 px-2.5 py-2 text-xs">
                          <span className="font-mono text-[11px] text-faint">{String(scene.order + 1).padStart(2, '0')}</span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate font-medium text-ink">{scene.title || '(sem título)'}</span>
                              <span className="shrink-0 font-mono text-[11px] text-faint">{scene.durationSec}s</span>
                            </div>
                            <p className="line-clamp-2 text-[11px] text-muted">{truncate(scene.action || '(sem ação)', 110)}</p>
                          </div>
                        </li>
                      ))}
                      <li className="pt-0.5 text-[11px] text-faint">
                        Total: {project.stats.durationSec}s (alvo {project.format.targetDurationSec}s · {project.format.aspectRatio})
                      </li>
                    </ol>
                  )
                ) : null}

                {key === 'keyframes' ? (
                  scenes.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-line px-3 py-4 text-center text-xs text-muted">Sem cenas.</p>
                  ) : (
                    <div className={cn('grid gap-2', scenes.length > 1 ? 'grid-cols-2' : 'grid-cols-1')}>
                      {scenes.map((scene) => {
                        const asset = scene.keyframeAssetId ? project.assets[scene.keyframeAssetId] : null;
                        return (
                          <div key={scene.sceneId} className="overflow-hidden rounded-lg border border-line bg-black">
                            {asset ? (
                              <img src={asset.url} alt={`Keyframe ${scene.order + 1}: ${scene.title}`} className="aspect-video w-full object-cover" />
                            ) : (
                              <div className="flex aspect-video items-center justify-center text-[11px] text-faint">Sem keyframe</div>
                            )}
                            <div className="flex items-center justify-between gap-1 bg-surface-2 px-2 py-1 text-[10px] text-muted">
                              <span className="truncate">
                                {scene.order + 1}. {scene.title}
                              </span>
                              {asset?.meta.mock ? <span className="text-warning">simulado</span> : null}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )
                ) : null}

                {key === 'final' ? (
                  <>
                    {finalAsset ? (
                      <video controls preload="metadata" playsInline src={finalAsset.url} className="w-full rounded-xl border border-line bg-black" />
                    ) : (
                      <p className="rounded-lg border border-dashed border-line px-3 py-4 text-center text-xs text-muted">
                        O vídeo final ainda não foi montado — execute o fluxo até a etapa de montagem.
                      </p>
                    )}
                    {scenes.length > 0 ? (
                      <ul className="space-y-1 text-[11px]">
                        {scenes.map((scene) => {
                          const qaTone =
                            scene.qa.status === 'passed'
                              ? 'text-success'
                              : scene.qa.status === 'failed'
                                ? 'text-danger'
                                : 'text-faint';
                          return (
                            <li key={scene.sceneId} className="flex items-center justify-between gap-2 rounded bg-surface-2/60 px-2 py-1">
                              <span className="truncate text-muted">
                                {scene.order + 1}. {scene.title}
                              </span>
                              <span className={cn('shrink-0 font-medium', qaTone)}>
                                {scene.qa.status === 'passed'
                                  ? `✓ QA ${scene.qa.score ?? ''}`
                                  : scene.qa.status === 'failed'
                                    ? '✗ QA reprovada'
                                    : 'QA pendente'}
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    ) : null}
                  </>
                ) : null}
              </div>

              {/* Hash */}
              <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-line bg-surface-2 px-2.5 py-1.5">
                <div className="min-w-0">
                  <div className="text-[10px] uppercase tracking-wide text-faint">{hashLabel}</div>
                  <div className="truncate font-mono text-[11px] text-accent" title={shownHash}>
                    {shownHash.slice(0, 16)}…
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void copyHash(shownHash)}
                  className="shrink-0 rounded-md p-1.5 text-muted hover:bg-surface-3 hover:text-ink"
                  aria-label={`Copiar ${hashLabel}`}
                  title="Copiar hash completo"
                >
                  <Copy className="size-3.5" aria-hidden="true" />
                </button>
              </div>

              {/* Motivo / estado */}
              {display.reason ? (
                <p
                  className={cn(
                    'mt-2 rounded-lg px-2.5 py-2 text-[11px]',
                    display.status === 'blocked'
                      ? 'border border-dashed border-line text-faint'
                      : display.status === 'rejected'
                        ? 'border border-danger/25 bg-danger-soft text-danger'
                        : 'border border-warning/25 bg-warning-soft text-warning',
                  )}
                >
                  {display.status === 'blocked' ? <Lock className="mr-1 inline size-3" aria-hidden="true" /> : null}
                  {display.reason}
                </p>
              ) : null}

              {gate.status === 'approved' && gate.approvedAt ? (
                <p className="mt-2 text-[11px] text-success">
                  <CheckCircle2 className="mr-1 inline size-3" aria-hidden="true" />
                  Aprovado em {new Date(gate.approvedAt).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                  {gate.note ? ` · “${gate.note}”` : ''}
                </p>
              ) : null}

              {/* Ações */}
              <div className="mt-3 flex flex-wrap gap-2 border-t border-line pt-3">
                <Button
                  variant="success"
                  size="sm"
                  className="flex-1"
                  onClick={() => approveMutation.mutate(key)}
                  loading={approving}
                  disabled={!display.canApprove || jobBusy || (display.status !== 'pending' && display.status !== 'rejected' && display.status !== 'invalidated')}
                  title={display.status === 'approved' ? 'Este snapshot já está aprovado.' : (display.reason ?? undefined)}
                >
                  <Check className="size-3.5" aria-hidden="true" /> Aprovar {GATE_LABELS[key].toLowerCase()}
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => {
                    setRejectTarget(key);
                    setRejectNote('');
                  }}
                  disabled={!display.canReject || jobBusy}
                  title={display.canReject ? 'Rejeitar com motivo' : 'Só é possível rejeitar um gate aguardando aprovação.'}
                >
                  <ThumbsDown className="size-3.5" aria-hidden="true" /> Rejeitar
                </Button>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Rejeitar */}
      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title={rejectTarget ? `Rejeitar ${GATE_LABELS[rejectTarget]}` : 'Rejeitar'}
        description="Explique o que precisa mudar. O conteúdo é mantido e o projeto volta para edição."
        size="md"
        footer={
          <>
            <Button variant="ghost" onClick={() => setRejectTarget(null)}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              loading={rejectMutation.isPending}
              disabled={rejectNote.trim() === ''}
              onClick={() => rejectTarget && rejectMutation.mutate({ gate: rejectTarget, note: rejectNote.trim() })}
            >
              <X className="size-4" aria-hidden="true" /> Rejeitar
            </Button>
          </>
        }
      >
        <label htmlFor="reject-note" className="mb-1.5 block text-xs font-medium text-muted">
          Motivo da rejeição <span className="text-warning">*</span>
        </label>
        <textarea
          id="reject-note"
          value={rejectNote}
          onChange={(event) => setRejectNote(event.target.value)}
          rows={4}
          maxLength={500}
          placeholder="Ex.: A cena 2 precisa mostrar o produto com o rótulo virado para a câmera."
          className="w-full resize-y rounded-xl border border-line-strong bg-surface-2 px-3 py-2.5 text-sm text-ink placeholder:text-faint focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
        />
        <div className="mt-1 text-right font-mono text-[11px] text-faint">{rejectNote.length}/500</div>
      </Modal>
    </div>
  );
}

export default ApprovalsTab;
