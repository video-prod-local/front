import { useEffect, useState } from 'react';
import { Progress } from '../../../components/ui/Progress.tsx';
import { formatEta, formatDuration } from '../../../utils/format.ts';

export function ProgressPanel({
  progress,
  estimated,
  message,
  etaSec,
  startedAt,
  previewUrl,
}: {
  progress: number;
  estimated: boolean;
  message: string;
  etaSec: number | null;
  startedAt: string | null;
  previewUrl: string | null;
}) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const startedMs = startedAt ? Date.parse(startedAt) : NaN;
  const elapsedSec = Number.isFinite(startedMs) ? Math.max(0, Math.round((now - startedMs) / 1000)) : null;
  const remainingSec = etaSec !== null && elapsedSec !== null ? Math.max(0, etaSec - elapsedSec) : etaSec;

  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-mono text-2xl font-semibold text-ink">{Math.round(progress)}%</span>
        <div className="flex items-center gap-1.5 text-[11px] text-muted">
          {estimated ? (
            <span className="rounded-full border border-line bg-surface-2 px-1.5 py-0.5 font-medium" title="Progresso estimado pelo tempo previsto — o ComfyUI ainda não reportou steps reais.">
              estimativa
            </span>
          ) : null}
          {etaSec !== null ? <span>ETA {formatEta(remainingSec)}</span> : null}
          {elapsedSec !== null ? <span className="font-mono text-faint">{formatDuration(elapsedSec)}</span> : null}
        </div>
      </div>
      <Progress value={progress} estimated={estimated} label={message} />
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="text-muted" aria-live="polite">
          {message}
        </span>
        {previewUrl ? (
          <img src={previewUrl} alt="Prévia da geração" className="h-12 w-20 rounded-md border border-line object-cover" />
        ) : null}
      </div>
    </div>
  );
}

export default ProgressPanel;
