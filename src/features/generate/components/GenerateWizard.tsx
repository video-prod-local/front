import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AudioLines, Clapperboard, Image as ImageIcon } from 'lucide-react';
import { toast } from 'sonner';
import type { CatalogModel, GenerationKind } from '../../../types/catalog.ts';
import type { AssetView } from '../../../types/asset.ts';
import type { GenerationCreatePayload } from '../../../types/generation.ts';
import { catalogApi } from '../../../services/catalogApi.ts';
import { llmApi } from '../../../services/llmApi.ts';
import { toApiError } from '../../../services/apiClient.ts';
import { useEngineStatus } from '../../../hooks/useEngineStatus.ts';
import { useGenerationDraft } from '../../../stores/generationDraftStore.ts';
import type { DraftFormat } from '../../../stores/generationDraftStore.ts';
import { allowedRoles, pickMode } from '../../../utils/mode.ts';
import { audioOptionLabel, audioParamSpecs, buildAudioParams } from '../../../utils/audio.ts';
import { cn } from '../../../utils/cn.ts';
import { Card } from '../../../components/ui/Card.tsx';
import { Badge } from '../../../components/ui/Badge.tsx';
import { Modal } from '../../../components/ui/Modal.tsx';
import { FormatStep } from './FormatStep.tsx';
import { ModelStep } from './ModelStep.tsx';
import { ReferenceStep } from './ReferenceStep.tsx';
import { PromptStep } from './PromptStep.tsx';
import { GenerateSummary } from './GenerateSummary.tsx';
import { RecipeBar } from './RecipeBar.tsx';

const LICENSE_LABELS: Record<CatalogModel['licenseTier'], string> = {
  open_permissive: 'Aberta (uso comercial)',
  open_restricted: 'Restrita (verificar termos)',
  non_commercial: 'Não comercial',
};

const KIND_LABELS: Record<GenerationKind, { label: string; tone: 'info' | 'primary' | 'accent' }> = {
  video: { label: 'Vídeo', tone: 'info' },
  image: { label: 'Imagem', tone: 'primary' },
  audio: { label: 'Áudio', tone: 'accent' },
};

function StepSection({
  step,
  title,
  hint,
  children,
}: {
  step: number;
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <section className="border-b border-line px-5 py-4" aria-label={`Passo ${step}: ${title}`}>
      <div className="mb-3 flex items-start gap-2.5">
        <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-primary-soft font-mono text-[11px] font-bold text-primary">
          {step}
        </span>
        <div>
          <h2 className="text-sm font-semibold text-ink">{title}</h2>
          {hint ? <p className="mt-0.5 text-xs text-muted">{hint}</p> : null}
        </div>
      </div>
      {children}
    </section>
  );
}

