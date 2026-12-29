import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { AlertTriangle, BookmarkPlus, Briefcase, Palette, Plus, Save, RotateCcw, Trash2, UserRound, X } from 'lucide-react';
import type { AspectRatio, ContextDraft, ProjectView } from '../../../types/project.ts';
import { projectApi } from '../../../services/projectApi.ts';
import { characterApi } from '../../../services/characterApi.ts';
import { toApiError } from '../../../services/apiClient.ts';
import { AspectRatioPicker } from '../../../components/ui/AspectRatioPicker.tsx';
import { Button } from '../../../components/ui/Button.tsx';
import { Card, CardHeader } from '../../../components/ui/Card.tsx';
import { SegmentedControl } from '../../../components/ui/SegmentedControl.tsx';

const INPUT_CLASS =
  'h-10 w-full rounded-xl border border-line-strong bg-surface-2 px-3 text-sm text-ink placeholder:text-faint focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30';
const TEXTAREA_CLASS =
  'w-full resize-y rounded-xl border border-line-strong bg-surface-2 px-3 py-2.5 text-sm text-ink placeholder:text-faint focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30';

const TONES = ['', 'didático', 'inspirador', 'divertido', 'premium', 'técnico', 'outro'];
const ASPECT_OPTIONS: AspectRatio[] = ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'];

function fromProject(project: ProjectView): ContextDraft {
  return {
    briefing: project.context.briefing,
    objective: project.context.objective,
    audience: project.context.audience,
    tone: project.context.tone,
    visualStyle: project.context.visualStyle,
    palette: [...project.context.palette],
    negativePrompt: project.context.negativePrompt,
    restrictions: [...project.context.restrictions],
    characters: project.context.characters.map((item) => ({ characterId: item.characterId, name: item.name, description: item.description })),
    products: project.context.products.map((item) => ({ productId: item.productId, name: item.name, description: item.description })),
    format: { ...project.format },
  };
}

function toPayload(draft: ContextDraft) {
  const clean = <T extends { name: string; description: string }>(items: T[], idKey: 'characterId' | 'productId') =>
    items
      .filter((item) => item.name.trim() !== '')
      .map((item) => {
        const id = (item as unknown as Record<string, unknown>)[idKey];
        return {
          ...(typeof id === 'string' && id ? { [idKey]: id } : {}),
          name: item.name.trim(),
          description: item.description.trim(),
        };
      });
  return {
    context: {
      briefing: draft.briefing,
      objective: draft.objective,
      audience: draft.audience,
      tone: draft.tone,
      visualStyle: draft.visualStyle,
      palette: draft.palette,
      negativePrompt: draft.negativePrompt,
      restrictions: draft.restrictions,
      characters: clean(draft.characters, 'characterId'),
      products: clean(draft.products, 'productId'),
    },
    format: draft.format,
  };
}

