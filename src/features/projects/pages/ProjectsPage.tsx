import { Link } from 'react-router-dom';
import { CheckCircle2, FolderKanban, Images, ListChecks, ShieldCheck } from 'lucide-react';
import { Card } from '../../../components/ui/Card.tsx';
import { Button } from '../../../components/ui/Button.tsx';

const PLANNED = [
  { icon: ShieldCheck, title: 'Cofre de Contexto', description: 'Briefing, estilo, personagens, produtos, restrições e formato do projeto.' },
  { icon: Images, title: 'Cenas e keyframes', description: 'Cenas com o mesmo mini-formulário do gerador; keyframes e clipes por cena.' },
  { icon: CheckCircle2, title: 'Aprovações por hash', description: 'Roteiro → Keyframes → Corte final. Editar depois invalida a aprovação.' },
  { icon: ListChecks, title: 'Jobs e montagem', description: 'Fluxo em série na GPU, QA objetiva e MP4 final montado com ffmpeg.' },
];

export default function ProjectsPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h2 className="font-display text-xl font-semibold text-ink">Projetos</h2>
        <p className="mt-1 text-sm text-muted">Projetos são o modo com garantia de contexto: o vídeo sai exatamente como você aprovou.</p>
      </div>

      <Card className="p-6">
        <div className="flex items-start gap-3">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
            <FolderKanban className="size-5" aria-hidden="true" />
          </div>
          <div>
            <h3 className="font-display text-base font-semibold text-ink">Chega na Fase 2</h3>
            <p className="mt-1 text-sm text-muted">
              Nesta primeira versão o foco é o <strong className="font-medium text-ink">Gerador Guiado</strong> e a{' '}
              <strong className="font-medium text-ink">Biblioteca</strong>. O fluxo de projetos com aprovação por hash entra em seguida,
              reutilizando o mesmo formulário de geração.
            </p>
          </div>
        </div>

        <ul className="mt-5 grid gap-3 sm:grid-cols-2">
          {PLANNED.map((item) => (
            <li key={item.title} className="rounded-xl border border-line bg-surface-2/60 p-3.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                <item.icon className="size-4 text-accent" aria-hidden="true" />
                {item.title}
              </div>
              <p className="mt-1 text-xs text-muted">{item.description}</p>
            </li>
          ))}
        </ul>

        <div className="mt-5 flex flex-wrap gap-2">
          <Link to="/generate">
            <Button>Gerar um take agora</Button>
          </Link>
          <Link to="/library">
            <Button variant="outline">Ver biblioteca</Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}
