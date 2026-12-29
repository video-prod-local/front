import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Clapperboard, Clock, Film, ListVideo, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import type { AspectRatio } from '../../../types/project.ts';
import type { EditorProjectView, EditorResolution } from '../../../types/editor.ts';
import { editorApi } from '../../../services/editorApi.ts';
import { toApiError } from '../../../services/apiClient.ts';
import { Badge } from '../../../components/ui/Badge.tsx';
import { Button } from '../../../components/ui/Button.tsx';
import { Card, CardHeader } from '../../../components/ui/Card.tsx';
import { Skeleton } from '../../../components/ui/Skeleton.tsx';
import { formatRelative } from '../../../utils/format.ts';

const ASPECTS: AspectRatio[] = ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'];
const INPUT_CLASS =
  'h-9 w-full rounded-lg border border-line-strong bg-surface-2 px-2.5 text-xs text-ink placeholder:text-faint focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30';

function ProjectCard({ project }: { project: EditorProjectView }) {
  const queryClient = useQueryClient();
  const removeMutation = useMutation({
    mutationFn: () => editorApi.remove(project.editorProjectId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['editor', 'list'] });
      toast.success(`Projeto “${project.name}” excluído do Editor.`);
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  return (
    <div className="flex flex-col justify-between gap-3 rounded-xl border border-line bg-surface-2/50 p-3.5">
      <div>
        <div className="flex items-start justify-between gap-2">
          <h3 className="min-w-0 truncate text-sm font-semibold text-ink">{project.name}</h3>
          {project.activeJob ? <Badge tone="accent">Exportando…</Badge> : null}
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <Badge tone="neutral">{project.aspectRatio}</Badge>
          <Badge tone="neutral">{project.resolution}</Badge>
          <Badge tone="neutral">{project.fps} fps</Badge>
          <Badge tone="neutral">{project.durationSec.toFixed(1)} s</Badge>
          <Badge tone="neutral">
            {project.clips.length} clipe{project.clips.length === 1 ? '' : 's'}
          </Badge>
        </div>
        <p className="mt-2 flex items-center gap-1.5 text-[11px] text-faint">
          <Clock className="size-3" aria-hidden="true" /> Atualizado {formatRelative(project.updatedAt)}
          {project.exportAssetId ? ' · exportado' : ''}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <Link
          to={`/editor/${project.editorProjectId}`}
          className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg border border-primary/40 bg-primary-soft px-3 text-xs font-medium text-primary transition-colors hover:border-primary"
        >
          <ListVideo className="size-3.5" aria-hidden="true" /> Abrir timeline
        </Link>
        <Button
          size="sm"
          variant="ghost"
          loading={removeMutation.isPending}
          onClick={() => removeMutation.mutate()}
          className="text-danger hover:text-danger"
          title="Excluir projeto do Editor"
        >
          <Trash2 className="size-3.5" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}

export default function EditorPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('16:9');
  const [resolution, setResolution] = useState<EditorResolution>('480p');
  const [fps, setFps] = useState<24 | 30>(24);

  const query = useQuery({
    queryKey: ['editor', 'list'],
    queryFn: () => editorApi.list(),
    refetchInterval: (queryState) => ((queryState.state.data?.items ?? []).some((item) => item.activeJob) ? 1500 : 15_000),
  });

  const createMutation = useMutation({
    mutationFn: () => editorApi.create({ name: name.trim(), aspectRatio, resolution, fps }),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ['editor', 'list'] });
      queryClient.setQueryData(['editor', created.editorProjectId], created);
      toast.success('Projeto do Editor criado — adicione clipes da biblioteca na timeline.');
      navigate(`/editor/${created.editorProjectId}`);
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  const items = query.data?.items ?? [];

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-xl font-semibold text-ink">Editor</h2>
        <p className="mt-1 max-w-3xl text-sm text-muted">
          Timeline multi-faixa (vídeo/imagens, títulos e áudio) para montar seus takes e narrações: recorte, velocidade, volume, títulos e exportação em MP4
          via ffmpeg — o resultado vai para a Biblioteca.
        </p>
      </div>

      <Card className="p-4">
        <CardHeader title="Novo projeto de edição" icon={<Clapperboard className="size-4" aria-hidden="true" />} description="Escolha o formato de saída — dá para editar a timeline depois." />
        <form
          className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_1fr_1fr_0.8fr_auto] lg:items-end"
          onSubmit={(event) => {
            event.preventDefault();
            if (!name.trim()) {
              toast.error('Dê um nome ao projeto do Editor.');
              return;
            }
            createMutation.mutate();
          }}
        >
          <div>
            <label htmlFor="editor-name" className="mb-1 block text-[11px] font-medium text-muted">
              Nome
            </label>
            <input id="editor-name" value={name} onChange={(event) => setName(event.target.value)} maxLength={80} placeholder="Ex.: Anúncio café — versão 1" className={INPUT_CLASS} />
          </div>
          <div>
            <label htmlFor="editor-aspect" className="mb-1 block text-[11px] font-medium text-muted">
              Proporção
            </label>
            <select id="editor-aspect" value={aspectRatio} onChange={(event) => setAspectRatio(event.target.value as AspectRatio)} className={INPUT_CLASS}>
              {ASPECTS.map((aspect) => (
                <option key={aspect} value={aspect}>
                  {aspect}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="editor-resolution" className="mb-1 block text-[11px] font-medium text-muted">
              Resolução
            </label>
            <select id="editor-resolution" value={resolution} onChange={(event) => setResolution(event.target.value as EditorResolution)} className={INPUT_CLASS}>
              <option value="480p">480p (rápido)</option>
              <option value="720p">720p</option>
            </select>
          </div>
          <div>
            <label htmlFor="editor-fps" className="mb-1 block text-[11px] font-medium text-muted">
              FPS
            </label>
            <select id="editor-fps" value={fps} onChange={(event) => setFps(Number(event.target.value) === 30 ? 30 : 24)} className={INPUT_CLASS}>
              <option value={24}>24</option>
              <option value={30}>30</option>
            </select>
          </div>
          <Button type="submit" loading={createMutation.isPending} disabled={!name.trim()}>
            <Plus className="size-4" aria-hidden="true" /> Criar
          </Button>
        </form>
      </Card>

      <div>
        <div className="mb-2 flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-faint">
            <Film className="size-3.5" aria-hidden="true" /> Seus projetos
          </h3>
        </div>
        {query.isLoading ? (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <Skeleton key={index} className="h-36 rounded-2xl" />
            ))}
          </div>
        ) : query.isError ? (
          <div className="rounded-2xl border border-danger/30 bg-danger-soft p-4 text-sm text-danger">{toApiError(query.error).message}</div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line px-4 py-10 text-center text-sm text-muted">
            Nenhum projeto de edição ainda. Crie o primeiro acima — depois adicione vídeos, imagens, títulos e narrações da Biblioteca.
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {items.map((project) => (
              <ProjectCard key={project.editorProjectId} project={project} />
            ))}
          </div>
        )}
      </div>

      <p className="text-[11px] leading-relaxed text-faint">
        Dica: os clipes vêm da Biblioteca (takes gerados no Gerador e referências enviadas). Cada clipe pode ser recortado, reposicionado, acelerado e ter o
        volume ajustado; títulos usam o drawtext do ffmpeg; a exportação gera um MP4 H.264 (+ AAC se houver áudio) na biblioteca.
      </p>
    </div>
  );
}
