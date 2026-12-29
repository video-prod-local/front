import type { CatalogModel, GenerationKind } from '../../../types/catalog.ts';
import type { DraftFormat } from '../../../stores/generationDraftStore.ts';
import { AspectRatioPicker } from '../../../components/ui/AspectRatioPicker.tsx';
import { SegmentedControl } from '../../../components/ui/SegmentedControl.tsx';

export function FormatStep({
  model,
  kind,
  format,
  onChange,
}: {
  model: CatalogModel | null;
  kind: GenerationKind;
  format: DraftFormat;
  onChange: (patch: Partial<DraftFormat>) => void;
}) {
  const aspectSpec = model?.params.find((param) => param.name === 'aspectRatio') ?? model?.params.find((param) => param.ui === 'aspect');
  const aspectOptions = (aspectSpec?.options ?? ['16:9', '9:16', '1:1']).map(String);
  const aspectValue = aspectOptions.includes(format.aspectRatio) ? format.aspectRatio : (aspectOptions[0] as string);

  const resolutionSpec = model?.params.find((param) => param.name === 'resolution');
  const resolutionOptions = (resolutionSpec?.options ?? (kind === 'video' ? ['480p', '720p'] : ['768', '1024'])).map(String);
  const resolutionValue = resolutionOptions.includes(format.resolution) ? format.resolution : (resolutionOptions[0] as string);

  const durationSpec = model?.params.find((param) => param.name === 'durationSec');
  const minDuration = durationSpec?.min ?? 2;
  const maxDuration = durationSpec?.max ?? 10;
  const durationValue = Math.min(maxDuration, Math.max(minDuration, Math.round(format.durationSec)));

  return (
    <div className="space-y-4">
      <div>
        <div className="mb-1.5 text-xs font-medium text-muted">Proporção</div>
        <AspectRatioPicker options={aspectOptions} value={aspectValue} onChange={(value) => onChange({ aspectRatio: value })} />
      </div>

      <div>
        <div className="mb-1.5 text-xs font-medium text-muted">Qualidade</div>
        <SegmentedControl
          ariaLabel="Qualidade"
          value={resolutionValue}
          onChange={(value) => onChange({ resolution: value })}
          options={resolutionOptions.map((option) => ({ value: option, label: resolutionSpec?.labels?.[option] ?? option }))}
        />
      </div>

      {kind === 'video' && durationSpec ? (
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label htmlFor="duration-slider" className="text-xs font-medium text-muted">
              Duração
            </label>
            <span className="font-mono text-sm font-semibold text-ink">{durationValue} s</span>
          </div>
          <input
            id="duration-slider"
            type="range"
            min={minDuration}
            max={maxDuration}
            step={1}
            value={durationValue}
            onChange={(event) => onChange({ durationSec: Number(event.target.value) })}
            className="w-full"
            aria-valuetext={`${durationValue} segundos`}
          />
          <div className="mt-1 flex justify-between font-mono text-[10px] text-faint">
            <span>{minDuration} s</span>
            <span>{maxDuration} s</span>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default FormatStep;
