import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, KeyRound, Save, ShieldCheck, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import type { ApiKeyCategory, ApiKeyProviderView } from '../../../types/settings.ts';
import { settingsApi } from '../../../services/settingsApi.ts';
import { toApiError } from '../../../services/apiClient.ts';
import { Badge } from '../../../components/ui/Badge.tsx';
import { Button } from '../../../components/ui/Button.tsx';
import { Card, CardHeader } from '../../../components/ui/Card.tsx';
import { Skeleton } from '../../../components/ui/Skeleton.tsx';
import { formatRelative } from '../../../utils/format.ts';
import { LicenseCard } from '../components/LicenseCard.tsx';

const CATEGORY_LABEL: Record<ApiKeyCategory, string> = {
  hub: 'Hubs de modelos',
  cloud: 'Hubs de IA em nuvem',
  text: 'Texto / LLM',
  video: 'Vídeo',
  image: 'Imagem',
  audio: 'Áudio',
};

const CATEGORY_ORDER: ApiKeyCategory[] = ['hub', 'cloud', 'text', 'video', 'image', 'audio'];

function ProviderCard({ provider }: { provider: ApiKeyProviderView }) {
  const queryClient = useQueryClient();
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState<'save' | 'remove' | null>(null);

  const save = async () => {
    const key = value.trim();
    if (key.length < 8) {
      toast.error('Informe uma chave válida (sem espaços, 8 a 500 caracteres).');
      return;
    }
    setBusy('save');
    try {
      await settingsApi.saveKey(provider.id, key);
      setValue('');
      await queryClient.invalidateQueries({ queryKey: ['settings', 'api-keys'] });
      toast.success(`${provider.name}: chave salva com segurança no cofre local.`);
    } catch (error) {
      toast.error(toApiError(error).message);
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    setBusy('remove');
    try {
      await settingsApi.removeKey(provider.id);
      await queryClient.invalidateQueries({ queryKey: ['settings', 'api-keys'] });
      toast.success(`${provider.name}: chave removida.`);
    } catch (error) {
      toast.error(toApiError(error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="rounded-xl border border-line bg-surface-2/50 p-3.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <h3 className="text-sm font-semibold text-ink">{provider.name}</h3>
            <Badge tone={provider.configured ? 'success' : 'neutral'}>{provider.configured ? 'Configurada' : 'Não configurada'}</Badge>
            <span className="rounded-md border border-line bg-surface px-1.5 py-0.5 text-[10px] font-medium text-muted">{CATEGORY_LABEL[provider.category]}</span>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-muted">{provider.description}</p>
        </div>
        <a
          href={provider.docsUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-primary hover:underline"
        >
          Onde obter a chave <ExternalLink className="size-3" aria-hidden="true" />
        </a>
      </div>

      {provider.configured ? (
        <p className="mt-2 font-mono text-[11px] text-faint">
          Chave atual: <span className="text-muted">{provider.masked}</span>
          {provider.updatedAt ? ` · atualizada ${formatRelative(provider.updatedAt)}` : ''}
        </p>
      ) : null}

      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <label htmlFor={`key-${provider.id}`} className="sr-only">
          Chave de API — {provider.name}
        </label>
        <input
          id={`key-${provider.id}`}
          type="password"
          autoComplete="off"
          spellCheck={false}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder={provider.configured ? 'Cole uma nova chave para substituir…' : 'Cole a chave aqui…'}
          className="h-9 min-w-[220px] flex-1 rounded-lg border border-line-strong bg-surface-2 px-2.5 font-mono text-xs text-ink placeholder:font-sans placeholder:text-faint focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
        />
        <Button size="sm" loading={busy === 'save'} disabled={!value.trim() || busy !== null} onClick={() => void save()}>
          <Save className="size-3.5" aria-hidden="true" /> Salvar
        </Button>
        {provider.configured ? (
          <Button size="sm" variant="ghost" loading={busy === 'remove'} disabled={busy !== null} onClick={() => void remove()} className="text-danger hover:text-danger">
            <Trash2 className="size-3.5" aria-hidden="true" /> Remover
          </Button>
        ) : null}
      </div>
    </div>
  );
}

export default function SettingsPage() {
  const query = useQuery({
    queryKey: ['settings', 'api-keys'],
    queryFn: () => settingsApi.listKeys(),
    staleTime: 10_000,
  });

  const providers = query.data?.providers ?? [];
  const configuredCount = providers.filter((provider) => provider.configured).length;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-xl font-semibold text-ink">Configurações</h2>
        <p className="mt-1 max-w-3xl text-sm text-muted">
          Chaves de API opcionais para recursos em nuvem e hubs de IA. A ferramenta funciona 100% local sem nenhuma chave — elas só habilitam extras quando você
          configurar e pedir (ex.: token do Hugging Face para baixar modelos restritos, “Melhorar prompt” em nuvem quando o LLM local não está disponível,
          integrações futuras com MiniMax, OpenRouter, Replicate…).
        </p>
      </div>

      <div className="flex items-start gap-2.5 rounded-xl border border-primary/25 bg-primary-soft/50 px-4 py-3 text-xs text-ink">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
        <div>
          <strong className="font-semibold">Cofre local e mascarado.</strong>{' '}
          {query.data?.note ??
            'As chaves ficam só na sua máquina (API/storage/secrets.json, fora do git). A API nunca devolve a chave em texto claro — só o estado “configurada” e uma versão mascarada.'}
        </div>
      </div>

      <LicenseCard />

      {query.isLoading ? (
        <div className="grid gap-3 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-40 rounded-2xl" />
          ))}
        </div>
      ) : query.isError ? (
        <div className="rounded-2xl border border-danger/30 bg-danger-soft p-4 text-sm text-danger">
          Não foi possível carregar as chaves: {toApiError(query.error).message}
        </div>
      ) : (
        <>
          <Card className="p-4">
            <CardHeader
              title="Chaves de API"
              description="Cada provedor é opcional e independente. Remova quando não estiver usando."
              icon={<KeyRound className="size-4" aria-hidden="true" />}
              action={<Badge tone={configuredCount > 0 ? 'success' : 'neutral'}>{configuredCount} configurada{configuredCount === 1 ? '' : 's'}</Badge>}
            />
          </Card>

          {CATEGORY_ORDER.map((category) => {
            const items = providers.filter((provider) => provider.category === category);
            if (items.length === 0) return null;
            return (
              <section key={category} className="space-y-2.5" aria-label={CATEGORY_LABEL[category]}>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-faint">{CATEGORY_LABEL[category]}</h3>
                <div className="grid gap-3 lg:grid-cols-2">
                  {items.map((provider) => (
                    <ProviderCard key={provider.id} provider={provider} />
                  ))}
                </div>
              </section>
            );
          })}

          <p className="text-[11px] leading-relaxed text-faint">
            Dica de segurança: as chaves nunca são gravadas no repositório nem devolvidas pela API. O token do Hugging Face só é enviado para hosts
            huggingface.co durante downloads do Hub; as chaves de nuvem só são usadas quando você aciona um recurso que precise delas (ex.: Melhorar prompt sem
            LLM local).
          </p>
        </>
      )}
    </div>
  );
}
