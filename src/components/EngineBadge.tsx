import { useEngineStatus } from '../hooks/useEngineStatus.ts';
import { Badge } from './ui/Badge.tsx';

export function EngineBadge() {
  const { data, isLoading, isError } = useEngineStatus();

  if (isLoading) {
    return (
      <Badge tone="neutral" dot>
        Motor…
      </Badge>
    );
  }
  if (isError || !data) {
    return (
      <Badge tone="danger" dot title="Não foi possível falar com a API local (porta 3333).">
        API offline
      </Badge>
    );
  }
  if (data.engine.isMock) {
    return (
      <Badge tone="warning" dot title={data.engine.note}>
        Motor: simulado
      </Badge>
    );
  }
  return data.engine.ok ? (
    <Badge tone="success" dot title={data.engine.note}>
      Runtime local
    </Badge>
  ) : (
    <Badge tone="warning" dot title={data.engine.note}>
      Runtime local · sem modelo
    </Badge>
  );
}

export default EngineBadge;
