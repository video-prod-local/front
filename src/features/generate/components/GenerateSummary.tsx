import { AlertTriangle, Sparkles } from 'lucide-react';
import type { CatalogModel, GenerationKind } from '../../../types/catalog.ts';
import type { DraftFormat } from '../../../stores/generationDraftStore.ts';
import { Button } from '../../../components/ui/Button.tsx';
import { formatEta } from '../../../utils/format.ts';

export function GenerateSummary({
  model,
  modeLabel,
  kind,
  format,
  etaSec,
  audioSummary,
  notice,
  disabledReason,
  submitting,
  onSubmit,
}: {
  model: CatalogModel | null;
  modeLabel: string | null;
  kind: GenerationKind;
  format: DraftFormat;
  etaSec: number | null;
  audioSummary?: string | null;
  notice: string | null;
  disabledReason: string | null;
  submitting: boolean;
  onSubmit: () => void;
}) {
  const resolutionLabel = model?.params
    .find((param) => param.name === 'resolution')
    ?.labels?.[format.resolution] ?? format.resolution;
  const customDims =
    kind === 'image' && typeof format.width === 'number' && typeof format.height === 'number' && format.width > 0 && format.height > 0;
  const summaryParts = [
    model?.name ?? '—',
    modeLabel,
    kind === 'audio' ? (audioSummary || null) : customDims ? `${format.width}×${format.height} px` : format.aspectRatio,
    kind === 'video' ? `${format.durationSec} s` : null,
    kind === 'audio' || customDims ? null : resolutionLabel,
    etaSec !== null ? `~${formatEta(etaSec)}` : null,
  ].filter(Boolean);

  return (
    <div className="sticky bottom-0 z-10 space-y-2.5 border-t border-line bg-surface/95 px-5 py-4 backdrop-blur">
      {notice ? (
        <div role="status" className="flex items-start gap-2 rounded-lg border border-warning/30 bg-warning-soft px-3 py-2 text-[11px] text-warning">
          <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[11px] uppercase tracking-wide text-faint">Resumo</div>
          <div className="truncate text-xs font-medium text-ink" title={summaryParts.join(' · ')}>
            {summaryParts.join(' · ')}
          </div>
        </div>
        <Button
          size="lg"
          onClick={onSubmit}
          loading={submitting}
          disabled={Boolean(disabledReason)}
          aria-describedby={disabledReason ? 'generate-disabled-reason' : undefined}
          className="min-w-[140px]"
        >
          {!submitting ? <Sparkles className="size-4" aria-hidden="true" /> : null}
          {kind === 'audio' ? 'Gerar narração' : 'Gerar'}
        </Button>
      </div>

      {disabledReason ? (
        <p id="generate-disabled-reason" className="text-[11px] text-warning">
          {disabledReason}
        </p>
      ) : null}
    </div>
  );
}

export default GenerateSummary;
