import { useEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  AudioLines,
  Camera,
  Captions,
  Copy,
  Download,
  Film,
  Image as ImageIcon,
  Loader2,
  Plus,
  RefreshCw,
  Scissors,
  Trash2,
  Type as TypeIcon,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import type { EditorClip, EditorClipInput, EditorFontSize, EditorTextPosition, EditorTransition, EditorUpdatePayload } from '../../../types/editor.ts';
import type { AssetView } from '../../../types/asset.ts';
import { editorApi } from '../../../services/editorApi.ts';
import { assetApi } from '../../../services/assetApi.ts';
import { toApiError } from '../../../services/apiClient.ts';
import { useEngineStatus } from '../../../hooks/useEngineStatus.ts';
import { useGenerationDraft } from '../../../stores/generationDraftStore.ts';
import { Badge } from '../../../components/ui/Badge.tsx';
import { Button } from '../../../components/ui/Button.tsx';
import { Card, CardHeader } from '../../../components/ui/Card.tsx';
import { Progress } from '../../../components/ui/Progress.tsx';
import { Skeleton } from '../../../components/ui/Skeleton.tsx';
import { cn } from '../../../utils/cn.ts';
import { countSrtCues, splitClipInTwo } from '../../../utils/editor.ts';
import { truncate } from '../../../utils/format.ts';

const FIELD_CLASS =
  'h-8 w-full rounded-lg border border-line-strong bg-surface-2 px-2 text-xs text-ink placeholder:text-faint focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30';

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function clipEnd(clip: Pick<EditorClip, 'startSec' | 'durationSec'>): number {
  return round3(Math.max(0, clip.startSec) + Math.max(0, clip.durationSec));
}

function fmtSec(value: number): string {
  return `${round3(value).toFixed(2).replace(/\.?0+$/, '') || '0'}s`;
}

function newId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return `c-${Date.now()}-${Math.floor(Math.random() * 1e9)}`;
}

function toInput(clips: EditorClip[]): EditorClipInput[] {
  return clips.map((clip) => ({
    clipId: clip.clipId,
    track: clip.track,
    kind: clip.kind,
    assetId: clip.assetId,
    startSec: clip.startSec,
    trimStartSec: clip.trimStartSec,
    durationSec: clip.durationSec,
    volume: clip.volume,
    speed: clip.speed,
    text: clip.text,
    fontSize: clip.fontSize,
    position: clip.position,
    name: clip.name,
  }));
}

function trackEnd(clips: EditorClip[], track: EditorClip['track']): number {
  return round3(clips.filter((clip) => clip.track === track).reduce((max, clip) => Math.max(max, clipEnd(clip)), 0));
}

function NumberField({
  label,
  value,
  min,
  max,
  step = 0.25,
  onCommit,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onCommit: (value: number) => void;
}) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  const commit = () => {
    const parsed = Number(text.replace(',', '.'));
    if (!Number.isFinite(parsed)) {
      setText(String(value));
      return;
    }
    const clamped = round3(Math.min(max, Math.max(min, parsed)));
    setText(String(clamped));
    if (clamped !== value) onCommit(clamped);
  };
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] font-medium text-muted">{label}</span>
      <input
        type="number"
        inputMode="decimal"
        min={min}
        max={max}
        step={step}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === 'Enter') (event.target as HTMLInputElement).blur();
        }}
        className={cn(FIELD_CLASS, 'font-mono')}
      />
    </label>
  );
}

function TextField({
  label,
  value,
  multiline = false,
  maxLength,
  placeholder,
  onCommit,
}: {
  label: string;
  value: string;
  multiline?: boolean;
  maxLength?: number;
  placeholder?: string;
  onCommit: (value: string) => void;
}) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  const commit = () => {
    const next = text.trim();
    if (next !== value && (next !== '' || multiline === false)) onCommit(next);
  };
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] font-medium text-muted">{label}</span>
      {multiline ? (
        <textarea
          value={text}
          rows={2}
          maxLength={maxLength}
          placeholder={placeholder}
          onChange={(event) => setText(event.target.value)}
          onBlur={commit}
          className="w-full resize-y rounded-lg border border-line-strong bg-surface-2 px-2.5 py-2 text-xs text-ink placeholder:text-faint focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
        />
      ) : (
        <input
          value={text}
          maxLength={maxLength}
          placeholder={placeholder}
          onChange={(event) => setText(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === 'Enter') (event.target as HTMLInputElement).blur();
          }}
          className={FIELD_CLASS}
        />
      )}
    </label>
  );
}

function RangeField({ label, value, min, max, step, onCommit }: { label: string; value: number; min: number; max: number; step: number; onCommit: (value: number) => void }) {
  const [local, setLocal] = useState(value);
  useEffect(() => setLocal(value), [value]);
  const commit = () => {
    const rounded = round3(local);
    if (rounded !== value) onCommit(rounded);
  };
  return (
    <label className="block">
      <span className="mb-1 flex items-center justify-between text-[11px] font-medium text-muted">
        <span>{label}</span>
        <span className="font-mono text-ink">{round3(local).toFixed(2)}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={local}
        onChange={(event) => setLocal(Number(event.target.value))}
        onPointerUp={commit}
        onKeyUp={commit}
        onBlur={commit}
        className="h-8 w-full accent-[var(--color-primary,#818cf8)]"
      />
    </label>
  );
}

