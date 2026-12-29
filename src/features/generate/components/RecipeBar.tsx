import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bookmark, Save, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import type { GenerationKind } from '../../../types/catalog.ts';
import type { PresetRecord } from '../../../types/preset.ts';
import { presetApi } from '../../../services/presetApi.ts';
import { toApiError } from '../../../services/apiClient.ts';
import { useGenerationDraft } from '../../../stores/generationDraftStore.ts';
import type { DraftFormat } from '../../../stores/generationDraftStore.ts';
import { Button } from '../../../components/ui/Button.tsx';

const KIND_LABEL: Record<GenerationKind, string> = { video: 'Vídeo', image: 'Imagem', audio: 'Áudio' };

/**
 * Receitas (presets) do Gerador Guiado — inspirado nas "Recipes" do Maestro:
 * salva o conjunto atual (modelo, formato, prompt, avançado, voz/emoção) e
 * reaplica com um clique.
 */
export function RecipeBar({ modelId }: { modelId: string | null }) {
  const draft = useGenerationDraft();
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState('');
  const [saveOpen, setSaveOpen] = useState(false);
  const [name, setName] = useState('');

  const recipesQuery = useQuery({
    queryKey: ['presets'],
    queryFn: () => presetApi.list(),
    staleTime: 15_000,
  });
  const recipes = recipesQuery.data ?? [];
  const selected = recipes.find((recipe) => recipe.presetId === selectedId) ?? null;

  const apply = (recipe: PresetRecord) => {
    draft.setKind(recipe.kind);
    draft.setModelId(recipe.kind, recipe.modelId);
    draft.setPrompt(recipe.prompt);
    draft.setNegativePrompt(recipe.negativePrompt);
    draft.setAdvanced({
      seed: recipe.advanced?.seed ?? '',
      steps: recipe.advanced?.steps ?? '',
      quantization: recipe.advanced?.quantization ?? '',
    });
    draft.resetAudioParams();
    for (const [key, value] of Object.entries(recipe.audioParams ?? {})) {
      if (value !== '') draft.setAudioParam(key, value);
    }
    const patch: Partial<DraftFormat> = {};
    if (recipe.format?.aspectRatio) patch.aspectRatio = recipe.format.aspectRatio;
    if (recipe.format?.resolution) patch.resolution = recipe.format.resolution;
    if (typeof recipe.format?.durationSec === 'number') patch.durationSec = recipe.format.durationSec;
    if (Object.keys(patch).length > 0) draft.setFormat(recipe.kind, patch);
    toast.success(`Receita “${recipe.name}” aplicada ao Gerador.`);
  };

  const saveMutation = useMutation({
    mutationFn: () => {
      const format = draft.formatByKind[draft.kind];
      return presetApi.create({
        name: name.trim(),
        kind: draft.kind,
        modelId: modelId as string,
        prompt: draft.prompt,
        negativePrompt: draft.negativePrompt,
        advanced: { ...draft.advanced },
        audioParams: { ...draft.audioParams },
        format: { aspectRatio: format.aspectRatio, resolution: format.resolution, durationSec: format.durationSec },
      });
    },
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ['presets'] });
      setSelectedId(created.presetId);
      setName('');
      setSaveOpen(false);
      toast.success(`Receita “${created.name}” salva.`);
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  const removeMutation = useMutation({
    mutationFn: (presetId: string) => presetApi.remove(presetId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['presets'] });
      setSelectedId('');
      toast.success('Receita excluída.');
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  return (
    <div className="border-b border-line bg-surface-2/30 px-5 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink">
          <Bookmark className="size-3.5 text-accent" aria-hidden="true" /> Receitas
        </span>
        <label htmlFor="recipe-select" className="sr-only">
          Receita salva
        </label>
        <select
          id="recipe-select"
          value={selectedId}
          onChange={(event) => setSelectedId(event.target.value)}
          className="h-8 min-w-[190px] max-w-full flex-1 rounded-lg border border-line-strong bg-surface-2 px-2 text-xs text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
        >
          <option value="">
            {recipes.length === 0 ? 'Nenhuma receita salva ainda' : `Escolha uma receita (${recipes.length})…`}
          </option>
          {recipes.map((recipe) => (
            <option key={recipe.presetId} value={recipe.presetId}>
              {recipe.name} · {KIND_LABEL[recipe.kind]} · {recipe.modelId}
            </option>
          ))}
        </select>
        <Button size="sm" variant="secondary" disabled={!selected} onClick={() => selected && apply(selected)} title="Aplicar a receita selecionada ao Gerador">
          Aplicar
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => setSaveOpen((open) => !open)}
          disabled={!modelId}
          title={modelId ? 'Salvar a configuração atual como uma receita reutilizável' : 'Escolha um modelo para salvar a receita'}
        >
          <Save className="size-3.5" aria-hidden="true" /> Salvar atual
        </Button>
        {selected ? (
          <Button
            size="sm"
            variant="ghost"
            loading={removeMutation.isPending}
            onClick={() => removeMutation.mutate(selected.presetId)}
            className="text-danger hover:text-danger"
            title="Excluir a receita selecionada"
          >
            <Trash2 className="size-3.5" aria-hidden="true" /> Excluir
          </Button>
        ) : null}
      </div>

      {saveOpen ? (
        <form
          className="mt-2 flex flex-wrap items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (!name.trim()) {
              toast.error('Dê um nome para a receita.');
              return;
            }
            if (!modelId) return;
            saveMutation.mutate();
          }}
        >
          <label htmlFor="recipe-name" className="sr-only">
            Nome da receita
          </label>
          <input
            id="recipe-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={80}
            placeholder={`Nome da receita (ex.: ${draft.kind === 'audio' ? 'Locução suspense' : draft.kind === 'video' ? 'Cena noturna 4 s' : 'Retrato dramático'})`}
            className="h-8 min-w-[220px] flex-1 rounded-lg border border-line-strong bg-surface-2 px-2.5 text-xs text-ink placeholder:text-faint focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
          <Button type="submit" size="sm" loading={saveMutation.isPending} disabled={!name.trim()}>
            Salvar receita
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => setSaveOpen(false)}>
            <X className="size-3.5" aria-hidden="true" /> Cancelar
          </Button>
        </form>
      ) : null}
    </div>
  );
}

export default RecipeBar;
