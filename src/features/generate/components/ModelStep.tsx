import { Link } from 'react-router-dom';
import { Cpu, ImageOff, Info, Star } from 'lucide-react';
import type { CatalogModel } from '../../../types/catalog.ts';
import { Badge } from '../../../components/ui/Badge.tsx';
import { Skeleton } from '../../../components/ui/Skeleton.tsx';
import { Button } from '../../../components/ui/Button.tsx';
import { cn } from '../../../utils/cn.ts';
import { formatEta } from '../../../utils/format.ts';

export function ModelStep({
  models,
  loading,
  error,
  selectedId,
  onSelect,
  onRetry,
  onDetails,
}: {
  models: CatalogModel[];
  loading: boolean;
  error: string | null;
  selectedId: string | null;
  onSelect: (model: CatalogModel) => void;
  onRetry: () => void;
  onDetails: (model: CatalogModel) => void;
}) {
  if (loading) {
    return (
      <div className="space-y-2">
        <Skeleton className="h-[76px] w-full rounded-xl" />
        <Skeleton className="h-[76px] w-full rounded-xl" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-danger/30 bg-danger-soft p-3 text-xs text-danger">
        <p className="font-medium">Não foi possível carregar o catálogo de modelos.</p>
        <p className="mt-0.5 opacity-90">{error}</p>
        <Button size="sm" variant="secondary" className="mt-2.5" onClick={onRetry}>
          Tentar novamente
        </Button>
      </div>
    );
  }

  if (models.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-line p-4 text-center text-xs text-muted">
        Nenhum modelo disponível para este tipo. Verifique a pasta <code className="font-mono">catalog/models</code> da API.
      </div>
    );
  }

  return (
    <div className="space-y-2" role="radiogroup" aria-label="Modelo">
      {models.map((model) => {
        const selected = model.id === selectedId;
        return (
          <div
            key={model.id}
            className={cn(
              'rounded-xl border p-3 transition-colors',
              selected ? 'border-primary bg-primary-soft/60' : 'border-line bg-surface-2/60',
              !model.available && 'opacity-75',
            )}
          >
            <div className="flex items-start gap-3">
              <button
                type="button"
                role="radio"
                aria-checked={selected}
                aria-disabled={!model.available}
                disabled={!model.available}
                onClick={() => onSelect(model)}
                className={cn(
                  'flex min-w-0 flex-1 items-start gap-3 text-left',
                  !model.available && 'cursor-not-allowed',
                )}
              >
                <span
                  className={cn(
                    'mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border-2',
                    selected ? 'border-primary' : 'border-line-strong',
                  )}
                  aria-hidden="true"
                >
                  {selected ? <span className="size-2 rounded-full bg-primary" /> : null}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span className="text-sm font-semibold text-ink">{model.name}</span>
                    {model.recommended && model.available ? (
                      <Badge tone="primary">
                        <Star className="size-3" aria-hidden="true" /> Recomendado
                      </Badge>
                    ) : null}
                    {model.isMock ? <Badge tone="warning">Simulado</Badge> : null}
                    {model.unfiltered ? <Badge tone="warning">Sem filtro · 18+</Badge> : null}
                    {!model.available ? (
                      <Badge tone="danger">
                        <ImageOff className="size-3" aria-hidden="true" /> Indisponível
                      </Badge>
                    ) : null}
                  </span>
                  <span className="mt-1 block text-xs leading-relaxed text-muted">{model.description}</span>
                  <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-faint">
                    <span className="inline-flex items-center gap-1">
                      <Cpu className="size-3" aria-hidden="true" />
                      {model.minVramGb > 0 ? `VRAM mín. ${model.minVramGb} GB` : 'Não precisa de GPU'}
                    </span>
                    {model.available && model.etaHint !== null ? <span>~{formatEta(model.etaHint)} por take</span> : null}
                  </span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => onDetails(model)}
                className="shrink-0 rounded-lg p-1.5 text-faint transition-colors hover:bg-surface-3 hover:text-ink"
                aria-label={`Ver detalhes de ${model.name}`}
                title="Ver detalhes"
              >
                <Info className="size-4" aria-hidden="true" />
              </button>
            </div>

            {!model.available ? (
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-danger/20 bg-danger-soft/60 px-2.5 py-1.5 text-[11px] text-danger">
                <span>{model.unavailableMessage ?? 'Modelo indisponível no motor atual.'}</span>
                <Link to="/engine" className="font-semibold underline-offset-2 hover:underline">
                  Abrir Motor
                </Link>
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

export default ModelStep;
