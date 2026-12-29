import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, KeyRound, ShieldCheck, ShieldX, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import type { LicenseStatusName } from '../../../types/license.ts';
import { licenseApi } from '../../../services/licenseApi.ts';
import { toApiError } from '../../../services/apiClient.ts';
import { Badge } from '../../../components/ui/Badge.tsx';
import type { BadgeTone } from '../../../components/ui/Badge.tsx';
import { Button } from '../../../components/ui/Button.tsx';
import { Card, CardHeader } from '../../../components/ui/Card.tsx';
import { Skeleton } from '../../../components/ui/Skeleton.tsx';

const STATUS_INFO: Record<LicenseStatusName, { label: string; tone: BadgeTone }> = {
  unlicensed: { label: 'Sem licença', tone: 'neutral' },
  active: { label: 'Ativa', tone: 'success' },
  trial: { label: 'Avaliação (trial)', tone: 'info' },
  expired: { label: 'Expirada', tone: 'danger' },
  invalid: { label: 'Inválida', tone: 'danger' },
};

const PLAN_LABEL: Record<string, string> = { trial: 'Trial (avaliação)', pro: 'Pro', team: 'Team' };

function fmtDate(value: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString('pt-BR');
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3 py-1.5 text-xs">
      <span className="shrink-0 text-muted">{label}</span>
      <span className="min-w-0 break-words text-right font-medium text-ink">{value}</span>
    </div>
  );
}

/**
 * Licença offline Ed25519 (Fase 4): status, impressão digital da máquina,
 * ativação por chave EL1.<dados>.<assinatura> e remoção. Sem internet.
 */
