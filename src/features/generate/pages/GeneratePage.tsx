import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import type { AssetView } from '../../../types/asset.ts';
import type { GenerationCreatePayload, GenerationView } from '../../../types/generation.ts';
import { generationApi } from '../../../services/generationApi.ts';
import { toApiError } from '../../../services/apiClient.ts';
import { useGenerationDraft } from '../../../stores/generationDraftStore.ts';
import { GenerateWizard } from '../components/GenerateWizard.tsx';
import { TakesPanel } from '../components/TakesPanel.tsx';

const DERIVED_PARAM_KEYS = ['width', 'height', 'frames'];

export default function GeneratePage() {
  const queryClient = useQueryClient();
  const draft = useGenerationDraft();

  const createMutation = useMutation({
    mutationFn: (payload: GenerationCreatePayload) => generationApi.create(payload),
    onSuccess: (generation) => {
      toast.success(
        generation.isMock
          ? 'Take simulado enfileirado — acompanhe o progresso ao lado.'
          : 'Take enfileirado — acompanhe o progresso ao lado.',
      );
      void queryClient.invalidateQueries({ queryKey: ['generations'] });
      void queryClient.invalidateQueries({ queryKey: ['jobs'] });
      void queryClient.invalidateQueries({ queryKey: ['engine', 'status'] });
      if (window.matchMedia('(max-width: 1023px)').matches) {
        document.getElementById('takes-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    },
    onError: (error) => {
      toast.error(toApiError(error).message);
    },
  });

  const handleSubmit = (payload: GenerationCreatePayload) => {
    createMutation.mutate(payload);
  };

  const handleRepeat = (generation: GenerationView, varySeed: boolean) => {
    const params: Record<string, unknown> = { ...generation.params };
    for (const key of DERIVED_PARAM_KEYS) delete params[key];
    if (varySeed) delete params['seed'];
    const payload: GenerationCreatePayload = {
      kind: generation.kind,
      modelId: generation.modelId,
      mode: generation.mode,
      prompt: generation.prompt,
      ...(generation.negativePrompt ? { negativePrompt: generation.negativePrompt } : {}),
      params,
      ...(generation.media.length > 0 ? { media: generation.media } : {}),
    };
    createMutation.mutate(payload);
  };

  const handleUseAsReference = (asset: AssetView) => {
    draft.setMediaRole('start_image', asset.assetId);
    toast.success('Imagem adicionada como referência inicial no formulário.');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,640px)_400px] xl:justify-center">
      <div className="min-w-0">
        <GenerateWizard onSubmit={handleSubmit} submitting={createMutation.isPending} />
      </div>
      <aside id="takes-panel" className="min-w-0" aria-label="Painel de takes">
        <div className="pb-2 lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto lg:pr-1">
          <TakesPanel onRepeat={handleRepeat} onUseAsReference={handleUseAsReference} />
        </div>
      </aside>
    </div>
  );
}
