import { Clapperboard } from 'lucide-react';
import { cn } from '../utils/cn.ts';

export function Logo({ compact = false, className }: { compact?: boolean; className?: string }) {
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-accent text-white shadow-card">
        <Clapperboard className="size-5" aria-hidden="true" />
      </div>
      {!compact ? (
        <div className="min-w-0 leading-tight">
          <div className="font-display text-sm font-bold tracking-tight text-ink">Estúdio Local</div>
          <div className="font-mono text-[10px] text-faint">vídeo &amp; imagem na sua GPU</div>
        </div>
      ) : null}
    </div>
  );
}

export default Logo;
