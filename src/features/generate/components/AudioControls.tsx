import { Mic2 } from 'lucide-react';
import type { ParamSpec } from '../../../types/catalog.ts';
import { EMOTION_FALLBACK_LABELS, VOICE_FALLBACK_LABELS, effectiveAudioValue } from '../../../utils/audio.ts';

// Controles de personalização da narração (voz, emoção e prosódia) para modelos de áudio.
// Os campos vêm do catálogo (params do modelo); nada é fixo em código além dos nomes/rótulos de reserva.
export function AudioControls({
  specs,
  values,
  onChange,
  header,
  hint,
}: {
  specs: ParamSpec[];
  values: Record<string, string>;
  onChange: (name: string, value: string) => void;
  header?: string | undefined;
  hint?: string | undefined;
}) {
  if (specs.length === 0) return null;

  return (
    <div className="rounded-xl border border-line bg-surface-2/40 p-3.5">
      {header ? (
        <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-ink">
          <Mic2 className="size-4 text-primary" aria-hidden="true" />
          {header}
        </div>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2">
        {specs.map((spec) => {
          const value = effectiveAudioValue(spec, values);
          const inputId = `audio-${spec.name}`;
          if (spec.type === 'enum') {
            const options = (spec.options ?? []).map(String);
            const fallbackLabels = spec.name === 'voice' ? VOICE_FALLBACK_LABELS : spec.name === 'emotion' ? EMOTION_FALLBACK_LABELS : {};
            return (
              <div key={spec.name}>
                <label htmlFor={inputId} className="mb-1 block text-xs font-medium text-muted">
                  {spec.label}
                </label>
                <select
                  id={inputId}
                  value={value}
                  onChange={(event) => onChange(spec.name, event.target.value)}
                  className="h-9 w-full rounded-lg border border-line-strong bg-surface-2 px-3 text-sm text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
                >
                  {options.map((option) => (
                    <option key={option} value={option}>
                      {spec.labels?.[option] ?? fallbackLabels[option] ?? option}
                    </option>
                  ))}
                </select>
                {spec.description ? <p className="mt-1 text-[11px] text-faint">{spec.description}</p> : null}
              </div>
            );
          }
          const min = spec.min ?? 0;
          const max = spec.max ?? 100;
          const step = spec.step ?? (spec.type === 'int' ? 1 : 0.1);
          const numericValue = Number(value);
          const safeValue = Number.isFinite(numericValue) ? numericValue : min;
          const display =
            spec.unit === '×'
              ? `${safeValue.toFixed(2)}×`
              : spec.unit
                ? `${safeValue} ${spec.unit}`
                : String(safeValue);
          return (
            <div key={spec.name}>
              <div className="mb-1 flex items-center justify-between gap-2">
                <label htmlFor={inputId} className="text-xs font-medium text-muted">
                  {spec.label}
                </label>
                <span className="font-mono text-xs font-semibold text-ink">{display}</span>
              </div>
              <input
                id={inputId}
                type="range"
                min={min}
                max={max}
                step={step}
                value={safeValue}
                onChange={(event) => onChange(spec.name, event.target.value)}
                className="w-full"
                aria-valuetext={display}
              />
              <div className="mt-0.5 flex justify-between font-mono text-[10px] text-faint">
                <span>{min}</span>
                <span>{max}</span>
              </div>
            </div>
          );
        })}
      </div>
      {hint ? <p className="mt-3 text-[11px] text-faint">{hint}</p> : null}
    </div>
  );
}

export default AudioControls;
