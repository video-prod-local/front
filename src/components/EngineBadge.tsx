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
  return data.comfy.ok ? (
    <Badge tone="success" dot>
      ComfyUI online
    </Badge>
  ) : (
    <Badge tone="danger" dot>
      ComfyUI offline
    </Badge>
  );
}

export default EngineBadge;