export function ContextVaultTab({ project }: { project: ProjectView }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<ContextDraft>(() => fromProject(project));
  const [snapshot, setSnapshot] = useState(() => JSON.stringify(fromProject(project)));
  const [restrictionInput, setRestrictionInput] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [importCharacterId, setImportCharacterId] = useState('');

  const charactersQuery = useQuery({
    queryKey: ['characters'],
    queryFn: () => characterApi.list(),
    staleTime: 15_000,
  });
  const savedCharacters = charactersQuery.data?.items ?? [];

  const saveCharacterMutation = useMutation({
    mutationFn: (payload: { name: string; description: string }) => characterApi.create(payload),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ['characters'] });
      toast.success(`Personagem “${created.name}” salvo na biblioteca global.`);
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  useEffect(() => {
    const next = fromProject(project);
    setForm(next);
    setSnapshot(JSON.stringify(next));
    setFormError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.projectId]);

  const payload = toPayload(form);
  const dirty = JSON.stringify({ ...payload, context: { ...payload.context } }) !== snapshot;
  const hasApprovedGate = (Object.keys(project.gates) as Array<keyof typeof project.gates>).some(
    (key) => project.gates[key].status === 'approved',
  );
  const jobActive = Boolean(project.activeJob);

  const update = <K extends keyof ContextDraft>(key: K, value: ContextDraft[K]) => setForm((current) => ({ ...current, [key]: value }));

  const saveMutation = useMutation({
    mutationFn: () => projectApi.update(project.projectId, payload),
    onSuccess: (updated) => {
      queryClient.setQueryData(['project', project.projectId], updated);
      void queryClient.invalidateQueries({ queryKey: ['projects'] });
      const next = fromProject(updated);
      setForm(next);
      setSnapshot(JSON.stringify(next));
      setFormError(null);
      toast.success('Contexto salvo.');
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  const save = () => {
    const unnamedCharacter = form.characters.some((item) => item.name.trim() === '' && item.description.trim() !== '');
    const unnamedProduct = form.products.some((item) => item.name.trim() === '' && item.description.trim() !== '');
    if (unnamedCharacter || unnamedProduct) {
      setFormError('Preencha o nome de todos os personagens e produtos (ou remova a linha vazia).');
      return;
    }
    setFormError(null);
    saveMutation.mutate();
  };

  const discard = () => {
    setForm(JSON.parse(snapshot) as ContextDraft);
    setFormError(null);
  };

  const addRestriction = () => {
    const value = restrictionInput.trim();
    if (!value) return;
    if (form.restrictions.length >= 30) {
      setFormError('Máximo de 30 restrições.');
      return;
    }
    update('restrictions', [...form.restrictions, value]);
    setRestrictionInput('');
  };

  const addColor = () => {
    if (form.palette.length >= 6) return;
    update('palette', [...form.palette, '#7c5cff']);
  };

  return (
    <div className="space-y-4">
      {hasApprovedGate ? (
        <div className="flex items-start gap-2 rounded-xl border border-warning/30 bg-warning-soft px-3.5 py-2.5 text-xs text-warning">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          Alterar o contexto ou o formato invalida as aprovações vigentes (Roteiro, Keyframes e Corte final) — você precisará aprovar de novo.
        </div>
      ) : null}

      {/* Briefing */}
      <Card className="p-4">
        <CardHeader title="Briefing" description="O que é este vídeo, para quem e com qual intenção." icon={<Briefcase className="size-4" aria-hidden="true" />} />
        <div className="mt-3 space-y-3">
          <div>
            <label htmlFor="ctx-briefing" className="mb-1.5 block text-xs font-medium text-muted">
              Briefing em uma frase
            </label>
            <textarea
              id="ctx-briefing"
              value={form.briefing}
              onChange={(event) => update('briefing', event.target.value)}
              rows={3}
              maxLength={4000}
              placeholder="Ex.: Vídeo de 30 s apresentando o café artesanal Aurora para clientes do bairro."
              className={TEXTAREA_CLASS}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="ctx-objective" className="mb-1.5 block text-xs font-medium text-muted">
                Objetivo
              </label>
              <input
                id="ctx-objective"
                value={form.objective}
                onChange={(event) => update('objective', event.target.value)}
                maxLength={1000}
                placeholder="Ex.: gerar desejo e visitas à loja"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="ctx-audience" className="mb-1.5 block text-xs font-medium text-muted">
                Público
              </label>
              <input
                id="ctx-audience"
                value={form.audience}
                onChange={(event) => update('audience', event.target.value)}
                maxLength={1000}
                placeholder="Ex.: moradores do bairro, 25–45 anos"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="ctx-tone" className="mb-1.5 block text-xs font-medium text-muted">
                Tom
              </label>
              <select id="ctx-tone" value={form.tone} onChange={(event) => update('tone', event.target.value)} className={INPUT_CLASS}>
                {TONES.map((tone) => (
                  <option key={tone} value={tone}>
                    {tone === '' ? 'Selecione…' : tone.charAt(0).toUpperCase() + tone.slice(1)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <div className="mb-1.5 text-xs font-medium text-muted">FPS</div>
              <SegmentedControl<'24' | '30'>
                ariaLabel="FPS do projeto"
                value={form.format.fps === 30 ? '30' : '24'}
                onChange={(value) => update('format', { ...form.format, fps: Number(value) })}
                options={[
                  { value: '24', label: '24 fps' },
                  { value: '30', label: '30 fps' },
                ]}
              />
            </div>
          </div>
        </div>
      </Card>

      {/* Estilo visual */}
      <Card className="p-4">
        <CardHeader title="Estilo visual" description="Referências, textura, luz e paleta de cores." icon={<Palette className="size-4" aria-hidden="true" />} />
        <div className="mt-3 space-y-3">
          <div>
            <label htmlFor="ctx-style" className="mb-1.5 block text-xs font-medium text-muted">
              Estilo
            </label>
            <textarea
              id="ctx-style"
              value={form.visualStyle}
              onChange={(event) => update('visualStyle', event.target.value)}
              rows={2}
              maxLength={2000}
              placeholder="Ex.: luz natural da manhã, tons quentes, câmera lenta, textura de madeira"
              className={TEXTAREA_CLASS}
            />
          </div>
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-xs font-medium text-muted">Paleta (até 6 cores)</span>
              <Button size="sm" variant="ghost" onClick={addColor} disabled={form.palette.length >= 6}>
                <Plus className="size-3.5" aria-hidden="true" /> Adicionar cor
              </Button>
            </div>
            {form.palette.length === 0 ? (
              <p className="text-[11px] text-faint">Sem cores definidas — o mock usa uma paleta derivada do prompt.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {form.palette.map((color, index) => (
                  <div key={`${color}-${index}`} className="flex items-center gap-1.5 rounded-lg border border-line bg-surface-2 p-1 pr-1.5">
                    <input
                      type="color"
                      value={/^#[0-9a-fA-F]{6}$/.test(color) ? color : '#7c5cff'}
                      onChange={(event) => {
                        const next = [...form.palette];
                        next[index] = event.target.value;
                        update('palette', next);
                      }}
                      aria-label={`Cor ${index + 1}`}
                      className="h-7 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
                    />
                    <span className="font-mono text-[11px] text-muted">{color}</span>
                    <button
                      type="button"
                      aria-label={`Remover cor ${color}`}
                      onClick={() => update('palette', form.palette.filter((_, i) => i !== index))}
                      className="rounded p-0.5 text-faint hover:text-danger"
                    >
                      <X className="size-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div>
            <label htmlFor="ctx-negative" className="mb-1.5 block text-xs font-medium text-muted">
              Prompt negativo do contexto
            </label>
            <textarea
              id="ctx-negative"
              value={form.negativePrompt}
              onChange={(event) => update('negativePrompt', event.target.value)}
              rows={2}
              maxLength={2000}
              placeholder="Ex.: texto na imagem, marca d'água, borrão"
              className={TEXTAREA_CLASS}
            />
          </div>
        </div>
      </Card>

      {/* Personagens e produtos */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-4">
          <CardHeader
            title="Personagens"
            description="Quem aparece nas cenas (nome e descrição). Salve na biblioteca global para reutilizar em outros projetos."
            icon={<UserRound className="size-4" aria-hidden="true" />}
            action={
              <div className="flex flex-wrap items-center justify-end gap-1.5">
                {savedCharacters.length > 0 ? (
                  <>
                    <label htmlFor="import-character" className="sr-only">
                      Importar personagem da biblioteca
                    </label>
                    <select
                      id="import-character"
                      value={importCharacterId}
                      onChange={(event) => {
                        const chosen = savedCharacters.find((item) => item.characterId === event.target.value);
                        setImportCharacterId('');
                        if (!chosen) return;
                        if (form.characters.some((item) => item.name.trim().toLowerCase() === chosen.name.trim().toLowerCase())) {
                          toast.message(`“${chosen.name}” já está neste projeto.`);
                          return;
                        }
                        update('characters', [...form.characters, { name: chosen.name, description: chosen.description }]);
                        toast.success(`Personagem “${chosen.name}” importado da biblioteca.`);
                      }}
                      className="h-8 max-w-[150px] rounded-lg border border-line-strong bg-surface-2 px-2 text-[11px] text-ink focus:border-primary focus:outline-none"
                    >
                      <option value="">Importar da biblioteca…</option>
                      {savedCharacters.map((item) => (
                        <option key={item.characterId} value={item.characterId}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </>
                ) : null}
                <Button size="sm" variant="secondary" onClick={() => update('characters', [...form.characters, { name: '', description: '' }])}>
                  <Plus className="size-3.5" aria-hidden="true" /> Adicionar
                </Button>
              </div>
            }
          />
          <div className="mt-3 space-y-2">
            {form.characters.length === 0 ? <p className="text-[11px] text-faint">Nenhum personagem definido.</p> : null}
            {form.characters.map((character, index) => (
              <div key={character.characterId ?? `novo-${index}`} className="space-y-1.5 rounded-xl border border-line bg-surface-2/60 p-2.5">
                <div className="flex items-center gap-2">
                  <input
                    value={character.name}
                    onChange={(event) => {
                      const next = [...form.characters];
                      next[index] = { ...character, name: event.target.value };
                      update('characters', next);
                    }}
                    placeholder="Nome (ex.: Marina)"
                    maxLength={80}
                    aria-label={`Nome do personagem ${index + 1}`}
                    className="h-9 flex-1 rounded-lg border border-line-strong bg-surface-2 px-2.5 text-sm text-ink placeholder:text-faint focus:border-primary focus:outline-none"
                  />
                  <button
                    type="button"
                    aria-label={`Salvar personagem ${index + 1} na biblioteca global`}
                    title="Salvar na biblioteca global de personagens"
                    disabled={character.name.trim() === '' || saveCharacterMutation.isPending}
                    onClick={() => saveCharacterMutation.mutate({ name: character.name.trim(), description: character.description.trim() })}
                    className="rounded-lg p-2 text-faint transition-colors hover:bg-primary-soft hover:text-primary disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <BookmarkPlus className="size-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Remover personagem ${index + 1}`}
                    onClick={() => update('characters', form.characters.filter((_, i) => i !== index))}
                    className="rounded-lg p-2 text-faint hover:bg-danger/10 hover:text-danger"
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </button>
                </div>
                <input
                  value={character.description}
                  onChange={(event) => {
                    const next = [...form.characters];
                    next[index] = { ...character, description: event.target.value };
                    update('characters', next);
                  }}
                  placeholder="Descrição (aparência, roupa, idade…)"
                  maxLength={600}
                  aria-label={`Descrição do personagem ${index + 1}`}
                  className="h-9 w-full rounded-lg border border-line-strong bg-surface-2 px-2.5 text-xs text-ink placeholder:text-faint focus:border-primary focus:outline-none"
                />
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-4">
          <CardHeader
            title="Produtos"
            description="Produtos reais que precisam aparecer como são."
            icon={<Briefcase className="size-4" aria-hidden="true" />}
            action={
              <Button size="sm" variant="secondary" onClick={() => update('products', [...form.products, { name: '', description: '' }])}>
                <Plus className="size-3.5" aria-hidden="true" /> Adicionar
              </Button>
            }
          />
          <div className="mt-3 space-y-2">
            {form.products.length === 0 ? <p className="text-[11px] text-faint">Nenhum produto definido.</p> : null}
            {form.products.map((product, index) => (
              <div key={product.productId ?? `novo-${index}`} className="space-y-1.5 rounded-xl border border-line bg-surface-2/60 p-2.5">
                <div className="flex items-center gap-2">
                  <input
                    value={product.name}
                    onChange={(event) => {
                      const next = [...form.products];
                      next[index] = { ...product, name: event.target.value };
                      update('products', next);
                    }}
                    placeholder="Nome do produto"
                    maxLength={80}
                    aria-label={`Nome do produto ${index + 1}`}
                    className="h-9 flex-1 rounded-lg border border-line-strong bg-surface-2 px-2.5 text-sm text-ink placeholder:text-faint focus:border-primary focus:outline-none"
                  />
                  <button
                    type="button"
                    aria-label={`Remover produto ${index + 1}`}
                    onClick={() => update('products', form.products.filter((_, i) => i !== index))}
                    className="rounded-lg p-2 text-faint hover:bg-danger/10 hover:text-danger"
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </button>
                </div>
                <input
                  value={product.description}
                  onChange={(event) => {
                    const next = [...form.products];
                    next[index] = { ...product, description: event.target.value };
                    update('products', next);
                  }}
                  placeholder="Descrição (embalagem, rótulo, detalhes…)"
                  maxLength={600}
                  aria-label={`Descrição do produto ${index + 1}`}
                  className="h-9 w-full rounded-lg border border-line-strong bg-surface-2 px-2.5 text-xs text-ink placeholder:text-faint focus:border-primary focus:outline-none"
                />
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Restrições e formato */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-4">
          <CardHeader title="Restrições" description="O que não pode aparecer. Textos na tela são compostos em pós-produção." />
          <div className="mt-3 space-y-2">
            <div className="flex gap-2">
              <input
                value={restrictionInput}
                onChange={(event) => setRestrictionInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    addRestriction();
                  }
                }}
                placeholder="Ex.: não mostrar o concorrente X"
                maxLength={300}
                className={INPUT_CLASS}
              />
              <Button variant="secondary" onClick={addRestriction} disabled={!restrictionInput.trim()}>
                <Plus className="size-4" aria-hidden="true" />
              </Button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {form.restrictions.map((item, index) => (
                <span key={`${item}-${index}`} className="inline-flex items-center gap-1 rounded-full border border-line bg-surface-2 px-2.5 py-1 text-xs text-muted">
                  {item}
                  <button
                    type="button"
                    aria-label={`Remover restrição ${item}`}
                    onClick={() => update('restrictions', form.restrictions.filter((_, i) => i !== index))}
                    className="text-faint hover:text-danger"
                  >
                    <X className="size-3.5" aria-hidden="true" />
                  </button>
                </span>
              ))}
            </div>
          </div>
        </Card>

        <Card className="p-4">
          <CardHeader title="Formato" description="Proporção, duração alvo e fps do vídeo final." />
          <div className="mt-3 space-y-4">
            <div>
              <div className="mb-1.5 text-xs font-medium text-muted">Proporção</div>
              <AspectRatioPicker
                options={ASPECT_OPTIONS}
                value={form.format.aspectRatio}
                onChange={(value) => update('format', { ...form.format, aspectRatio: value as AspectRatio })}
              />
            </div>
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="ctx-duration" className="text-xs font-medium text-muted">
                  Duração alvo
                </label>
                <span className="font-mono text-sm font-semibold text-ink">{form.format.targetDurationSec} s</span>
              </div>
              <input
                id="ctx-duration"
                type="range"
                min={5}
                max={180}
                step={5}
                value={form.format.targetDurationSec}
                onChange={(event) => update('format', { ...form.format, targetDurationSec: Number(event.target.value) })}
                className="w-full"
              />
              <div className="mt-1 flex justify-between font-mono text-[10px] text-faint">
                <span>5 s</span>
                <span>180 s</span>
              </div>
            </div>
          </div>
        </Card>
      </div>

      {formError ? (
        <p role="alert" className="rounded-xl border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-xs text-danger">
          {formError}
        </p>
      ) : null}

      <div className="sticky bottom-0 z-10 -mx-1 flex flex-wrap items-center justify-between gap-3 border-t border-line bg-canvas/95 px-1 py-3 backdrop-blur">
        <span className="text-[11px] text-faint">{dirty ? 'Alterações não salvas.' : 'Tudo salvo.'}</span>
        <div className="flex gap-2">
          <Button variant="ghost" onClick={discard} disabled={!dirty || saveMutation.isPending}>
            <RotateCcw className="size-4" aria-hidden="true" /> Descartar
          </Button>
          <Button onClick={save} loading={saveMutation.isPending} disabled={!dirty || jobActive} title={jobActive ? 'Aguarde o fluxo em execução terminar.' : undefined}>
            <Save className="size-4" aria-hidden="true" /> Salvar contexto
          </Button>
        </div>
      </div>
    </div>
  );
}

export default ContextVaultTab;
