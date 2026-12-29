import type { CatalogModel, GenerationKind } from '../../../types/catalog.ts';
import type { DraftFormat } from '../../../stores/generationDraftStore.ts';
import { AspectRatioPicker } from '../../../components/ui/AspectRatioPicker.tsx';
import { SegmentedControl } from '../../../components/ui/SegmentedControl.tsx';
import { cn } from '../../../utils/cn.ts';
import { even8, IMAGE_MAX_SIDE, IMAGE_MIN_SIDE, IMAGE_STEP, suggestedImageDims } from '../../../utils/imageDims.ts';

const DIM_PRESETS: Array<{ label: string; width: number; height: number }> = [
  { label: '512×512', width: 512, height: 512 },
  { label: '512×768 (retrato)', width: 512, height: 768 },
  { label: '768×512 (paisagem)', width: 768, height: 512 },
  { label: '768×768', width: 768, height: 768 },
  { label: '1024×1024', width: 1024, height: 1024 },
  { label: '1280×720 (HD)', width: 1280, height: 720 },
];

function DimInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] text-muted">{label}</span>
      <input
        type="number"
        min={IMAGE_MIN_SIDE}
        max={IMAGE_MAX_SIDE}
        step={IMAGE_STEP}
        value={value}
        onChange={(event) => onChange(Number(event.target.value) || 0)}
        onBlur={(event) => {
          const raw = Number(event.target.value);
          onChange(Number.isFinite(raw) && raw > 0 ? even8(raw) : IMAGE_MIN_SIDE);
        }}
        className="h-9 w-28 rounded-lg border border-line-strong bg-surface-2 px-2.5 font-mono text-xs text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
      />
    </label>
  );
}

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

  const customDims =
    kind === 'image' && typeof format.width === 'number' && typeof format.height === 'number' && format.width > 0 && format.height > 0;
  const customWidth = customDims ? (format.width as number) : 512;
  const customHeight = customDims ? (format.height as number) : 512;

  return (
    <div className="space-y-4">
      {kind === 'image' ? (
        <div className="rounded-xl border border-line bg-surface-2/40 p-3">
          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-ink">
            <input
              type="checkbox"
              checked={customDims}
              onChange={(event) => {
                if (event.target.checked) {
                  const suggested = suggestedImageDims(aspectValue, resolutionValue);
                  onChange({ width: suggested.width, height: suggested.height });
                } else {
                  onChange({ width: null, height: null });
                }
              }}
              className="size-3.5 accent-[var(--color-primary,#818cf8)]"
            />
            Dimensões personalizadas (largura × altura em px)
          </label>
          {customDims ? (
            <div className="mt-2.5 space-y-2">
              <div className="flex flex-wrap items-end gap-2">
                <DimInput label="Largura" value={customWidth} onChange={(value) => onChange({ width: value })} />
                <span className="pb-2 text-sm text-faint">×</span>
                <DimInput label="Altura" value={customHeight} onChange={(value) => onChange({ height: value })} />
                <span className="pb-2 text-[11px] leading-snug text-faint">
                  64–2048 px · múltiplos de {IMAGE_STEP} · a proporção efetiva é largura ÷ altura
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {DIM_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => onChange({ width: preset.width, height: preset.height })}
                    className={cn(
                      'rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors',
                      format.width === preset.width && format.height === preset.height
                        ? 'border-primary bg-primary-soft text-primary'
                        : 'border-line bg-surface text-muted hover:border-line-strong hover:text-ink',
                    )}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <p className="mt-1 text-[11px] leading-snug text-faint">
              Opcional. Sem personalizar, as dimensões vêm da proporção × qualidade (ex.: 16:9 em 512 → 512×288). Com dimensões personalizadas, proporção e qualidade
              acima são ignoradas no cálculo.
            </p>
          )}
        </div>
      ) : null}

      <div className={cn('space-y-4', customDims && 'pointer-events-none opacity-50')} aria-disabled={customDims}>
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
