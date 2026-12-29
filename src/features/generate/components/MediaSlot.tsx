import { useRef, useState } from 'react';
import type { ClipboardEvent, DragEvent, KeyboardEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ImagePlus, Images, Loader2, RefreshCw, Trash2, Upload } from 'lucide-react';
import type { MediaSlotSpec } from '../../../types/catalog.ts';
import type { AssetView } from '../../../types/asset.ts';
import { assetApi } from '../../../services/assetApi.ts';
import { toApiError } from '../../../services/apiClient.ts';
import { Button } from '../../../components/ui/Button.tsx';
import { Modal } from '../../../components/ui/Modal.tsx';
import { Progress } from '../../../components/ui/Progress.tsx';
import { cn } from '../../../utils/cn.ts';
import { truncate } from '../../../utils/format.ts';

const ACCEPTED = ['image/png', 'image/jpeg', 'image/webp'];

export function MediaSlot({
  slot,
  assetId,
  onPick,
  onClear,
  maxMb,
  compact = false,
}: {
  slot: MediaSlotSpec;
  assetId: string | null;
  onPick: (assetId: string, asset: AssetView) => void;
  onClear: () => void;
  maxMb: number;
  compact?: boolean;
}) {
  const queryClient = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  const assetQuery = useQuery({
    queryKey: ['asset', assetId],
    queryFn: () => assetApi.get(assetId as string),
    enabled: Boolean(assetId),
    staleTime: 5 * 60_000,
    retry: 0,
  });
  const asset = assetId ? (assetQuery.data ?? null) : null;

  const libraryQuery = useQuery({
    queryKey: ['assets', 'picker'],
    queryFn: () => assetApi.list({ type: 'image', limit: 24 }),
    enabled: pickerOpen,
  });

  const pick = (pickedId: string, pickedAsset: AssetView) => {
    queryClient.setQueryData(['asset', pickedId], pickedAsset);
    onPick(pickedId, pickedAsset);
  };

  const handleFile = async (file: File) => {
    setError(null);
    if (!ACCEPTED.includes(file.type)) {
      setError('Formato não suportado. Use PNG, JPG ou WEBP.');
      return;
    }
    if (file.size > maxMb * 1024 * 1024) {
      setError(`Arquivo muito grande. O limite é ${maxMb} MB.`);
      return;
    }
    setUploading(true);
    setUploadProgress(0);
    try {
      const uploaded = await assetApi.upload(file, setUploadProgress);
      pick(uploaded.assetId, uploaded);
    } catch (uploadError) {
      setError(toApiError(uploadError).message);
    } finally {
      setUploading(false);
    }
  };

  const onPaste = (event: ClipboardEvent<HTMLDivElement>) => {
    const file = Array.from(event.clipboardData.files).find((item) => item.type.startsWith('image/'));
    if (file) {
      event.preventDefault();
      void handleFile(file);
    }
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragOver(false);
    const file = event.dataTransfer.files?.[0];
    if (file) void handleFile(file);
  };

  const openFileDialog = () => inputRef.current?.click();

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!assetId && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      openFileDialog();
    }
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-ink">
          {slot.label}
          {slot.required ? (
            <span className="ml-1.5 text-[10px] font-semibold uppercase tracking-wide text-warning">obrigatório</span>
          ) : (
            <span className="ml-1.5 text-[10px] text-faint">opcional</span>
          )}
        </span>
        {assetId ? (
          <div className="flex items-center gap-1">
            <Button size="sm" variant="ghost" onClick={openFileDialog} title="Trocar imagem">
              <RefreshCw className="size-3.5" aria-hidden="true" /> Trocar
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setPickerOpen(true)} title="Escolher da biblioteca">
              <Images className="size-3.5" aria-hidden="true" /> Biblioteca
            </Button>
            <Button size="sm" variant="ghost" onClick={onClear} title="Remover imagem" className="text-danger hover:text-danger">
              <Trash2 className="size-3.5" aria-hidden="true" /> Remover
            </Button>
          </div>
        ) : null}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) void handleFile(file);
        }}
      />

      {assetId ? (
        <div className={cn('flex items-center gap-3 rounded-xl border border-line bg-surface-2 p-2', compact && 'p-1.5')}>
          {asset ? (
            <>
              <img
                src={asset.url}
                alt={`${slot.label}: ${asset.originalName ?? 'imagem de referência'}`}
                className="size-16 rounded-lg border border-line object-cover"
              />
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-medium text-ink">{asset.originalName ?? 'Imagem da biblioteca'}</div>
                <div className="mt-0.5 text-[11px] text-faint">
                  {asset.mime.replace('image/', '').toUpperCase()} · {(asset.bytes / 1024).toFixed(0)} KB
                </div>
              </div>
            </>
          ) : assetQuery.isError ? (
            <div className="flex flex-1 items-center justify-between gap-2 px-1 text-[11px] text-warning">
              Referência não encontrada (pode ter sido removida).
              <Button size="sm" variant="ghost" onClick={onClear}>
                Remover
              </Button>
            </div>
          ) : (
            <div className="flex h-16 flex-1 items-center gap-2 px-2 text-[11px] text-muted">
              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> Carregando referência…
            </div>
          )}
        </div>
      ) : (
        <div
          role="button"
          tabIndex={0}
          aria-label={`${slot.label}: arrastar, colar com Ctrl+V ou clicar para escolher uma imagem`}
          onClick={openFileDialog}
          onKeyDown={onKeyDown}
          onPaste={onPaste}
          onDragOver={(event) => {
            event.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={onDrop}
          className={cn(
            'flex flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed px-4 text-center transition-colors',
            compact ? 'py-3' : 'py-5',
            dragOver ? 'border-primary bg-primary-soft' : 'border-line-strong bg-surface-2/50 hover:border-primary/70 hover:bg-surface-2',
            uploading && 'pointer-events-none opacity-80',
          )}
        >
          {uploading ? (
            <div className="w-full max-w-[220px] space-y-2">
              <div className="flex items-center justify-center gap-2 text-xs text-muted">
                <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Enviando… {uploadProgress}%
              </div>
              <Progress value={uploadProgress} size="sm" />
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2 text-muted">
                {dragOver ? <ImagePlus className="size-5 text-primary" aria-hidden="true" /> : <Upload className="size-5" aria-hidden="true" />}
              </div>
              <div className="text-xs font-medium text-ink">Arraste, cole (Ctrl+V) ou clique para escolher</div>
              <div className="text-[11px] text-faint">PNG, JPG ou WEBP · até {maxMb} MB</div>
            </>
          )}
        </div>
      )}

      {error ? (
        <p className="text-[11px] text-danger" role="alert">
          {error}
        </p>
      ) : null}

      <Modal open={pickerOpen} onClose={() => setPickerOpen(false)} title="Escolher da biblioteca" description="Imagens e takes já gerados por você." size="lg">
        {libraryQuery.isLoading ? (
          <p className="py-8 text-center text-sm text-muted">Carregando biblioteca…</p>
        ) : libraryQuery.isError ? (
          <p className="py-8 text-center text-sm text-danger">{toApiError(libraryQuery.error).message}</p>
        ) : (libraryQuery.data?.items.length ?? 0) === 0 ? (
          <p className="py-8 text-center text-sm text-muted">Nenhuma imagem na biblioteca ainda.</p>
        ) : (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {libraryQuery.data?.items.map((item) => (
              <button
                key={item.assetId}
                type="button"
                onClick={() => {
                  pick(item.assetId, item);
                  setPickerOpen(false);
                }}
                className="group overflow-hidden rounded-xl border border-line bg-surface-2 text-left transition-colors hover:border-primary"
              >
                <img src={item.url} alt={item.originalName ?? truncate(String(item.meta.prompt ?? 'Imagem'), 40)} className="aspect-video w-full object-cover" />
                <div className="truncate px-2 py-1.5 text-[11px] text-muted">{item.originalName ?? truncate(String(item.meta.prompt ?? 'Take'), 32)}</div>
              </button>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}

export default MediaSlot;
