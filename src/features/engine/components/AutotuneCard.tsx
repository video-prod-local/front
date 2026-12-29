import { useQuery } from '@tanstack/react-query';
import { Gauge, Sparkles, Wand2 } from 'lucide-react';
import { toast } from 'sonner';
import { engineApi } from '../../../services/engineApi.ts';
import { useGenerationDraft } from '../../../stores/generationDraftStore.ts';
import { Badge } from '../../../components/ui/Badge.tsx';
import { Button } from '../../../components/ui/Button.tsx';
import { Card, CardHeader } from '../../../components/ui/Card.tsx';
import { Skeleton } from '../../../components/ui/Skeleton.tsx';

const QUANT_LABEL: Record<string, string> = {
  auto: 'Automático (melhor plano que couber)',
  '8': '8 bits (≈ 16 bits)',
  '4': '4 bits (experimental)',
};

/**
 * Auto-Tune (inspirado no Maestro): lê o hardware detectado (VRAM/RAM/CPU) e
 * sugere quantização, duração de vídeo, resolução, vozes e modelo de visão.
 * Um clique aplica as sugestões no rascunho do Gerador.
 */
export function AutotuneCard() {
  const draft = useGenerationDraft();
  const query = useQuery({
    queryKey: ['engine', 'autotune'],
    queryFn: () => engineApi.autotune(),
    staleTime: 30_000,
    refetchInterval: 60_000,
  });

  if (query.isLoading) return <Skeleton className="h-36 rounded-2xl" />;
  if (query.isError || !query.data) return null;

  const { hardware, suggestions, note } = query.data;

  const apply = () => {
    const quantization = suggestions.quantization === 'auto' ? '' : suggestions.quantization;
    draft.setAdvanced({ quantization: String(quantization) });
    draft.setFormat('video', { durationSec: suggestions.videoDurationSec, resolution: suggestions.videoResolution });
    toast.success(`Auto-Tune aplicado no rascunho: quantização ${QUANT_LABEL[suggestions.quantization] ?? suggestions.quantization}, vídeo de ${suggestions.videoDurationSec} s em ${suggestions.videoResolution}.`);
  };

  return (
    <Card className="p-4">
      <CardHeader
        title="Auto-Tune"
        description="Sugestões para o seu hardware (inspirado no Maestro): aplica quantização e formato que cabem na sua máquina."
        icon={<Gauge className="size-4" aria-hidden="true" />}
        action={
          <Button size="sm" variant="secondary" onClick={apply} title="Aplicar as sugestões no rascunho do Gerador">
            <Wand2 className="size-3.5" aria-hidden="true" /> Aplicar no Gerador
          </Button>
        }
      />
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <Badge tone="neutral">
          VRAM: {hardware.vramBudgetGb > 0 ? `${hardware.vramBudgetGb} GB` : 'desconhecida'}
          {hardware.vramBudgetGb > 0
            ? ` · plano até ${hardware.vramTargetPercent ?? 80}% (${Math.round(hardware.vramBudgetGb * (hardware.vramTargetPercent ?? 80)) / 100} GB)`
            : ''}
        </Badge>
        <Badge tone="neutral">RAM: {hardware.ramTotalGb} GB ({hardware.ramAvailGb} GB livres)</Badge>
        <Badge tone="neutral">CPU: {hardware.cpuCores} núcleo(s)</Badge>
        <Badge tone="info">Dispositivo: {hardware.device}</Badge>
        <Badge tone={hardware.engineMode === 'local' ? 'success' : 'warning'}>Motor: {hardware.engineMode}</Badge>
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-lg bg-surface-2 px-3 py-2">
          <div className="text-[11px] text-faint">Quantização sugerida</div>
          <div className="mt-0.5 text-xs font-medium text-ink">{QUANT_LABEL[suggestions.quantization] ?? suggestions.quantization}</div>
        </div>
        <div className="rounded-lg bg-surface-2 px-3 py-2">
          <div className="text-[11px] text-faint">Vídeo sugerido</div>
          <div className="mt-0.5 text-xs font-medium text-ink">
            {suggestions.videoDurationSec} s · {suggestions.videoResolution}
          </div>
        </div>
        <div className="rounded-lg bg-surface-2 px-3 py-2">
          <div className="text-[11px] text-faint">Narração</div>
          <div className="mt-0.5 text-xs font-medium text-ink">
            {suggestions.audioModel} (rápida) · {suggestions.audioModelQuality} (qualidade)
          </div>
        </div>
        <div className="rounded-lg bg-surface-2 px-3 py-2">
          <div className="text-[11px] text-faint">Visão (referências)</div>
          <div className="mt-0.5 text-xs font-medium text-ink">{suggestions.visionModel ?? 'smolvlm-256m-instruct'}</div>
        </div>
        <div className="rounded-lg bg-surface-2 px-3 py-2">
          <div className="text-[11px] text-faint">Transcrição (legendas SRT)</div>
          <div className="mt-0.5 text-xs font-medium text-ink">{suggestions.speechModel ?? 'whisper-base'}</div>
        </div>
        <div className="rounded-lg bg-surface-2 px-3 py-2">
          <div className="text-[11px] text-faint">Contexto em arquivo</div>
          <div className="mt-0.5 text-xs font-medium text-ink">{suggestions.contextTokens} tokens por take</div>
        </div>
      </div>
      <p className="mt-2.5 flex items-start gap-1.5 text-[11px] leading-relaxed text-muted">
        <Sparkles className="mt-0.5 size-3.5 shrink-0 text-accent" aria-hidden="true" /> {note}
      </p>
    </Card>
  );
}

export default AutotuneCard;
