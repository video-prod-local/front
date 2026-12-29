import { useRef, useState } from 'react';
import type { DragEvent, FormEvent, KeyboardEvent } from 'react';
import { Check, Film, Globe, ImagePlus, Link2, Loader2, RefreshCw, Sparkles, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { useEngineStatus } from '../../../hooks/useEngineStatus.ts';
import { assetApi } from '../../../services/assetApi.ts';
import { referenceApi } from '../../../services/referenceApi.ts';
import { toApiError } from '../../../services/apiClient.ts';
import { useGenerationDraft } from '../../../stores/generationDraftStore.ts';
import type { DraftReference } from '../../../stores/generationDraftStore.ts';
import { Button } from '../../../components/ui/Button.tsx';
import { Progress } from '../../../components/ui/Progress.tsx';
import { cn } from '../../../utils/cn.ts';
import { truncate } from '../../../utils/format.ts';

const ACCEPTED_ATTR = 'image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm,video/quicktime,video/x-matroska,video/x-msvideo';

const KIND_LABEL: Record<DraftReference['kind'], string> = {
  image: 'Imagem',
  video: 'Vídeo',
  link: 'Link',
};

function ReferenceThumb({ reference }: { reference: DraftReference }) {
  if (reference.thumbnailUrl && reference.kind !== 'video') {
    return (
      <img
        src={reference.thumbnailUrl}
        alt={reference.title}
        className="h-14 w-20 shrink-0 rounded-lg border border-line bg-surface-3 object-cover"
        loading="lazy"
      />
    );
  }
  if (reference.kind === 'video' && reference.url) {
    return (
      <div className="relative h-14 w-20 shrink-0 overflow-hidden rounded-lg border border-line bg-surface-3">
        <video src={reference.url} muted preload="metadata" className="h-full w-full object-cover" />
        <span className="absolute inset-0 flex items-center justify-center bg-black/35 text-white">
          <Film className="size-4" aria-hidden="true" />
        </span>
      </div>
    );
  }
  return (
    <div className="flex h-14 w-20 shrink-0 items-center justify-center rounded-lg border border-line bg-surface-3 text-muted">
      <Globe className="size-5" aria-hidden="true" />
    </div>
  );
}

/**
 * Referências extras do passo 4: aceita imagens, vídeos e links. Um VLM local
 * pequeno (carregado só durante a análise e descarregado em seguida) descreve
 * cada referência; a descrição entra no prompt do take quando "No prompt" está
 * marcado.
 */
export function ReferenceBag() {
  const draft = useGenerationDraft();
  const engineQuery = useEngineStatus();
  const maxImageMb = engineQuery.data?.limits.uploadMaxImageMb ?? 10;
  const maxVideoMb = engineQuery.data?.limits.uploadMaxVideoMb ?? 120;
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);
  const [analyzingId, setAnalyzingId] = useState<string | null>(null);
  const [linkBusy, setLinkBusy] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [error, setError] = useState<string | null>(null);

  const references = draft.references;
  const included = references.filter((item) => item.include && item.description.trim() !== '');
  const includedChars = included.reduce((sum, item) => sum + item.description.length + item.title.length + 4, 0);

  const analyzeAsset = async (assetId: string, force: boolean) => {
    setAnalyzingId(assetId);
    try {
      const result = await referenceApi.analyze({ assetId, ...(force ? { force: true } : {}) });
      const description = result.reference.analysis?.text ?? '';
      draft.updateReference(assetId, {
        description,
        analyzed: Boolean(result.reference.analysis),
        warning: result.warning,
      });
      if (result.warning) toast.warning(result.warning);
      else toast.success(force ? 'Referência reanalisada.' : 'Referência analisada — descrição incluída no prompt.');
    } catch (analyzeError) {
      toast.error(toApiError(analyzeError).message);
    } finally {
      setAnalyzingId(null);
    }
  };

  const handleFile = async (file: File) => {
    setError(null);
    const isImage = file.type.startsWith('image/');
    const isVideo = file.type.startsWith('video/');
    if (!isImage && !isVideo) {
      setError('Formato não suportado. Use imagem (PNG, JPG, WEBP, GIF) ou vídeo (MP4, WEBM, MOV).');
      return;
    }
    const maxMb = isImage ? maxImageMb : maxVideoMb;
    if (file.size > maxMb * 1024 * 1024) {
      setError(`Arquivo muito grande (${(file.size / (1024 * 1024)).toFixed(1)} MB). O limite é ${maxMb} MB.`);
      return;
    }
    setUploading(true);
    setUploadPct(0);
    try {
      const asset = await assetApi.upload(file, setUploadPct);
      const reference: DraftReference = {
        id: asset.assetId,
        source: 'asset',
        kind: isVideo ? 'video' : 'image',
        title: asset.originalName ?? (isVideo ? 'Vídeo de referência' : 'Imagem de referência'),
        url: asset.url,
        thumbnailUrl: isVideo ? null : asset.url,
        description: '',
        include: true,
        analyzed: false,
      };
      draft.addReference(reference);
      // Analisa automaticamente em seguida (o VLM é carregado só para a análise e descarregado).
      void analyzeAsset(asset.assetId, false);
    } catch (uploadError) {
      setError(toApiError(uploadError).message);
    } finally {
      setUploading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragOver(false);
    const file = event.dataTransfer.files?.[0];
    if (file) void handleFile(file);
  };

  const openFileDialog = () => inputRef.current?.click();

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openFileDialog();
    }
  };

  const addLink = async (event: FormEvent) => {
    event.preventDefault();
    const url = linkUrl.trim();
    if (!url) return;
    setError(null);
    setLinkBusy(true);
    try {
      const result = await referenceApi.analyze({ url });
      const reference: DraftReference = {
        id: result.reference.id,
        source: 'link',
        kind: 'link',
        title: result.reference.title,
        url: result.reference.url,
        thumbnailUrl: result.reference.thumbnailUrl,
        description: result.reference.analysis?.text ?? '',
        include: true,
        analyzed: Boolean(result.reference.analysis),
        warning: result.warning,
      };
      draft.addReference(reference);
      setLinkUrl('');
      if (result.warning) toast.warning(result.warning);
      else toast.success('Link analisado — descrição incluída no prompt.');
    } catch (linkError) {
      toast.error(toApiError(linkError).message);
    } finally {
      setLinkBusy(false);
    }
  };

  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-2/30 p-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-xs font-semibold text-ink">Referências extras — imagens, vídeos ou links</h3>
          <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
            Solte qualquer imagem ou vídeo, ou cole um link. O modelo de visão local descreve cada referência (é carregado só durante a análise e descarregado
            em seguida) e a descrição entra no prompt do take.
          </p>
        </div>
      </div>

      <div className="grid gap-2 md:grid-cols-2">
        <div>
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPTED_ATTR}
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file) void handleFile(file);
            }}
          />
          <div
            role="button"
            tabIndex={0}
            aria-label="Adicionar imagem ou vídeo como referência: arrastar, soltar ou clicar"
            onClick={openFileDialog}
            onKeyDown={onKeyDown}
            onDragOver={(event) => {
              event.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={onDrop}
            className={cn(
              'flex h-full min-h-[92px] cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed px-3 py-3 text-center transition-colors',
              dragOver ? 'border-primary bg-primary-soft' : 'border-line-strong bg-surface-2/50 hover:border-primary/70 hover:bg-surface-2',
              uploading && 'pointer-events-none opacity-80',
            )}
          >
            {uploading ? (
              <div className="w-full max-w-[220px] space-y-2">
                <div className="flex items-center justify-center gap-2 text-xs text-muted">
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Enviando… {uploadPct}%
                </div>
                <Progress value={uploadPct} size="sm" />
              </div>
            ) : (
              <>
                <span className="flex items-center gap-2 text-muted">
                  {dragOver ? <ImagePlus className="size-5 text-primary" aria-hidden="true" /> : <Upload className="size-5" aria-hidden="true" />}
                </span>
                <span className="text-xs font-medium text-ink">Arraste, solte ou clique para escolher</span>
                <span className="text-[11px] text-faint">
                  Imagens até {maxImageMb} MB · vídeos até {maxVideoMb} MB
                </span>
              </>
            )}
          </div>
        </div>

        <form onSubmit={addLink} className="flex h-full min-h-[92px] flex-col justify-center gap-1.5 rounded-xl border border-dashed border-line-strong bg-surface-2/50 px-3 py-3">
          <label htmlFor="reference-link-url" className="flex items-center gap-1.5 text-[11px] font-medium text-muted">
            <Link2 className="size-3.5" aria-hidden="true" /> Link (página, artigo, YouTube…)
          </label>
          <div className="flex gap-1.5">
            <input
              id="reference-link-url"
              type="url"
              value={linkUrl}
              onChange={(event) => setLinkUrl(event.target.value)}
              placeholder="https://..."
              disabled={linkBusy}
              className="h-9 min-w-0 flex-1 rounded-lg border border-line-strong bg-surface-2 px-2.5 text-xs text-ink placeholder:text-faint focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
            <Button type="submit" size="sm" loading={linkBusy} disabled={!linkUrl.trim()} title="Buscar título/descrição/imagem do link e analisar com o modelo de visão local">
              {linkBusy ? <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> : <Sparkles className="size-3.5" aria-hidden="true" />} Analisar
            </Button>
          </div>
          <p className="text-[11px] leading-snug text-faint">
            Busca título, descrição e imagem de capa da página. Endereços locais/privados são bloqueados por segurança.
          </p>
        </form>
      </div>

      {error ? (
        <p className="text-[11px] text-danger" role="alert">
          {error}
        </p>
      ) : null}

      {references.length > 0 ? (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-faint">
            <span>
              {references.length} referência{references.length === 1 ? '' : 's'} · {included.length} no prompt
              {included.length > 0 ? ` (~${includedChars} caracteres)` : ''}
            </span>
            <span>O limite de caracteres do modelo é respeitado no envio (a API resume ou ignora com aviso).</span>
          </div>

          <ul className="space-y-2">
            {references.map((reference) => {
              const busy = analyzingId === reference.id;
              return (
                <li key={reference.id} className="flex gap-2.5 rounded-xl border border-line bg-surface-2/70 p-2">
                  <ReferenceThumb reference={reference} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="max-w-full truncate text-xs font-medium text-ink" title={reference.title}>
                        {truncate(reference.title, 70)}
                      </span>
                      <span className="rounded-md border border-line bg-surface px-1.5 py-0.5 text-[10px] font-medium text-muted">{KIND_LABEL[reference.kind]}</span>
                      {reference.analyzed ? (
                        <span className="rounded-md bg-success/15 px-1.5 py-0.5 text-[10px] font-medium text-success">Analisada</span>
                      ) : busy ? (
                        <span className="rounded-md bg-accent-soft px-1.5 py-0.5 text-[10px] font-medium text-accent">Analisando…</span>
                      ) : (
                        <span className="rounded-md bg-surface-3 px-1.5 py-0.5 text-[10px] font-medium text-faint">Sem análise</span>
                      )}
                    </div>
                    {busy ? (
                      <p className="mt-1 flex items-center gap-1.5 text-[11px] text-muted">
                        <Loader2 className="size-3 animate-spin" aria-hidden="true" /> Carregando o modelo de visão só para esta análise… (ele é descarregado ao final)
                      </p>
                    ) : reference.description ? (
                      <p className="mt-1 text-[11px] leading-relaxed text-muted">{reference.description}</p>
                    ) : (
                      <p className="mt-1 text-[11px] text-faint">
                        Sem descrição ainda — clique em “Analisar” (precisa do SmolVLM instalado no Motor → Explorador).
                      </p>
                    )}
                    {reference.warning ? <p className="mt-1 text-[11px] leading-snug text-warning">{reference.warning}</p> : null}
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => draft.updateReference(reference.id, { include: !reference.include })}
                        aria-pressed={reference.include}
                        className={cn(
                          'inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors',
                          reference.include
                            ? 'border-primary/40 bg-primary-soft text-primary'
                            : 'border-line bg-surface text-muted hover:border-line-strong hover:text-ink',
                        )}
                        title="Incluir a descrição desta referência no prompt do take"
                      >
                        <Check className={cn('size-3', !reference.include && 'opacity-30')} aria-hidden="true" />
                        No prompt
                      </button>
                      {reference.source === 'asset' ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          loading={busy}
                          disabled={Boolean(analyzingId)}
                          onClick={() => void analyzeAsset(reference.id, reference.analyzed)}
                          title={reference.analyzed ? 'Analisar de novo com o modelo de visão local' : 'Analisar com o modelo de visão local'}
                        >
                          {reference.analyzed ? <RefreshCw className="size-3" aria-hidden="true" /> : <Sparkles className="size-3" aria-hidden="true" />}
                          {reference.analyzed ? 'Reanalisar' : 'Analisar'}
                        </Button>
                      ) : null}
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => draft.removeReference(reference.id)}
                        className="text-danger hover:text-danger"
                        title="Remover referência do rascunho"
                      >
                        <Trash2 className="size-3" aria-hidden="true" /> Remover
                      </Button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

export default ReferenceBag;