export function LicenseCard() {
  const queryClient = useQueryClient();
  const [licenseKey, setLicenseKey] = useState('');
  const query = useQuery({ queryKey: ['license'], queryFn: () => licenseApi.status(), staleTime: 15_000 });

  const activateMutation = useMutation({
    mutationFn: (key: string) => licenseApi.activate(key),
    onSuccess: (status) => {
      queryClient.setQueryData(['license'], status);
      setLicenseKey('');
      toast.success(
        status.status === 'trial'
          ? `Licença de avaliação ativada para ${status.holder ?? 'você'}${status.daysLeft !== null ? ` (${status.daysLeft} dia(s))` : ''}.`
          : `Licença ativada para ${status.holder ?? 'você'} — plano ${status.plan ? (PLAN_LABEL[status.plan] ?? status.plan) : '—'}.`,
      );
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  const removeMutation = useMutation({
    mutationFn: () => licenseApi.remove(),
    onSuccess: (status) => {
      queryClient.setQueryData(['license'], status);
      toast.success('Licença removida — a API segue em modo desenvolvimento (sem bloqueio de recursos).');
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  const copyFingerprint = async () => {
    if (!query.data) return;
    try {
      await navigator.clipboard.writeText(query.data.machineFingerprint);
      toast.success('Impressão digital copiada — envie ao emissor para vincular a licença a esta máquina.');
    } catch {
      toast.message(`Impressão digital: ${query.data.machineFingerprint}`);
    }
  };

  if (query.isLoading) return <Skeleton className="h-56 rounded-2xl" />;
  if (query.isError || !query.data) {
    return (
      <div className="rounded-2xl border border-danger/30 bg-danger-soft p-4 text-sm text-danger">
        Não foi possível consultar a licença: {query.isError ? toApiError(query.error).message : 'sem dados.'}
      </div>
    );
  }

  const data = query.data;
  const info = STATUS_INFO[data.status];
  const hasLicense = data.status !== 'unlicensed';
  const isBad = data.status === 'expired' || data.status === 'invalid';

  return (
    <Card className="p-4">
      <CardHeader
        title="Licença"
        description="Licença offline self-hosted (Ed25519): validada na própria máquina, sem internet. Nesta fase o modo desenvolvimento (LICENSE_ENFORCEMENT=off) não bloqueia recursos sem licença."
        icon={<ShieldCheck className="size-4" aria-hidden="true" />}
        action={
          <Badge tone={info.tone}>
            {data.status === 'unlicensed' ? <ShieldX className="size-3" aria-hidden="true" /> : <ShieldCheck className="size-3" aria-hidden="true" />}
            {info.label}
          </Badge>
        }
      />

      <p className={`mt-3 rounded-lg border px-3 py-2 text-xs leading-relaxed ${isBad ? 'border-danger/30 bg-danger-soft text-danger' : data.status === 'unlicensed' ? 'border-line bg-surface-2 text-muted' : 'border-success/25 bg-surface-2 text-ink'}`}>
        {data.message}
      </p>

      <div className="mt-3 grid gap-4 lg:grid-cols-2">
        <div className="space-y-3">
          <div className="rounded-xl border border-line bg-surface-2/50 p-3">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-faint">Impressão digital desta máquina</div>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <code className="rounded-md border border-line bg-surface px-2 py-1 font-mono text-xs text-ink">{data.machineFingerprint}</code>
              <Button size="sm" variant="ghost" onClick={() => void copyFingerprint()} title="Copiar a impressão digital para vincular uma licença a esta máquina">
                <Copy className="size-3.5" aria-hidden="true" /> Copiar
              </Button>
            </div>
            <p className="mt-1.5 text-[11px] leading-snug text-faint">
              Licenças com vínculo de máquina só funcionam nesta impressão digital. Impressão digital e validade são calculadas localmente.
            </p>
          </div>

          {data.status !== 'unlicensed' && data.status !== 'invalid' && data.holder ? (
            <div className="rounded-xl border border-line bg-surface-2/50 px-3 py-1.5">
              <div className="divide-y divide-line">
                <InfoRow label="Titular" value={data.holder} />
                <InfoRow label="Plano" value={data.plan ? (PLAN_LABEL[data.plan] ?? data.plan) : '—'} />
                <InfoRow label="ID da licença" value={data.licenseId ?? '—'} />
                <InfoRow label="Emitida em" value={fmtDate(data.issuedAt)} />
                <InfoRow
                  label="Validade"
                  value={
                    data.expiresAt
                      ? `${fmtDate(data.expiresAt)}${data.daysLeft !== null ? ` · ${data.daysLeft} dia(s) restantes` : ''}`
                      : 'Sem expiração'
                  }
                />
                <InfoRow label="Vínculo" value={data.machineBound ? 'Esta máquina' : 'Qualquer máquina'} />
                <InfoRow label="Recursos" value={data.features.length > 0 ? data.features.join(', ') : 'Todos'} />
                <InfoRow label="Modo de exigência" value={data.enforcement === 'off' ? 'off (informativo)' : data.enforcement} />
              </div>
            </div>
          ) : null}
        </div>

        <div className="space-y-2">
          <label htmlFor="license-key" className="flex items-center gap-1.5 text-xs font-medium text-muted">
            <KeyRound className="size-3.5" aria-hidden="true" /> Chave de licença (EL1.&lt;dados&gt;.&lt;assinatura&gt;)
          </label>
          <textarea
            id="license-key"
            value={licenseKey}
            onChange={(event) => setLicenseKey(event.target.value)}
            rows={4}
            spellCheck={false}
            placeholder="Cole aqui a chave de licença emitida pelo emissor (EL1.…)"
            className="w-full resize-y rounded-xl border border-line-strong bg-surface-2 px-3 py-2 font-mono text-[11px] leading-relaxed text-ink placeholder:text-faint focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              loading={activateMutation.isPending}
              disabled={!licenseKey.trim() || removeMutation.isPending}
              onClick={() => activateMutation.mutate(licenseKey.trim())}
              title="Validar a assinatura Ed25519 offline e ativar a licença nesta máquina"
            >
              Ativar licença
            </Button>
            {hasLicense ? (
              <Button
                size="sm"
                variant="ghost"
                loading={removeMutation.isPending}
                disabled={activateMutation.isPending}
                onClick={() => removeMutation.mutate()}
                className="text-danger hover:text-danger"
                title="Remover a licença ativada desta máquina"
              >
                <Trash2 className="size-3.5" aria-hidden="true" /> Remover licença
              </Button>
            ) : null}
          </div>
          <p className="text-[11px] leading-relaxed text-faint">
            A chave é verificada com a chave pública Ed25519 configurada em <code className="font-mono">LICENSE_PUBLIC_KEY</code> (ou a padrão embutida).
            Emissão de licenças (linha de comando, na pasta API): <code className="font-mono">node scripts/license-keygen.mjs</code> e{' '}
            <code className="font-mono">node scripts/license-sign.mjs --holder "…" --plan pro --days 365</code> — detalhes em <code className="font-mono">docs/INSTALACAO.md</code>.
          </p>
        </div>
      </div>
    </Card>
  );
}

export default LicenseCard;