function TypeCards({ kind, onChange }: { kind: GenerationKind; onChange: (kind: GenerationKind) => void }) {
  const options: Array<{ value: GenerationKind; title: string; description: string; icon: typeof Clapperboard }> = [
    { value: 'video', title: 'Vídeo', description: 'Um clipe curto a partir de texto e/ou imagens.', icon: Clapperboard },
    { value: 'image', title: 'Imagem', description: 'Uma imagem a partir de texto e/ou referências.', icon: ImageIcon },
    {
      value: 'audio',
      title: 'Áudio (narração)',
      description: 'Narração em português a partir de texto, com voz e emoção.',
      icon: AudioLines,
    },
  ];
  return (
    <div role="radiogroup" aria-label="Tipo de geração" className="grid gap-2.5 sm:grid-cols-3">
      {options.map((option) => {
        const selected = option.value === kind;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(option.value)}
            className={cn(
              'flex items-start gap-3 rounded-xl border p-3.5 text-left transition-colors',
              selected
                ? 'border-primary bg-primary-soft text-ink'
                : 'border-line bg-surface-2/60 text-muted hover:border-line-strong hover:text-ink',
            )}
          >
            <span
              className={cn(
                'flex size-9 shrink-0 items-center justify-center rounded-lg',
                selected ? 'bg-primary/20 text-primary' : 'bg-surface-3 text-muted',
              )}
            >
              <option.icon className="size-[18px]" aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold">{option.title}</span>
              <span className="mt-0.5 block text-xs leading-snug text-muted">{option.description}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

function ModelDetailsModal({ model, onClose }: { model: CatalogModel | null; onClose: () => void }) {
  const kindInfo = model ? KIND_LABELS[model.kind] : null;
  return (
    <Modal open={Boolean(model)} onClose={onClose} title={model ? model.name : 'Modelo'} description={model?.description} size="md">
      {model && kindInfo ? (
        <div className="space-y-4 text-sm">
          <div className="flex flex-wrap gap-1.5">
            <Badge tone={kindInfo.tone}>{kindInfo.label}</Badge>
            {model.isMock ? <Badge tone="warning">Simulado</Badge> : null}
            {model.recommended ? <Badge tone="primary">Recomendado</Badge> : null}
            {model.unfiltered ? <Badge tone="warning">Sem filtro · 18+</Badge> : null}
            {model.speed ? (
              <Badge tone="neutral">{model.speed === 'fast' ? 'Rápido' : model.speed === 'slow' ? 'Lento' : 'Médio'}</Badge>
            ) : null}
            <Badge tone="neutral">{LICENSE_LABELS[model.licenseTier]}</Badge>
            <Badge tone="neutral">{model.minVramGb > 0 ? `VRAM mín. ${model.minVramGb} GB` : 'Não precisa de GPU'}</Badge>
          </div>

          {model.specialties && model.specialties.length > 0 ? (
            <div>
              <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-faint">Especialidades</h3>
              <div className="flex flex-wrap gap-1.5">
                {model.specialties.map((item) => (
                  <span key={item} className="rounded-md bg-surface-2 px-2 py-0.5 text-[11px] text-muted">
                    {item}
                  </span>
                ))}
              </div>
            </div>
          ) : null}

          {model.recommendation ? (
            <div className="rounded-lg border border-primary/25 bg-primary-soft px-3 py-2 text-xs text-ink">{model.recommendation}</div>
          ) : null}

          <div>
            <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-faint">Modos</h3>
            <ul className="space-y-1 text-xs text-muted">
              {model.modes.map((mode) => (
                <li key={mode.id}>
                  <span className="font-mono text-ink">{mode.id}</span> — {mode.label}
                  {mode.media.length > 0 ? ` (${mode.media.map((slot) => `${slot.label}${slot.required ? '*' : ''}`).join(', ')})` : ' (só texto)'}
                </li>
              ))}
            </ul>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-lg bg-surface-2 px-3 py-2">
              <div className="text-faint">{model.kind === 'audio' ? 'Texto' : 'Prompt'}</div>
              <div className="mt-0.5 text-ink">até {model.prompt.maxChars} caracteres</div>
            </div>
            <div className="rounded-lg bg-surface-2 px-3 py-2">
              <div className="text-faint">{model.kind === 'audio' ? 'Prompt negativo' : 'Prompt negativo'}</div>
              <div className="mt-0.5 text-ink">{model.prompt.supportsNegative ? 'Suportado' : 'Não suportado'}</div>
            </div>
            <div className="rounded-lg bg-surface-2 px-3 py-2">
              <div className="text-faint">Tempo estimado</div>
              <div className="mt-0.5 text-ink">{model.etaHint !== null ? `~${model.etaHint} s por take` : '—'}</div>
            </div>
            <div className="rounded-lg bg-surface-2 px-3 py-2">
              <div className="text-faint">Disponibilidade</div>
              <div className={cn('mt-0.5', model.available ? 'text-success' : 'text-danger')}>
                {model.available ? 'Disponível neste motor' : (model.unavailableMessage ?? model.unavailableReason ?? 'Indisponível')}
              </div>
            </div>
          </div>

          {model.params.length > 0 ? (
            <div>
              <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-faint">Parâmetros</h3>
              <ul className="space-y-1 text-xs text-muted">
                {model.params.map((param) => (
                  <li key={param.name}>
                    <span className="text-ink">{param.label}</span>{' '}
                    <span className="font-mono text-faint">({param.name})</span> · {param.group === 'advanced' ? 'avançado' : 'básico'}
                    {param.options ? ` · opções: ${param.options.join(', ')}` : ''}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <p className="text-[11px] text-faint">
            O modelo é descrito por dados em <code className="font-mono">catalog/models/{model.id}.yaml</code> — adicionar um modelo novo não muda o código do app.
          </p>
        </div>
      ) : null}
    </Modal>
  );
}

export function GenerateWizard({
  onSubmit,
  submitting,
}: {
  onSubmit: (payload: GenerationCreatePayload) => void;
  submitting: boolean;
}) {
  const draft = useGenerationDraft();
  const kind = draft.kind;
  const isAudio = kind === 'audio';
  const format = draft.formatByKind[kind];
  const [notice, setNotice] = useState<string | null>(null);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [detailModel, setDetailModel] = useState<CatalogModel | null>(null);
  const [enhancing, setEnhancing] = useState(false);

  const modelsQuery = useQuery({
    queryKey: ['catalog', 'models', kind],
    queryFn: () => catalogApi.listModels(kind),
    staleTime: 10_000,
  });
  const engineQuery = useEngineStatus();
  const maxMb = engineQuery.data?.limits.uploadMaxImageMb ?? 10;
  const models = modelsQuery.data ?? [];

  const selectedModel = useMemo(() => {
    if (models.length === 0) return null;
    const storedId = draft.modelIdByKind[kind];
    const stored = models.find((model) => model.id === storedId);
    if (stored && stored.available) return stored;
    return models.find((model) => model.available) ?? stored ?? models[0] ?? null;
  }, [models, draft.modelIdByKind, kind]);

  const setModelId = draft.setModelId;
  useEffect(() => {
    if (selectedModel && draft.modelIdByKind[kind] !== selectedModel.id) {
      setModelId(kind, selectedModel.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedModel?.id, kind]);

  const modelRoles = useMemo(() => (selectedModel ? allowedRoles(selectedModel) : new Set<string>()), [selectedModel]);
  const providedRoles = useMemo(
    () =>
      Object.entries(draft.media)
        .filter(([role, assetId]) => Boolean(assetId) && modelRoles.has(role))
        .map(([role]) => role),
    [draft.media, modelRoles],
  );
  const localModeInfo = useMemo(() => (selectedModel ? pickMode(selectedModel, providedRoles) : null), [selectedModel, providedRoles]);
  const mode = localModeInfo?.mode ?? null;
  const slots = useMemo(() => (isAudio ? [] : (mode?.media ?? [])), [isAudio, mode]);
  const missingMedia = isAudio ? [] : (localModeInfo?.missingMedia ?? []);
  const effectiveRoles = useMemo(
    () => (isAudio ? [] : providedRoles.filter((role) => slots.some((slot) => slot.role === role))),
    [isAudio, providedRoles, slots],
  );

  const optionalSlot = useMemo(() => {
    if (isAudio || !selectedModel || !mode || mode.media.length > 0) return null;
    const single = selectedModel.modes.find((candidate) => candidate.media.length === 1);
    if (single?.media[0]) return single.media[0];
    const any = selectedModel.modes.find((candidate) => candidate.media.length > 0);
    return any?.media[0] ?? null;
  }, [isAudio, selectedModel, mode]);

  const paramSpecs = useMemo(
    () => new Map((selectedModel?.params ?? []).map((param) => [param.name, param] as const)),
    [selectedModel],
  );
  const audioSpecs = useMemo(() => (isAudio ? audioParamSpecs(selectedModel) : []), [isAudio, selectedModel]);

  const planParams = useMemo(() => {
    if (isAudio) {
      return buildAudioParams(audioSpecs, draft.audioParams);
    }
    const params: Record<string, unknown> = { aspectRatio: format.aspectRatio, resolution: format.resolution };
    if (paramSpecs.has('durationSec')) params['durationSec'] = format.durationSec;
    if (paramSpecs.has('steps') && draft.advanced.steps.trim() !== '') params['steps'] = Number(draft.advanced.steps);
    if (paramSpecs.has('seed') && draft.advanced.seed.trim() !== '') params['seed'] = Number(draft.advanced.seed);
    const quantization = (draft.advanced.quantization ?? '').trim();
    if (paramSpecs.has('quantization') && quantization !== '') params['quantization'] = quantization;
    // Dimensões personalizadas de imagem (px) — têm precedência sobre proporção + qualidade.
    if (kind === 'image' && typeof format.width === 'number' && typeof format.height === 'number' && format.width > 0 && format.height > 0) {
      params['width'] = format.width;
      params['height'] = format.height;
    }
    return params;
  }, [
    isAudio,
    kind,
    audioSpecs,
    draft.audioParams,
    format.aspectRatio,
    format.resolution,
    format.durationSec,
    format.width,
    format.height,
    draft.advanced.steps,
    draft.advanced.seed,
    draft.advanced.quantization,
    paramSpecs,
  ]);

  const effectiveRolesKey = effectiveRoles.join(',');
  const planParamsKey = JSON.stringify(planParams);
  const promptLength = draft.prompt.length;
  const planQuery = useQuery({
    queryKey: ['catalog', 'plan', kind, selectedModel?.id ?? '', planParamsKey, effectiveRolesKey, promptLength],
    queryFn: () =>
      catalogApi.plan({
        kind,
        modelId: (selectedModel as CatalogModel).id,
        params: planParams,
        media: effectiveRoles.map((role) => ({ role })),
        prompt: draft.prompt,
      }),
    enabled: Boolean(selectedModel?.available),
    staleTime: 15_000,
    retry: 0,
  });
  const plan = planQuery.data;

  const setFormat = draft.setFormat;
  useEffect(() => {
    if (!plan || isAudio) return;
    const normalized = plan.params;
    const patch: Partial<DraftFormat> = {};
    if (plan.kind !== kind) return;
    if (typeof normalized['aspectRatio'] === 'string' && normalized['aspectRatio'] !== format.aspectRatio) {
      patch.aspectRatio = normalized['aspectRatio'];
    }
    if (typeof normalized['resolution'] === 'string' && normalized['resolution'] !== format.resolution) {
      patch.resolution = normalized['resolution'];
    }
    if (typeof normalized['durationSec'] === 'number' && normalized['durationSec'] !== format.durationSec) {
      patch.durationSec = normalized['durationSec'];
    }
    if (kind === 'image' && typeof normalized['width'] === 'number' && typeof normalized['height'] === 'number') {
      if (format.width !== normalized['width']) patch.width = normalized['width'];
      if (format.height !== normalized['height']) patch.height = normalized['height'];
    }
    if (Object.keys(patch).length > 0) {
      setFormat(kind, patch);
      const detail = Object.entries(patch)
        .map(([key, value]) => {
          const label =
            key === 'durationSec' ? 'duração' : key === 'aspectRatio' ? 'proporção' : key === 'width' ? 'largura' : key === 'height' ? 'altura' : 'qualidade';
          return `${label}: ${String(value)}`;
        })
        .join(', ');
      setNotice(plan.warnings.length > 0 ? plan.warnings.join(' ') : `Formato ajustado para este modelo (${detail}).`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan, kind, format.aspectRatio, format.resolution, format.durationSec, isAudio]);

  const promptRequired = plan?.promptRequired ?? (mode ? mode.id.startsWith('t2') || mode.id === 'i2i' : true);
  const maxChars = plan?.promptMaxChars ?? selectedModel?.prompt.maxChars ?? 2000;
  const supportsNegative = isAudio ? false : (plan?.supportsNegative ?? selectedModel?.prompt.supportsNegative ?? false);
  const supportsSeed = paramSpecs.has('seed') && !isAudio;
  const supportsSteps = paramSpecs.has('steps') && !isAudio;
  const stepsSpec = paramSpecs.get('steps');
  const quantizationSpec = isAudio ? undefined : paramSpecs.get('quantization');
  const etaSec = plan?.etaSec ?? null;

  const disabledReason = useMemo(() => {
    if (modelsQuery.isLoading) return 'Carregando modelos…';
    if (modelsQuery.isError) return toApiError(modelsQuery.error).message;
    if (!selectedModel) return 'Nenhum modelo disponível para este tipo.';
    if (!selectedModel.available) return selectedModel.unavailableMessage ?? 'Modelo indisponível no motor atual.';
    if (!isAudio && !mode) return 'Nenhum modo compatível com as mídias atuais.';
    if (!isAudio && missingMedia.length > 0) {
      const labels = mode?.media.filter((slot) => missingMedia.includes(slot.role)).map((slot) => slot.label) ?? [];
      return `Adicione: ${labels.join(', ') || missingMedia.join(', ')}.`;
    }
    if (promptRequired && draft.prompt.trim() === '') return isAudio ? 'Digite o texto da narração.' : 'Descreva a cena no prompt.';
    if (draft.prompt.length > maxChars) return `O prompt passou do limite de ${maxChars} caracteres.`;
    if (supportsNegative && draft.negativePrompt.length > maxChars) return `O prompt negativo passou do limite de ${maxChars} caracteres.`;
    if (planQuery.isError) return toApiError(planQuery.error).message;
    if (planQuery.isLoading && !plan) return 'Calculando parâmetros…';
    if (plan && !plan.ready) return 'Faltam mídias obrigatórias para este modo.';
    if (supportsSeed && draft.advanced.seed.trim() !== '' && !/^\d+$/.test(draft.advanced.seed.trim())) {
      return 'A seed deve ser um número inteiro (ou vazia para aleatória).';
    }
    return null;
  }, [
    modelsQuery.isLoading,
    modelsQuery.isError,
    modelsQuery.error,
    selectedModel,
    isAudio,
    mode,
    missingMedia,
    promptRequired,
    draft.prompt,
    draft.negativePrompt,
    draft.advanced.seed,
    maxChars,
    supportsNegative,
    supportsSeed,
    planQuery.isError,
    planQuery.isLoading,
    planQuery.error,
    plan,
  ]);

  const changeKind = (next: GenerationKind) => {
    if (next === kind) return;
    setNotice(null);
    draft.setKind(next);
  };
  const changeFormat = (patch: Partial<DraftFormat>) => {
    setNotice(null);
    draft.setFormat(kind, patch);
  };
  const selectModel = (model: CatalogModel) => {
    if (!model.available) return;
    setNotice(null);
    draft.setModelId(kind, model.id);
  };
  const handlePickMedia = (role: string, assetId: string, asset: AssetView) => {
    void asset;
    draft.setMediaRole(role, assetId);
    toast.success('Referência pronta.');
  };
  const handleClearMedia = (role: string) => {
    draft.setMediaRole(role, null);
  };

  // "Melhorar prompt" (Maestro-like): LLM local → nuvem (se houver chave) → template.
  const handleEnhance = async () => {
    const base = draft.prompt.trim();
    if (!base || enhancing) return;
    setEnhancing(true);
    try {
      const result = await llmApi.enhance({ kind, prompt: base.slice(0, 3000), ...(selectedModel ? { modelId: selectedModel.id } : {}) });
      draft.setPrompt(result.enhanced.slice(0, maxChars));
      toast.success(result.note);
    } catch (error) {
      toast.error(toApiError(error).message);
    } finally {
      setEnhancing(false);
    }
  };

  const handleSubmit = () => {
    if (disabledReason || !selectedModel || (!isAudio && !mode)) return;
    let params: Record<string, unknown>;
    if (isAudio) {
      params = buildAudioParams(audioSpecs, draft.audioParams);
    } else {
      params = { aspectRatio: format.aspectRatio, resolution: format.resolution };
      if (paramSpecs.has('durationSec')) params['durationSec'] = format.durationSec;
      if (supportsSteps && draft.advanced.steps.trim() !== '') params['steps'] = Number(draft.advanced.steps);
      if (supportsSeed && draft.advanced.seed.trim() !== '') params['seed'] = Number(draft.advanced.seed);
      const quantization = (draft.advanced.quantization ?? '').trim();
      if (quantizationSpec && quantization !== '') params['quantization'] = quantization;
      if (kind === 'image' && typeof format.width === 'number' && typeof format.height === 'number' && format.width > 0 && format.height > 0) {
        params['width'] = format.width;
        params['height'] = format.height;
      }
    }
    const media = isAudio ? [] : effectiveRoles.map((role) => ({ role, assetId: draft.media[role] as string }));
    // Referências extras analisadas (imagem/vídeo/link) → descrições entram no prompt (a API respeita o limite).
    const references = isAudio
      ? []
      : draft.references
          .filter((ref) => ref.include && ref.description.trim() !== '')
          .slice(0, 8)
          .map((ref) => ({
            ...(ref.source === 'asset' ? { assetId: ref.id } : ref.url ? { url: ref.url } : {}),
            title: ref.title.slice(0, 160),
            description: ref.description.slice(0, 1200),
          }));
    const payload: GenerationCreatePayload = {
      kind,
      modelId: selectedModel.id,
      ...(mode ? { mode: mode.id } : {}),
      prompt: draft.prompt,
      ...(supportsNegative && draft.negativePrompt.trim() ? { negativePrompt: draft.negativePrompt } : {}),
      params,
      ...(media.length > 0 ? { media } : {}),
      ...(references.length > 0 ? { references } : {}),
    };
    onSubmit(payload);
  };

  const selectedId = selectedModel?.id ?? null;
  const audioSummary = isAudio
    ? [
        audioOptionLabel(selectedModel, 'voice', plan?.params['voice']),
        audioOptionLabel(selectedModel, 'emotion', plan?.params['emotion']),
      ]
        .filter(Boolean)
        .join(' · ')
    : null;

  return (
    <div className="space-y-3">
      <Card className="overflow-hidden">
        <RecipeBar modelId={selectedModel?.id ?? null} />
        <StepSection step={1} title="O que você quer criar?" hint="Escolha o tipo de geração — dá para trocar depois.">
          <TypeCards kind={kind} onChange={changeKind} />
        </StepSection>

        {isAudio ? (
          <StepSection step={2} title="Duração" hint="A narração não tem tamanho fixo — a duração vem do texto e da velocidade.">
            <p className="rounded-xl border border-dashed border-line px-3.5 py-3 text-xs text-muted">
              Sem proporção nem qualidade para escolher: o áudio sai em WAV 22 kHz mono, com duração proporcional ao texto (uma narração de 200 caracteres fica em torno de 15 s).
            </p>
          </StepSection>
        ) : (
          <StepSection
            step={2}
            title="Tamanho e tempo"
            hint={kind === 'video' ? 'Proporção, qualidade e duração do clipe.' : 'Proporção e qualidade da imagem.'}
          >
            <FormatStep model={selectedModel} kind={kind} format={format} onChange={changeFormat} />
          </StepSection>
        )}

        <StepSection step={3} title="Escolha o modelo" hint="Só aparecem modelos compatíveis com o motor atual e com a sua GPU (ou CPU, no caso de áudio).">
          <ModelStep
            models={models}
            loading={modelsQuery.isLoading}
            error={modelsQuery.isError ? toApiError(modelsQuery.error).message : null}
            selectedId={selectedId}
            onSelect={selectModel}
            onRetry={() => void modelsQuery.refetch()}
            onDetails={setDetailModel}
          />
        </StepSection>

        {isAudio ? (
          <StepSection step={4} title="Referências" hint="A narração é gerada só a partir do texto — não precisa de imagens de referência.">
            <p className="rounded-xl border border-dashed border-line px-3.5 py-3 text-xs text-muted">
              Voz, emoção e prosódia são ajustadas no passo 5, logo abaixo do texto.
            </p>
          </StepSection>
        ) : (
          <StepSection
            step={4}
            title="Referências"
            hint={
              selectedModel && optionalSlot && slots.length === 0
                ? 'Opcional: uma imagem inicial muda o modo de geração (ex.: imagem para vídeo).'
                : 'Opcional — os campos mudam conforme o modelo e o modo.'
            }
          >
            <ReferenceStep
              slots={slots}
              optionalSlot={optionalSlot}
              media={draft.media}
              modeLabel={plan?.modeLabel ?? mode?.label ?? null}
              maxMb={maxMb}
              onPick={handlePickMedia}
              onClear={handleClearMedia}
            />
          </StepSection>
        )}

        <StepSection
          step={5}
          title={isAudio ? 'Texto e voz da narração' : 'Descreva a cena'}
          hint={isAudio ? 'Escreva o texto, escolha a voz e a emoção — tudo gerado no seu computador.' : 'Quanto mais específico o prompt, mais perto do que você quer.'}
        >
          <PromptStep
            prompt={draft.prompt}
            negativePrompt={draft.negativePrompt}
            maxChars={maxChars}
            promptRequired={promptRequired}
            supportsNegative={supportsNegative}
            advancedOpen={advancedOpen}
            onToggleAdvanced={() => setAdvancedOpen((value) => !value)}
            advanced={draft.advanced}
            onChangeAdvanced={draft.setAdvanced}
            supportsSeed={supportsSeed}
            supportsSteps={supportsSteps}
            stepsSpec={stepsSpec}
            quantizationSpec={quantizationSpec}
            audioMode={isAudio}
            audioSpecs={audioSpecs}
            audioValues={draft.audioParams}
            onChangeAudioParam={draft.setAudioParam}
            onChangePrompt={draft.setPrompt}
            onChangeNegative={draft.setNegativePrompt}
            enhancing={enhancing}
            onEnhance={() => void handleEnhance()}
          />
        </StepSection>

        <GenerateSummary
          model={selectedModel}
          modeLabel={plan?.modeLabel ?? mode?.label ?? null}
          kind={kind}
          format={format}
          etaSec={etaSec}
          audioSummary={audioSummary}
          notice={notice}
          disabledReason={disabledReason}
          submitting={submitting}
          onSubmit={handleSubmit}
        />
      </Card>

      <p className="px-1 text-[11px] text-faint">
        Dica: a seed fica disponível no take — “Repetir” mantém o mesmo resultado e “Variar seed” cria uma alternativa.
      </p>

      <ModelDetailsModal model={detailModel} onClose={() => setDetailModel(null)} />
    </div>
  );
}

export default GenerateWizard;
