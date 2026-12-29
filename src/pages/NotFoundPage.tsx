import { Link } from 'react-router-dom';
import { Clapperboard } from 'lucide-react';
import { Button } from '../components/ui/Button.tsx';

export default function NotFoundPage() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
      <div className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-surface-2 text-muted">
        <Clapperboard className="size-6" aria-hidden="true" />
      </div>
      <h2 className="font-display text-xl font-semibold text-ink">Cena não encontrada</h2>
      <p className="mt-1 max-w-sm text-sm text-muted">O endereço que você abriu não existe neste estúdio.</p>
      <Link to="/generate" className="mt-5">
        <Button>Voltar para Gerar</Button>
      </Link>
    </div>
  );
}