function clipColors(clip: EditorClip): string {
  if (clip.track === 'audio') return 'border-success/60 bg-surface-3 text-ink';
  if (clip.kind === 'text') return 'border-warning/60 bg-warning-soft text-ink';
  if (clip.kind === 'image') return 'border-info/60 bg-surface-3 text-ink';
  return 'border-primary/70 bg-primary-soft text-ink';
}

function TrackRow({
  label,
  icon,
  track,
  clips,
  span,
  selectedId,
  onSelect,
  onMove,
}: {
  label: string;
  icon: ReactNode;
  track: EditorClip['track'];
  clips: EditorClip[];
  span: number;
  selectedId: string | null;
  onSelect: (clipId: string) => void;
  onMove: (clipId: string, startSec: number) => void;
}) {
  const laneRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ clipId: string; startX: number; origStart: number; moved: boolean } | null>(null);
  const [drag, setDrag] = useState<{ clipId: string; startSec: number } | null>(null);
  const items = clips.filter((clip) => clip.track === track).sort((a, b) => a.startSec - b.startSec);

  const startForClientX = (clientX: number, info: { startX: number; origStart: number }): number => {
    const lane = laneRef.current;
    const width = lane?.clientWidth ?? 1;
    const pxPerSec = width / Math.max(0.1, span);
    const raw = info.origStart + (clientX - info.startX) / Math.max(0.001, pxPerSec);
    return Math.max(0, Math.round(raw * 4) / 4);
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLButtonElement>, clip: EditorClip) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { clipId: clip.clipId, startX: event.clientX, origStart: clip.startSec, moved: false };
    setDrag({ clipId: clip.clipId, startSec: clip.startSec });
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const info = dragRef.current;
    if (!info) return;
    if (Math.abs(event.clientX - info.startX) > 3) info.moved = true;
    if (!info.moved) return;
    setDrag({ clipId: info.clipId, startSec: startForClientX(event.clientX, info) });
  };

  const finishDrag = (event: ReactPointerEvent<HTMLButtonElement>, cancelled: boolean) => {
    const info = dragRef.current;
    dragRef.current = null;
    setDrag(null);
    if (!info) return;
    if (cancelled || !info.moved) {
      if (!cancelled) onSelect(info.clipId);
      return;
    }
    const next = startForClientX(event.clientX, info);
    if (Math.abs(next - info.origStart) > 0.01) onMove(info.clipId, next);
    else onSelect(info.clipId);
  };

  return (
    <div className="grid grid-cols-[84px_minmax(0,1fr)] items-stretch gap-2">
      <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted">
        {icon}
        {label}
      </div>
      <div ref={laneRef} className="relative h-12 overflow-hidden rounded-lg border border-line bg-surface-2/60">
        {items.length === 0 ? <span className="absolute inset-0 flex items-center justify-center text-[10px] text-faint">vazio</span> : null}
        {items.map((clip) => {
          const currentStart = drag?.clipId === clip.clipId ? drag.startSec : Math.max(0, clip.startSec);
          const left = span > 0 ? (currentStart / span) * 100 : 0;
          const width = span > 0 ? Math.max(2.5, (Math.max(0.1, clip.durationSec) / span) * 100) : 0;
          const dragging = drag?.clipId === clip.clipId;
          const end = round3(currentStart + Math.max(0, clip.durationSec));
          return (
            <button
              key={clip.clipId}
              type="button"
              onPointerDown={(event) => onPointerDown(event, clip)}
              onPointerMove={onPointerMove}
              onPointerUp={(event) => finishDrag(event, false)}
              onPointerCancel={(event) => finishDrag(event, true)}
              style={{ left: `${Math.min(100, left)}%`, width: `${Math.min(100 - Math.min(100, left), width)}%`, touchAction: 'none' }}
              className={cn(
                'absolute top-1 bottom-1 flex cursor-grab touch-none select-none flex-col justify-center overflow-hidden rounded-md border px-1.5 text-left text-[10px] leading-tight transition-shadow active:cursor-grabbing',
                clipColors(clip),
                selectedId === clip.clipId ? 'z-10 ring-2 ring-primary ring-offset-1 ring-offset-canvas' : 'hover:brightness-110',
                dragging && 'z-20 opacity-90 shadow-pop',
              )}
              title={`${clip.name} · ${fmtSec(currentStart)} → ${fmtSec(end)} · arraste para mover no tempo (encaixa em 0,25 s)`}
            >
              <span className="truncate font-semibold">{clip.kind === 'text' ? `“${clip.text}”` : clip.name}</span>
              <span className="truncate opacity-70">
                {fmtSec(clip.durationSec)}
                {clip.kind === 'video' && clip.speed !== 1 ? ` · ${clip.speed}×` : ''}
                {clip.transition === 'fade' ? ' · fade' : ''}
                {clip.kind === 'audio' ? ` · vol ${clip.volume.toFixed(1)}` : ''}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function LibraryThumb({ asset }: { asset: AssetView }) {
  if (asset.mediaKind === 'image') {
    return <img src={asset.url} alt={asset.originalName ?? 'Imagem'} loading="lazy" className="h-11 w-16 shrink-0 rounded-md border border-line bg-surface-3 object-cover" />;
  }
  if (asset.mediaKind === 'video') {
    return (
      <div className="relative h-11 w-16 shrink-0 overflow-hidden rounded-md border border-line bg-surface-3">
        <video src={asset.url} muted preload="metadata" className="h-full w-full object-cover" />
        <span className="absolute inset-0 flex items-center justify-center bg-black/35 text-white">
          <Film className="size-3.5" aria-hidden="true" />
        </span>
      </div>
    );
  }
  return (
    <div className="flex h-11 w-16 shrink-0 items-center justify-center rounded-md border border-line bg-surface-3 text-accent">
      <AudioLines className="size-4" aria-hidden="true" />
    </div>
  );
}

function assetTitle(asset: AssetView): string {
  if (asset.originalName) return asset.originalName;
  const prompt = typeof asset.meta.prompt === 'string' ? asset.meta.prompt : '';
  if (prompt) return truncate(prompt, 48);
  return asset.kind === 'take_video' ? 'Vídeo gerado' : asset.kind === 'take_audio' ? 'Narração' : asset.kind === 'take_image' ? 'Imagem gerada' : 'Asset';
}

export default function EditorWorkspacePage() {
  const { editorProjectId = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const draft = useGenerationDraft();
  const engineQuery = useEngineStatus();
  const audioInputRef = useRef<HTMLInputElement>(null);
  const query = useQuery({
    queryKey: ['editor', editorProjectId],
    queryFn: () => editorApi.get(editorProjectId),
    enabled: Boolean(editorProjectId),
    refetchInterval: (queryState) => (queryState.state.data?.activeJob ? 1000 : false),
  });
  const project = query.data;

  const [clips, setClips] = useState<EditorClip[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [libFilter, setLibFilter] = useState<'visual' | 'audio'>('visual');
  const [uploadingAudio, setUploadingAudio] = useState(false);
  const [subtitleText, setSubtitleText] = useState('');
  const subtitleInputRef = useRef<HTMLInputElement>(null);
  const pendingRef = useRef(false);

  const updateMutation = useMutation({
    mutationFn: (payload: EditorUpdatePayload) => editorApi.update(editorProjectId, payload),
    onSuccess: (updated) => {
      pendingRef.current = false;
      queryClient.setQueryData(['editor', editorProjectId], updated);
      void queryClient.invalidateQueries({ queryKey: ['editor', 'list'] });
      setClips(updated.clips);
    },
    onError: (error) => {
      pendingRef.current = false;
      toast.error(toApiError(error).message);
      void query.refetch();
    },
  });

  useEffect(() => {
    if (!project || pendingRef.current) return;
    setClips(project.clips);
    setSubtitleText(project.subtitles ?? '');
    setSelectedId((current) => (current && project.clips.some((clip) => clip.clipId === current) ? current : null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project?.editorProjectId, project?.version]);

  const saveSubtitles = () => {
    updateMutation.mutate(
      { subtitles: subtitleText },
      { onSuccess: () => toast.success('Legendas salvas — serão gravadas na próxima exportação do vídeo.') },
    );
  };

  const splitSelected = () => {
    if (!selected) return;
    const [left, right] = splitClipInTwo(selected);
    commit(clips.flatMap((clip) => (clip.clipId === selected.clipId ? [left, right] : [clip])));
    setSelectedId(right.clipId);
    toast.success('Clipe dividido em dois na timeline.');
  };

  const exportMutation = useMutation({
    mutationFn: () => editorApi.exportVideo(editorProjectId),
    onSuccess: () => {
      toast.success('Exportação enfileirada — o vídeo aparece aqui quando o ffmpeg terminar.');
      void query.refetch();
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  // Transcreve o áudio da timeline (primeiro clipe de áudio, ou o selecionado) com o Whisper local → SRT.
  const transcribeMutation = useMutation({
    mutationFn: () => {
      const audioSelected = selected && selected.kind === 'audio' && selected.assetId ? selected.clipId : undefined;
      return editorApi.transcribeSubtitles(editorProjectId, audioSelected ? { clipId: audioSelected } : {});
    },
    onSuccess: (result) => {
      setSubtitleText(result.srt);
      void queryClient.invalidateQueries({ queryKey: ['editor', editorProjectId] });
      toast.success(
        `Legendas geradas do áudio (${result.cues} trecho${result.cues === 1 ? '' : 's'}, Whisper local ${result.elapsedSec.toFixed(1)} s) e salvas no projeto.`,
      );
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  // Extrai um frame do clipe (vídeo/imagem) e leva como imagem inicial para o Gerador.
  const frameMutation = useMutation({
    mutationFn: (clipId: string) => editorApi.frame(editorProjectId, { clipId }),
    onSuccess: (asset) => {
      if (draft.kind === 'audio') draft.setKind('video');
      draft.setMediaRole('start_image', asset.assetId);
      void queryClient.invalidateQueries({ queryKey: ['assets'] });
      toast.success('Frame extraído e adicionado como imagem inicial no Gerador.');
      navigate('/generate');
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  const handleAudioUpload = async (file: File) => {
    const maxMb = engineQuery.data?.limits.uploadMaxVideoMb ?? 120;
    if (file.size > maxMb * 1024 * 1024) {
      toast.error(`Arquivo muito grande (${(file.size / (1024 * 1024)).toFixed(1)} MB). O limite é ${maxMb} MB.`);
      return;
    }
    setUploadingAudio(true);
    try {
      const asset = await assetApi.upload(file);
      void queryClient.invalidateQueries({ queryKey: ['assets', 'editor-library'] });
      toast.success(`Áudio “${asset.originalName ?? file.name}” enviado — clique em + para adicionar à trilha.`);
    } catch (error) {
      toast.error(toApiError(error).message);
    } finally {
      setUploadingAudio(false);
    }
  };

  const libraryQuery = useQuery({
    queryKey: ['assets', 'editor-library'],
    queryFn: () => assetApi.list({ limit: 100 }),
    staleTime: 10_000,
  });
  const libraryItems = useMemo(() => {
    const items = (libraryQuery.data?.items ?? []).filter((asset) => !asset.projectId);
    return libFilter === 'audio' ? items.filter((asset) => asset.mediaKind === 'audio') : items.filter((asset) => asset.mediaKind !== 'audio');
  }, [libraryQuery.data, libFilter]);

  const commit = (next: EditorClip[]) => {
    pendingRef.current = true;
    setClips(next);
    updateMutation.mutate({ clips: toInput(next) });
  };

  const patchClip = (clipId: string, patch: Partial<EditorClip>) => {
    commit(clips.map((clip) => (clip.clipId === clipId ? { ...clip, ...patch } : clip)));
  };

  const addFromAsset = (asset: AssetView) => {
    const now = Date.now();
    if (asset.mediaKind === 'audio') {
      const duration = Math.min(120, Math.max(0.5, round3(Number(asset.meta.durationSec ?? 3) || 3)));
      const clip: EditorClip = {
        clipId: newId(),
        track: 'audio',
        kind: 'audio',
        assetId: asset.assetId,
        startSec: trackEnd(clips, 'audio'),
        trimStartSec: 0,
        durationSec: duration,
        volume: 1,
        speed: 1,
        text: '',
        fontSize: 'medium',
        position: 'bottom',
        transition: 'none',
        name: assetTitle(asset),
      };
      commit([...clips, clip]);
      setSelectedId(clip.clipId);
      toast.success(`Áudio adicionado à timeline (${fmtSec(duration)}).`);
      return;
    }
    const isVideo = asset.mediaKind === 'video';
    const duration = isVideo ? Math.min(120, Math.max(0.5, round3(Number(asset.meta.durationSec ?? 2) || 2))) : 3;
    const clip: EditorClip = {
      clipId: newId(),
      track: 'video',
      kind: isVideo ? 'video' : 'image',
      assetId: asset.assetId,
      startSec: trackEnd(clips, 'video'),
      trimStartSec: 0,
      durationSec: duration,
      volume: 1,
      speed: 1,
      text: '',
      fontSize: 'medium',
      position: 'bottom',
      transition: 'none',
      name: assetTitle(asset),
    };
    void now;
    commit([...clips, clip]);
    setSelectedId(clip.clipId);
    toast.success(`${isVideo ? 'Vídeo' : 'Imagem'} adicionado à timeline (${fmtSec(duration)}).`);
  };

  const addTitle = () => {
    const clip: EditorClip = {
      clipId: newId(),
      track: 'text',
      kind: 'text',
      assetId: null,
      startSec: trackEnd(clips, 'video'),
      trimStartSec: 0,
      durationSec: 3,
      volume: 1,
      speed: 1,
      text: 'Título',
      fontSize: 'medium',
      position: 'bottom',
      transition: 'none',
      name: 'Título',
    };
    commit([...clips, clip]);
    setSelectedId(clip.clipId);
  };

  const removeClip = (clipId: string) => {
    commit(clips.filter((clip) => clip.clipId !== clipId));
    if (selectedId === clipId) setSelectedId(null);
  };

  const duplicateClip = (clip: EditorClip) => {
    const copy: EditorClip = { ...clip, clipId: newId(), startSec: round3(clip.startSec + Math.min(0.5, clip.durationSec)) };
    commit([...clips, copy]);
    setSelectedId(copy.clipId);
  };

  const nudge = (clip: EditorClip, delta: number) => {
    patchClip(clip.clipId, { startSec: Math.max(0, round3(clip.startSec + delta)) });
  };

  const total = useMemo(() => round3(clips.reduce((max, clip) => Math.max(max, clipEnd(clip)), 0)), [clips]);
  const span = Math.max(total, 1);
  const selected = clips.find((clip) => clip.clipId === selectedId) ?? null;
  const exported = project?.exportAssetId ? project.assets[project.exportAssetId] : null;

  if (query.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-64 rounded-2xl" />
        <Skeleton className="h-48 rounded-2xl" />
      </div>
    );
  }
  if (query.isError || !project) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-danger/30 bg-danger-soft p-5 text-sm text-danger">
        <p className="font-semibold">Projeto do Editor não encontrado.</p>
        <p className="mt-1 text-xs opacity-90">{query.isError ? toApiError(query.error).message : 'Sem dados.'}</p>
        <Link to="/editor" className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline">
          <ArrowLeft className="size-3.5" aria-hidden="true" /> Voltar para o Editor
        </Link>
      </div>
    );
  }

  const activeJob = project.activeJob;

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <Link to="/editor" className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-ink">
          <ArrowLeft className="size-3.5" aria-hidden="true" /> Editor
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-xl font-semibold text-ink sm:text-2xl">{project.name}</h2>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <Badge tone="neutral">{project.aspectRatio}</Badge>
              <Badge tone="neutral">{project.resolution}</Badge>
              <Badge tone="neutral">{project.fps} fps</Badge>
              <Badge tone="neutral">{total.toFixed(1)} s</Badge>
              <Badge tone="neutral">
                {clips.length} clipe{clips.length === 1 ? '' : 's'}
              </Badge>
              <span className="text-[11px] text-faint">{updateMutation.isPending ? 'Salvando…' : 'Alterações salvas automaticamente'}</span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => void query.refetch()} loading={query.isFetching && !activeJob} title="Atualizar a timeline do servidor">
              <RefreshCw className="size-3.5" aria-hidden="true" /> Atualizar
            </Button>
            <Button
              variant="primary"
              onClick={() => exportMutation.mutate()}
              loading={exportMutation.isPending}
              disabled={clips.length === 0 || Boolean(activeJob) || updateMutation.isPending}
              title="Montar o MP4 com ffmpeg e salvar na Biblioteca"
            >
              <Download className="size-4" aria-hidden="true" /> {activeJob ? 'Exportando…' : 'Exportar vídeo'}
            </Button>
          </div>
        </div>
      </div>

      {activeJob ? (
        <div className="space-y-2 rounded-xl border border-accent/25 bg-accent-soft px-3.5 py-3 text-xs text-accent">
          <div className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2 truncate">
              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> {activeJob.currentStep ?? 'Exportando…'}
            </span>
            <span className="font-mono font-semibold">{activeJob.progress}%</span>
          </div>
          <Progress value={activeJob.progress} size="sm" />
        </div>
      ) : null}

      {exported ? (
        <Card className="p-4">
          <CardHeader
            title="Vídeo exportado"
            description="Salvo automaticamente na Biblioteca (filtro Vídeos)."
            action={<Badge tone="success">Pronto</Badge>}
          />
          <div className="mt-3 grid gap-3 lg:grid-cols-[minmax(0,1fr)_220px] lg:items-start">
            <video src={exported.url} controls preload="metadata" className="max-h-[320px] w-full rounded-xl border border-line bg-black" />
            <div className="space-y-2 text-xs text-muted">
              <div className="rounded-lg bg-surface-2 px-3 py-2">
                <div className="text-[11px] text-faint">Duração</div>
                <div className="mt-0.5 font-medium text-ink">{Number(exported.meta.durationSec ?? total).toFixed(2)} s</div>
              </div>
              <div className="rounded-lg bg-surface-2 px-3 py-2">
                <div className="text-[11px] text-faint">Resolução / FPS</div>
                <div className="mt-0.5 font-medium text-ink">
                  {String(exported.meta.width ?? '—')}×{String(exported.meta.height ?? '—')} · {String(exported.meta.fps ?? project.fps)} fps
                </div>
              </div>
              <a
                href={exported.url}
                download={`${project.name}.mp4`}
                className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-primary/40 bg-primary-soft px-3 text-xs font-medium text-primary transition-colors hover:border-primary"
              >
                <Download className="size-3.5" aria-hidden="true" /> Baixar MP4
              </a>
              <Link to="/library" className="inline-flex h-9 w-full items-center justify-center rounded-lg border border-line px-3 text-xs font-medium text-muted transition-colors hover:text-ink">
                Abrir na Biblioteca
              </Link>
            </div>
          </div>
        </Card>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[270px_minmax(0,1fr)]">
        {/* Biblioteca */}
        <Card className="p-3.5">
          <CardHeader title="Biblioteca" icon={<Film className="size-4" aria-hidden="true" />} description="Clique em + para adicionar à timeline." />
          <div className="mt-3 flex gap-1.5">
            <button
              type="button"
              onClick={() => setLibFilter('visual')}
              className={cn(
                'flex-1 rounded-lg border px-2 py-1.5 text-[11px] font-medium transition-colors',
                libFilter === 'visual' ? 'border-primary bg-primary-soft text-primary' : 'border-line bg-surface-2/60 text-muted hover:text-ink',
              )}
            >
              Vídeos e imagens
            </button>
            <button
              type="button"
              onClick={() => setLibFilter('audio')}
              className={cn(
                'flex-1 rounded-lg border px-2 py-1.5 text-[11px] font-medium transition-colors',
                libFilter === 'audio' ? 'border-primary bg-primary-soft text-primary' : 'border-line bg-surface-2/60 text-muted hover:text-ink',
              )}
            >
              Áudios
            </button>
          </div>

          {libFilter === 'audio' ? (
            <div className="mt-2">
              <input
                ref={audioInputRef}
                type="file"
                accept="audio/*,.wav,.mp3,.ogg,.flac,.m4a"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = '';
                  if (file) void handleAudioUpload(file);
                }}
              />
              <Button
                size="sm"
                variant="secondary"
                className="w-full"
                loading={uploadingAudio}
                onClick={() => audioInputRef.current?.click()}
                title="Enviar uma trilha, música ou efeito sonoro (WAV/MP3/OGG/FLAC/M4A) para a Biblioteca e usar na timeline"
              >
                <Upload className="size-3.5" aria-hidden="true" /> Enviar trilha / música / SFX
              </Button>
            </div>
          ) : null}
          <div className="mt-3 max-h-[460px] space-y-1.5 overflow-y-auto pr-1">
            {libraryQuery.isLoading ? (
              <p className="py-6 text-center text-xs text-muted">Carregando biblioteca…</p>
            ) : libraryQuery.isError ? (
              <p className="py-6 text-center text-xs text-danger">{toApiError(libraryQuery.error).message}</p>
            ) : libraryItems.length === 0 ? (
              <p className="rounded-xl border border-dashed border-line px-3 py-6 text-center text-[11px] text-muted">
                {libFilter === 'audio'
                  ? 'Nenhuma narração/áudio na biblioteca. Gere uma narração no Gerador (tipo Áudio).'
                  : 'Nenhum vídeo ou imagem na biblioteca. Gere um take no Gerador ou envie uma referência.'}
              </p>
            ) : (
              libraryItems.map((asset) => (
                <div key={asset.assetId} className="flex items-center gap-2 rounded-xl border border-line bg-surface-2/50 p-1.5">
                  <LibraryThumb asset={asset} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[11px] font-medium text-ink" title={assetTitle(asset)}>
                      {truncate(assetTitle(asset), 34)}
                    </div>
                    <div className="mt-0.5 text-[10px] text-faint">
                      {asset.mediaKind === 'video' ? 'Vídeo' : asset.mediaKind === 'image' ? 'Imagem' : 'Áudio'}
                      {typeof asset.meta.durationSec === 'number' ? ` · ${Number(asset.meta.durationSec).toFixed(1)} s` : ''}
                      {asset.meta.mock === true ? ' · simulado' : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => addFromAsset(asset)}
                    disabled={updateMutation.isPending}
                    className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-primary/40 bg-primary-soft text-primary transition-colors hover:border-primary disabled:opacity-50"
                    title={asset.mediaKind === 'audio' ? 'Adicionar à trilha de áudio (no fim)' : 'Adicionar à trilha de vídeo (no fim)'}
                    aria-label={`Adicionar ${assetTitle(asset)} à timeline`}
                  >
                    <Plus className="size-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))
            )}
          </div>
        </Card>

        {/* Timeline + inspetor */}
        <div className="min-w-0 space-y-4">
          <Card className="p-3.5">
            <CardHeader
              title="Timeline"
              description="Clique em um clipe para editar início, duração, recorte, velocidade, volume ou texto."
              icon={<Film className="size-4" aria-hidden="true" />}
              action={
                <Button size="sm" variant="secondary" onClick={addTitle} disabled={updateMutation.isPending} title="Adicionar um título de texto na trilha de títulos">
                  <TypeIcon className="size-3.5" aria-hidden="true" /> Adicionar título
                </Button>
              }
            />
            <div className="mt-4 space-y-1.5">
              <div className="grid grid-cols-[84px_minmax(0,1fr)] gap-2">
                <span />
                <div className="relative h-5">
                  {[0, 25, 50, 75, 100].map((pct) => (
                    <span key={pct} style={{ left: `${pct}%` }} className="absolute -translate-x-1/2 font-mono text-[10px] text-faint first:translate-x-0 last:-translate-x-full">
                      {fmtSec((span * pct) / 100)}
                    </span>
                  ))}
                </div>
              </div>
              <TrackRow
                label="Vídeo"
                icon={<Film className="size-3.5 text-primary" aria-hidden="true" />}
                track="video"
                clips={clips}
                span={span}
                selectedId={selectedId}
                onSelect={setSelectedId}
                onMove={(clipId, startSec) => patchClip(clipId, { startSec })}
              />
              <TrackRow
                label="Títulos"
                icon={<TypeIcon className="size-3.5 text-warning" aria-hidden="true" />}
                track="text"
                clips={clips}
                span={span}
                selectedId={selectedId}
                onSelect={setSelectedId}
                onMove={(clipId, startSec) => patchClip(clipId, { startSec })}
              />
              <TrackRow
                label="Áudio"
                icon={<AudioLines className="size-3.5 text-success" aria-hidden="true" />}
                track="audio"
                clips={clips}
                span={span}
                selectedId={selectedId}
                onSelect={setSelectedId}
                onMove={(clipId, startSec) => patchClip(clipId, { startSec })}
              />
            </div>
            {clips.length === 0 ? (
              <p className="mt-3 rounded-xl border border-dashed border-line px-4 py-4 text-center text-xs text-muted">
                Timeline vazia: adicione vídeos/imagens, títulos e narrações da Biblioteca à esquerda. Depois clique em “Exportar vídeo”.
              </p>
            ) : (
              <p className="mt-3 text-[11px] text-faint">
                Dica: os clipes podem se sobrepor na mesma trilha; a ordem visual segue o tempo de início. O áudio de vídeos gerados não é usado — use a trilha de
                áudio para narrações/músicas.
              </p>
            )}
          </Card>

          <Card className="p-3.5">
            <CardHeader
              title="Clipe selecionado"
              icon={<ImageIcon className="size-4" aria-hidden="true" />}
              description={selected ? `${selected.kind === 'text' ? 'Título' : selected.kind === 'image' ? 'Imagem' : selected.kind === 'video' ? 'Vídeo' : 'Áudio'} · ${selected.track === 'video' ? 'trilha de vídeo' : selected.track === 'text' ? 'trilha de títulos' : 'trilha de áudio'}` : 'Selecione um clipe na timeline para editar.'}
              action={
                selected ? (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button size="sm" variant="ghost" onClick={() => nudge(selected, -0.5)} title="Adiantar 0,5 s">
                      ◀ 0,5 s
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => nudge(selected, 0.5)} title="Atrasar 0,5 s">
                      0,5 s ▶
                    </Button>
                    {selected.kind === 'video' || selected.kind === 'image' ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        loading={frameMutation.isPending}
                        onClick={() => frameMutation.mutate(selected.clipId)}
                        title="Extrair um frame deste clipe e abrir no Gerador como imagem inicial"
                      >
                        <Camera className="size-3.5" aria-hidden="true" /> Frame → Gerador
                      </Button>
                    ) : null}
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={selected.durationSec < 0.6 || updateMutation.isPending}
                      onClick={splitSelected}
                      title="Dividir este clipe em dois no meio (tesoura) — o segundo trecho continua do ponto certo do arquivo"
                    >
                      <Scissors className="size-3.5" aria-hidden="true" /> Dividir
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => duplicateClip(selected)} title="Duplicar clipe">
                      <Copy className="size-3.5" aria-hidden="true" /> Duplicar
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => removeClip(selected.clipId)} className="text-danger hover:text-danger" title="Remover clipe">
                      <Trash2 className="size-3.5" aria-hidden="true" /> Remover
                    </Button>
                  </div>
                ) : null
              }
            />
            {selected ? (
              <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                <NumberField label="Início na timeline (s)" value={selected.startSec} min={0} max={600} step={0.25} onCommit={(value) => patchClip(selected.clipId, { startSec: value })} />
                <NumberField
                  label="Duração (s)"
                  value={selected.durationSec}
                  min={0.25}
                  max={selected.kind === 'text' ? 30 : 120}
                  step={0.25}
                  onCommit={(value) => patchClip(selected.clipId, { durationSec: value })}
                />
                {selected.kind === 'text' ? (
                  <>
                    <label className="block">
                      <span className="mb-1 block text-[11px] font-medium text-muted">Tamanho</span>
                      <select
                        value={selected.fontSize}
                        onChange={(event) => patchClip(selected.clipId, { fontSize: event.target.value as EditorFontSize })}
                        className={FIELD_CLASS}
                      >
                        <option value="small">Pequeno</option>
                        <option value="medium">Médio</option>
                        <option value="large">Grande</option>
                      </select>
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-[11px] font-medium text-muted">Posição</span>
                      <select
                        value={selected.position}
                        onChange={(event) => patchClip(selected.clipId, { position: event.target.value as EditorTextPosition })}
                        className={FIELD_CLASS}
                      >
                        <option value="top">Topo</option>
                        <option value="center">Centro</option>
                        <option value="bottom">Base</option>
                      </select>
                    </label>
                    <div className="sm:col-span-2 lg:col-span-4">
                      <TextField
                        label="Texto do título (até 120 caracteres)"
                        value={selected.text}
                        multiline
                        maxLength={120}
                        placeholder="Ex.: Oferta especial"
                        onCommit={(value) => {
                          if (value.trim() === '') {
                            toast.error('O título não pode ficar vazio.');
                            return;
                          }
                          patchClip(selected.clipId, { text: value.slice(0, 120), name: value.slice(0, 40) });
                        }}
                      />
                    </div>
                  </>
                ) : (
                  <>
                    {selected.kind === 'video' || selected.kind === 'audio' ? (
                      <>
                        <NumberField
                          label="Trecho inicial no arquivo (s)"
                          value={selected.trimStartSec}
                          min={0}
                          max={7200}
                          step={0.25}
                          onCommit={(value) => patchClip(selected.clipId, { trimStartSec: value })}
                        />
                        <label className="block">
                          <span className="mb-1 block text-[11px] font-medium text-muted">Velocidade</span>
                          <select
                            value={selected.speed}
                            onChange={(event) => patchClip(selected.clipId, { speed: Number(event.target.value) })}
                            className={FIELD_CLASS}
                          >
                            {[0.5, 0.75, 1, 1.25, 1.5, 2].map((speed) => (
                              <option key={speed} value={speed}>
                                {speed}×
                              </option>
                            ))}
                          </select>
                        </label>
                      </>
                    ) : null}
                    {selected.kind === 'audio' ? (
                      <RangeField label="Volume (0–2)" value={selected.volume} min={0} max={2} step={0.05} onCommit={(value) => patchClip(selected.clipId, { volume: value })} />
                    ) : null}
                    <label className="block">
                      <span className="mb-1 block text-[11px] font-medium text-muted">Transição</span>
                      <select
                        value={selected.transition ?? 'none'}
                        onChange={(event) => patchClip(selected.clipId, { transition: event.target.value as EditorTransition })}
                        className={FIELD_CLASS}
                        title="Fade de 0,3 s na entrada/saída do clipe. Sobreposto a outro clipe na mesma trilha, vira um cross-dissolve."
                      >
                        <option value="none">Corte seco</option>
                        <option value="fade">Fade 0,3 s (sobreposto = cross-dissolve)</option>
                      </select>
                    </label>
                    <div className={selected.kind === 'image' ? 'sm:col-span-2 lg:col-span-4' : 'sm:col-span-2'}>
                      <TextField
                        label="Nome do clipe na timeline"
                        value={selected.name}
                        maxLength={80}
                        onCommit={(value) => {
                          if (value.trim() !== '') patchClip(selected.clipId, { name: value });
                        }}
                      />
                    </div>
                    {selected.assetId && project.assets[selected.assetId] ? (
                      <div className="sm:col-span-2 lg:col-span-4">
                        <div className="flex items-center gap-2 rounded-lg bg-surface-2 px-2.5 py-2 text-[11px] text-muted">
                          <Badge tone="neutral">{selected.kind === 'video' ? 'Vídeo' : selected.kind === 'image' ? 'Imagem' : 'Áudio'}</Badge>
                          <span className="truncate">
                            {assetTitle(project.assets[selected.assetId])}
                            {typeof project.assets[selected.assetId]?.meta.durationSec === 'number'
                              ? ` · ${Number(project.assets[selected.assetId]?.meta.durationSec).toFixed(1)} s no arquivo`
                              : ''}
                          </span>
                        </div>
                      </div>
                    ) : null}
                  </>
                )}
              </div>
            ) : (
              <p className="mt-3 rounded-xl border border-dashed border-line px-4 py-5 text-center text-xs text-muted">
                Nenhum clipe selecionado. Clique em um bloco da timeline acima para ajustar início, duração, recorte, velocidade, volume ou texto.
              </p>
            )}
          </Card>

          <Card className="p-3.5">
            <CardHeader
              title="Legendas (SRT)"
              icon={<Captions className="size-4" aria-hidden="true" />}
              description="Cole o conteúdo .srt ou envie um arquivo — as legendas são gravadas no vídeo exportado (drawtext na base central, até 4 linhas por legenda)."
              action={<Badge tone={countSrtCues(subtitleText) > 0 ? 'accent' : 'neutral'}>{countSrtCues(subtitleText)} legenda(s)</Badge>}
            />
            <div className="mt-3 space-y-2">
              <input
                ref={subtitleInputRef}
                type="file"
                accept=".srt,text/plain"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = '';
                  if (!file) return;
                  void file
                    .text()
                    .then((text) => {
                      setSubtitleText(text.slice(0, 20_000));
                      toast.success(`Arquivo de legendas “${file.name}” carregado — clique em Salvar legendas.`);
                    })
                    .catch(() => toast.error('Não foi possível ler o arquivo .srt.'));
                }}
              />
              <label htmlFor="editor-subtitles" className="sr-only">
                Legendas em formato SRT
              </label>
              <textarea
                id="editor-subtitles"
                value={subtitleText}
                onChange={(event) => setSubtitleText(event.target.value)}
                rows={4}
                maxLength={20_000}
                spellCheck={false}
                placeholder={'1\n00:00:00,500 --> 00:00:02,000\nTexto da legenda\n\n2\n00:00:02,200 --> 00:00:04,000\nOutra legenda'}
                className="w-full resize-y rounded-xl border border-line-strong bg-surface-2 px-3 py-2 font-mono text-[11px] leading-relaxed text-ink placeholder:text-faint focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  loading={updateMutation.isPending && !pendingRef.current}
                  disabled={subtitleText === (project.subtitles ?? '')}
                  onClick={saveSubtitles}
                  title="Salvar as legendas no projeto do Editor (serão gravadas na próxima exportação)"
                >
                  Salvar legendas
                </Button>
                <Button size="sm" variant="ghost" onClick={() => subtitleInputRef.current?.click()} title="Carregar um arquivo .srt">
                  <Upload className="size-3.5" aria-hidden="true" /> Enviar .srt
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  loading={transcribeMutation.isPending}
                  onClick={() => transcribeMutation.mutate()}
                  title="Transcreve o áudio selecionado (ou o primeiro clipe da trilha de áudio) com o Whisper local e preenche as legendas SRT — o modelo é carregado só durante a transcrição e descarregado depois"
                >
                  <AudioLines className="size-3.5" aria-hidden="true" /> {transcribeMutation.isPending ? 'Transcrevendo…' : 'Gerar do áudio (Whisper)'}
                </Button>
                <span className="text-[11px] text-faint">
                  Até 20.000 caracteres · linhas longas são quebradas em ~42 caracteres. “Gerar do áudio” usa o Whisper local (instale o Whisper Base no Motor → Explorador se ainda não tiver).
                </span>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
