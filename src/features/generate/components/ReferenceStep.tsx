import { useEffect, useState } from 'react';
import { ImagePlus } from 'lucide-react';
import type { MediaSlotSpec } from '../../../types/catalog.ts';
import type { AssetView } from '../../../types/asset.ts';
import { MediaSlot } from './MediaSlot.tsx';
import { ReferenceBag } from './ReferenceBag.tsx';

export function ReferenceStep({
  slots,
  optionalSlot,
  media,
  modeLabel,
  maxMb,
  onPick,
  onClear,
}: {
  slots: MediaSlotSpec[];
  optionalSlot: MediaSlotSpec | null;
  media: Record<string, string | null>;
  modeLabel: string | null;
  maxMb: number;
  onPick: (role: string, assetId: string, asset: AssetView) => void;
  onClear: (role: string) => void;
}) {
  const [showOptional, setShowOptional] = useState(false);
  const optionalRole = optionalSlot?.role ?? null;
  const optionalActive = optionalRole ? Boolean(media[optionalRole]) : false;

  useEffect(() => {
    if (slots.length > 0) setShowOptional(false);
  }, [slots.length]);

  useEffect(() => {
    if (!optionalActive) setShowOptional(false);
  }, [optionalActive]);

  if (slots.length > 0) {
    return (
      <div className="space-y-3">
        {modeLabel ? (
          <p className="text-[11px] text-faint">
            Modo detectado: <span className="font-medium text-muted">{modeLabel}</span>
          </p>
        ) : null}
        {slots.map((slot) => (
          <MediaSlot
            key={slot.role}
            slot={slot}
            assetId={media[slot.role] ?? null}
            onPick={(assetId, asset) => onPick(slot.role, assetId, asset)}
            onClear={() => onClear(slot.role)}
            maxMb={maxMb}
          />
        ))}
        <ReferenceBag />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted">
        Só texto — nenhuma imagem é obrigatória neste modo.
        {optionalSlot ? ' Se quiser, adicione uma imagem para guiar a geração ou use as referências extras (imagens, vídeos ou links) abaixo.' : ' Você pode adicionar referências extras (imagens, vídeos ou links) abaixo.'}
      </p>
      {optionalSlot && optionalRole ? (
        optionalActive || showOptional ? (
          <MediaSlot
            slot={{ ...optionalSlot, required: false }}
            assetId={media[optionalRole] ?? null}
            onPick={(assetId, asset) => onPick(optionalRole, assetId, asset)}
            onClear={() => {
              onClear(optionalRole);
              setShowOptional(false);
            }}
            maxMb={maxMb}
            compact
          />
        ) : (
          <button
            type="button"
            onClick={() => setShowOptional(true)}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-line-strong bg-surface-2/40 px-3 py-2.5 text-xs font-medium text-muted transition-colors hover:border-primary/70 hover:text-ink"
          >
            <ImagePlus className="size-4" aria-hidden="true" />
            Adicionar {optionalSlot.label.toLowerCase()} (opcional)
          </button>
        )
      ) : null}
      <ReferenceBag />
    </div>
  );
}

export default ReferenceStep;
