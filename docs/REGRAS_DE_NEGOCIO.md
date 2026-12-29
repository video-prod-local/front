# Regras de Negócio — Estúdio Local

> Documento normativo do produto: o que vendemos, como cobramos, o que é garantido, quais são os limites, o que é proibido e como o sistema deve se comportar em cada caso.
> Em caso de conflito entre este documento e o código, o código deve ser corrigido — ou a regra alterada aqui de forma explícita.

---

## 1. Proposta de valor e posicionamento

### 1.1 O que vendemos

**Licença de um estúdio de vídeo local com garantia de contexto.**

O cliente instala na própria máquina (GPU dele), gera imagens e clipes curtos pelo **Gerador Guiado** (tipo → tamanho/tempo → modelo → referências → prompt, com barra de progresso) e, quando quer garantia, leva o trabalho para um projeto: preenche o Cofre de Contexto, aprova roteiro, keyframes e corte final, e recebe um MP4 que segue exatamente o que foi aprovado. Tempo de render não é a promessa; **aderência, rastreabilidade e simplicidade** são.

### 1.2 Pilares da promessa

1. **Contexto garantido:** o que está no vídeo é o que foi aprovado — hash de snapshot em cada portão (dentro de projetos).
2. **Simples por padrão:** gerar não exige entender nós, samplers ou grafo — cinco passos, padrões inteligentes e “Avançado” fechado. O canvas de nós é opcional (Fase 4).
3. **Privacidade:** briefing, referências, imagens e vídeos não saem da máquina do cliente.
4. **Sem créditos:** a GPU é do cliente; não há medidor por geração, reserva de crédito, estorno ou fila de terceiros.
5. **Refação dentro do escopo aprovado:** se a cena não corresponde ao checklist aprovado, refazemos antes de entregar.

### 1.3 Público-alvo

- Criadores de canal com GPU — **GPU de referência dos testes: AMD Radeon RX 580 2048SP (8 GB)**; alvo também RX 6800 16 GB, RTX 3060 12 GB ou superior — que precisam de consistência de personagem/produto em séries.
- Produtoras pequenas, e-commerce, imobiliárias, restaurantes e social medias que produzem vídeos recorrentes com contexto fixo (mesma marca, mesmo personagem, mesmo produto).
- **Não é** para quem quer “500 vídeos por R$ 49,90” nem para quem não tem GPU (nesse caso: plano cloud futuro com API oficial, ou serviço de produção).

### 1.4 O que NÃO fazemos

- Não revendemos contas de terceiros, não fazemos pool de contas, não automatizamos cobrança de cotas gratuitas de provedores.
- Não prometemos reprodução fotorrealista de rostos/pessoas reais sem consentimento, nem conteúdo enganoso, difamatório, sexual envolvendo menores, ou violação de direitos autorais.
- Não prometemos qualidade “de cinema” nem que o modelo acerta de primeira: a garantia é de **processo** (checklist + aprovação + refação no escopo), não de estética subjetiva.
- Não garantimos compatibilidade com qualquer GPU/Windows/driver; existe matriz de requisitos suportada (runtime próprio com DirectML/CPU, sem ComfyUI).

---

## 2. Fluxo do produto e regras de aprovação

### 2.1 Etapas do fluxo padrão

```
Briefing → Roteiro/Storyboard → [Gate Roteiro] → Keyframes → [Gate Keyframes]
→ Movimento base → Redesenho → QA → Pós → Montagem → [Gate Corte final] → Entrega
```

### 2.2 Regra de ouro: aprovação é sobre snapshot (hash)

- Cada gate guarda `hash` do conteúdo aprovado no momento da aprovação.
- **RN-001:** Um gate aprovado só é válido enquanto o hash atual do conteúdo for igual ao hash aprovado. Mudou o conteúdo → gate deixa de valer e volta a `pending` (com aviso na UI: “Aprovação invalidada”).
- **RN-002:** Nenhuma etapa custosa (keyframe, movimento, redesenho, QA, pós, montagem) roda sem que o gate anterior esteja válido. O worker para no gate e devolve o job como concluído com `result.waitingApproval`.
- **RN-003:** O que entra em cada hash está definido em `ARQUITETURA.md §7.1`. Alterações de campos que não entram no hash (ex.: nome do projeto, descrição) não invalidam aprovação.
- **RN-004:** Aprovar grava `hash`, `approvedAt`, `approvedBy` e `note` opcional; a UI exibe versão curta do hash. Rejeitar grava `status='rejected'` e `note` obrigatória, sem apagar conteúdo.
- **RN-005:** O cliente pode aprovar mesmo que discorde esteticamente? Sim — aprovar significa “pode seguir com este snapshot”. Se quiser mudar, edita antes de aprovar; depois de aprovar, editar invalida a aprovação e exige nova rodada de aprovação.

### 2.3 Pré-condições de aprovação

| Gate | Pré-condições (todas obrigatórias) |
|---|---|
| `storyboard` | ≥ 1 cena; toda cena com `title`, `action`, `durationSec` entre 1 e 30; soma das durações > 0 e ≤ 180 s. |
| `keyframes` | gate `storyboard` válido; toda cena com `keyframeAssetId` existente. |
| `final` | gate `keyframes` válido; toda cena com `clipAssetId`; `finalAssetId` existente; nenhuma cena com QA `failed` pendente (QA falho bloqueia o gate final até rerun/ajuste da cena e novo QA aprovado). |

Violação → `409 GATE_NOT_READY` com lista do que falta.

### 2.4 Invariantes do Cofre de Contexto

- **RN-006:** Proporção do projeto ∈ `{16:9, 9:16, 1:1, 4:3, 3:4, 21:9}`; duração alvo ∈ `[5, 180]` s; fps ∈ `{24, 30}` (padrão 24).
- **RN-007:** Cada cena tem duração ∈ `[1, 30]` s. A soma das durações das cenas pode ser diferente da duração alvo; a UI alerta, não bloqueia.
- **RN-008:** Textos na tela, logos e rótulos de produto são compostos em pós-produção (ou overlay/inpainting com asset real). **Nunca** se confia no modelo de difusão para escrever texto/label correto.
- **RN-009:** Personagem recorrente usa character sheet aprovada + seed + referências (IP-Adapter/FaceID) em todas as cenas; o mesmo vale para produto real (fotos de referência + ControlNet/composição).
- **RN-010:** Campos `prompt`/`negativePrompt` da cena podem ser editados; se vazios, o sistema compila a partir do contexto + ação (e deixa claro que foi compilado).

### 2.5 Regras de QA

- **RN-011:** Critérios objetivos por cena (checklist): personagem presente/reconhecível, produto/rótulo correto, ação acontecendo, cenário conforme referência, texto correto (quando aplicável), duração exata, proporção correta.
- **RN-012:** QA `passed` exige `score ≥ minScore` (default 0,75) e nenhum check obrigatório reprovado. QA `failed` não apaga assets; marca a cena `qa_failed`, bloqueia o gate final e aparece em `result.needsReview`.
- **RN-013:** “Refação dentro do escopo aprovado é gratuita” significa: o cliente pode repetir QA/render da cena quantas vezes quiser sem custo adicional de licença (o custo é tempo da GPU dele). Não há cobrança por geração.
- **RN-014:** A garantia de contexto não cobre mudança de escopo (ex.: cliente aprovou cena A e depois quer cena B). Mudança de escopo = nova rodada de edição + aprovação.

### 2.6 Gerador Guiado e takes (fora do projeto)

O Gerador Guiado (`/generate`) produz **takes** — imagens ou clipes curtos guardados em `tb_generations`. Take é opcionalmente vinculável a um projeto depois; por si só **não** tem garantia de contexto nem gates.

- **RN-015:** Gerar um take **não exige projeto**. O take pertence ao usuário (`userId`), tem `generationId` público e é listado em `/generations` e na Biblioteca. Nenhum projeto oculto é criado.
- **RN-016:** O formulário é derivado do catálogo de modelos (`catalog/models/*.yaml`): tipo (`video|image`), proporção, qualidade/resolução, duração (vídeo), modo/mídias e parâmetros. O código não tem comportamento especial por nome de modelo. Se um formato escolhido não é suportado pelo modelo selecionado, a API devolve o ajuste mais próximo em `warnings` e a UI avisa antes de gerar (nunca ajusta em silêncio).
- **RN-017:** Padrões inteligentes: Vídeo = `16:9`, qualidade padrão (rascunho na primeira vez), duração 5 s (limitada ao máximo do modelo); Imagem = `16:9`, qualidade padrão, 1 imagem. O usuário consegue gerar informando apenas modelo (pré-selecionado se houver recomendado) e prompt.
- **RN-018:** Modelo precisa existir, estar `active`/`preview` e ter rota para o provider ativo (`ENGINE_MODE`): em `mock`, rota `mock`; em `local`, rota `local` com **todos os arquivos de `install.files` presentes em `MODELS_DIR/<modelId>/`** (modelos só-mock continuam disponíveis como “Simulado” no modo local). Indisponível → `409 MODEL_UNAVAILABLE` com motivo legível (`MISSING_WEIGHTS` = não instalado → “abra Motor → Hub de modelos”, `PROVIDER_MISMATCH`, `VRAM_INSUFFICIENT`, `DISABLED`); a UI mostra o cartão desabilitado com o motivo.
- **RN-019:** O **modo** (`t2v`, `i2v`, `flf2v`, `t2i`, `i2i`, …) é derivado das mídias enviadas e dos modos aceitos pelo modelo. Mídia obrigatória ausente/em formato errado → `400 MEDIA_REQUIRED` / `UNSUPPORTED_MEDIA`. Toda mídia referenciada precisa ser asset do próprio usuário (`userId`); asset alheio → `404`.
- **RN-020:** Upload de referência aceita PNG/JPEG/WEBP até 10 MB (limite configurável), conferido por assinatura do arquivo, com nome UUID; arquivos inválidos → `400 UPLOAD_INVALID`/`FILE_TOO_LARGE`. Referências não saem da máquina (RN-056).
- **RN-021:** Prompt obrigatório nos modos texto-para-X e edição, limitado a `maxChars` do modelo (erro `VALIDATION_ERROR` acima do limite). Prompt negativo só é aceito quando `supportsNegative`; caso contrário é ignorado com aviso (nunca enviado ao runtime).
- **RN-022:** `seed` ausente é gerada no servidor e **sempre** devolvida no take e nos metadados do asset. “Repetir” reenvia exatamente os mesmos parâmetros + seed; “Variar seed” mantém tudo e gera nova seed. O usuário pode fixar a seed no bloco “Avançado”.
- **RN-023:** Progresso é honesto: em `local`, o runtime Python emite progresso por passo (stdout JSON; o provider mapeia para 3–94% reais por passo + 96% ao salvar); antes do primeiro passo usa ETA do catálogo marcado `progressEstimated=true` e a UI escreve “estimativa”; em `mock`, etapas simuladas rotuladas “Simulado”. **Nunca 100% antes de o asset estar salvo e registrado.**
- **RN-024:** Duração e resolução do take respeitam os limites do modelo (ex.: 2–10 s no mock; 2–5 s no Wan 2.2 5B). Vídeos longos não são um “take”: vêm da montagem de cenas de um projeto. O catálogo declara `minVramGb`, `eta` e `timeoutSec` por modelo/rota.
- **RN-025:** Em `ENGINE_MODE=mock`, todo take tem `isMock=true` e `meta.mock=true`, faixa/selo “Simulado” na UI e marca d’água no asset. Sem ffmpeg disponível, take de vídeo em mock **falha** com `FFMPEG_UNAVAILABLE` (nunca finge vídeo); take de imagem mock (SVG) continua funcionando.
- **RN-026:** Cancelamento de take: `queued` → `cancelled` imediatamente; `running` recebe `cancelRequested`, o worker verifica entre etapas/ticks e, no runtime local, **mata o processo Python filho**; o take termina `cancelled` **sem publicar asset**. Em erro, take vai a `failed` com `{ code, message }` em PT-BR acionável.
- **RN-027:** Cota: no máximo **10 jobs ativos** (`queued`+`running`) por usuário → `429 QUEUE_LIMIT_REACHED` com mensagem clara. Take ativo tem lock próprio (`generation:<generationId>`), independente do lock de projeto (`project:<projectId>`); a fila FIFO é compartilhada entre takes e projetos.
- **RN-028:** Excluir take = soft delete (`deletedAt`); o arquivo é removido em até 7 dias, **salvo** se o asset estiver vinculado a projeto/cena (aí permanece até deixar de ser referenciado). Assets de take não são acessíveis por outro usuário (`404`).
- **RN-029:** “Salvar no projeto” vincula o asset do take a uma cena/referência do projeto do próprio usuário; a partir daí ele entra no hash das aprovações e segue as regras dos §§2–3. A garantia de contexto **só** vale para o que está dentro de um projeto com gates válidos.
- **RN-030:** Catálogo de modelos é dado versionado (`catalog/models/*.yaml`, com `install` + `runtime` para modelos reais), com `licenseTier` obrigatório; arquivo inválido vira aviso em `/engine/status.catalog.issues` e não derruba o servidor. Incluir modelo real exige checklist de licença (§10) e benchmark registrado (RN-070).

---

## 3. Estados e transições

### 3.1 Projeto

| Estado | Significado | Entra quando | Sai quando |
|---|---|---|---|
| `draft` | criado, sem fluxo executado | criação | primeira edição de contexto/cena → `in_progress` |
| `in_progress` | trabalho em andamento | edição, aprovação, rerun | worker para em gate → `awaiting_approval`; gate final aprovado → `completed` |
| `awaiting_approval` | existe gate `pending`/`rejected` bloqueando | worker para em gate | aprovar e executar → `in_progress`; editar → `in_progress` |
| `completed` | corte final aprovado | aprovação do gate final + output | edição de contexto/cena/asset → `in_progress` |
| `archived` | fora de uso | ação do usuário (Fase 5) | restauração manual |

### 3.2 Job

- Um job ativo por projeto (`lockKey = project:<projectId>`) e um job ativo por take (`lockKey = generation:<generationId>`), ambos por índice único parcial. Novo `POST /run` com job ativo no projeto → `409 PROJECT_LOCKED`.
- `queued → running → done | failed | cancelled`; `running → queued` em recuperação de órfão (se `attempts < maxAttempts`).
- `maxAttempts = 2` para erros transitórios (`PROVIDER_UNAVAILABLE`, `PROVIDER_TIMEOUT`, `WORKER_LOST`, `HUB_UNREACHABLE`); erros de negócio (`ENGINE_UNAVAILABLE`, `VRAM_INSUFFICIENT`, `FFMPEG_UNAVAILABLE`, `MODEL_DOWNLOAD_FAILED`, `MODEL_FILE_HASH_MISMATCH`, `LLM_INVALID_OUTPUT`, `WORKFLOW_INVALID`) falham sem retry automático (usuário corrige e roda de novo).
- `done` com `result.waitingApproval` **não é erro**; é o fluxo pausado para aprovação humana.
- Job de cena (`type: 'scene'`) refaz uma etapa de uma cena; ao final, invalida `finalAssetId` se a cena produziu novo clipe (gate final cai por hash).
- Job de take (`type: 'generation'`, `projectId: null`, `generationId`) executa a rota do catálogo (provider `mock` ou `local`) sem tocar grafo/aprovações; não requer gate; tem `lockKey` próprio e `result.outputAssetIds`. Job `model_install` baixa um modelo pelo Hub com `lockKey` `model:<modelId>`.

### 3.3 Take (`tb_generations`)

| Estado | Entra quando | Sai quando |
|---|---|---|
| `queued` | `POST /generations` aceito | worker faz claim → `running`; cancelado → `cancelled`; erro de provider na validação → `failed` |
| `running` | worker inicia o job | assets salvos → `done`; cancelRequested respeitado → `cancelled`; erro (esgotou tentativas) → `failed` |
| `done` | output persistido (`outputAssetIds`, `progress=100`) | — (terminal; ações posteriores são novos takes) |
| `failed` | erro com `{ code, message }` | — (terminal; “Tentar novamente” cria novo take) |
| `cancelled` | cancelado na fila ou durante execução | — (terminal; nenhum asset publicado) |

### 3.4 Cena

- `draft` (sem keyframe) → `keyframe_ready` → `motion_ready` → `redraw_ready` → `qa_passed` → `clip_ready`; `qa_failed` e `failed` são desvios com recuperação por rerun/edição.
- Todo asset gerado é registrado em `tb_assets` com `meta` (provider, seed, width, height, durationSec, fps, mock, params).

---

## 4. Planos, licença e cobrança

> Modelo comercial: **licença self-hosted** (não é assinatura de créditos). Valores iniciais propostos; revisar com dados de suporte/vendas.

### 4.1 Planos

| Plano | Preço | Para quem | Inclui |
|---|---|---|---|
| **Trial** | Grátis por 7 dias | avaliação | 1 máquina; todos os recursos; exportação com marca d’água “Avaliação” (ou marca discreta no canto); suporte por e-mail; 1 reativação de trial por máquina (antiabuso). |
| **Pro** | **R$ 397/ano** (ou 12× R$ 36,90) | 1 criador / 1 máquina | 1 máquina; Gerador Guiado + Biblioteca de takes; fluxo completo de projetos; modo avançado (canvas) opcional; exportação sem marca; atualizações do ano; suporte por e-mail em até 2 dias úteis. |
| **Studio** | **R$ 697/ano** (ou 12× R$ 64,90) | produtora / 3 máquinas | até 3 ativações; tudo do Pro; templates de nicho; suporte prioritário em até 1 dia útil; **1 instalação assistida remota inclusa** (agendada). |
| **Instalação assistida** | **R$ 250** avulsa | quem tem dificuldade com Python/torch-directml ou com o Hub de modelos | sessão remota de até 2 h para deixar o runtime local e um modelo rodando; vendida também a quem já tem licença. |
| **Enterprise / white-label** | Sob consulta | agências/instituições | > 3 máquinas, onboarding dedicado, contrato e faturamento; sem revenda de acesso como SaaS público sem contrato. |

- **Não existe plano Free perpétuo.** O trial é limitado em tempo.
- Preço de lançamento pode ter desconto promocional (ex.: 20% no primeiro ano) desde que registrado em cupom com prazo e quantidade — nunca redução permanente de tabela.
- **Upgrade** Pro → Studio: cobra diferença proporcional aos meses restantes; **downgrade** vale na próxima renovação.

### 4.2 Regras de licenciamento

- **RN-031:** Uma licença Pro ativa **1 máquina** (fingerprint = hash estável de componentes de hardware/OS). Studio ativa até **3 máquinas** vinculadas ao mesmo titular.
- **RN-032:** Chave de licença = payload JSON assinado com **Ed25519**:
  `{ licenseId, holderName, holderEmail, plan, seats, machineFingerprint, features[], issuedAt, expiresAt, trial? }`.
  O app embute apenas a **chave pública**; a privada fica no servidor de licença.
- **RN-033:** Validação **offline** por padrão: o app verifica assinatura + `expiresAt` + fingerprint. Tolerância offline de **7 dias** após a última validação online (para renovação/troca de máquina). Passou o prazo com internet disponível sem validação → bloqueia novas execuções (não apaga projetos nem assets).
- **RN-034:** Troca de máquina: até **2 trocas por ano** por licença (Pro/Studio), feitas pelo painel do titular ou suporte; a máquina antiga é desativada.
- **RN-035:** Trial expirado: bloqueia novas execuções e exportações (o trial não vira versão gratuita permanente); projetos, takes e assets permanecem acessíveis para visualização até o cliente ativar uma licença.
- **RN-036:** Renovação anual: aviso na UI 30, 7 e 1 dia antes do vencimento. Após expirar, 15 dias de carência operacional (executa com aviso); depois bloqueia.
- **RN-037:** Não é permitido revender acesso, hospedar para terceiros como SaaS público ou remover a verificação de licença. Violação = revogação da licença sem reembolso (cláusula contratual).

### 4.3 Pagamento

- Meios: **Pix** (principal, via PSP brasileiro — ex.: Woovi, Asaas, Mercado Pago — com webhook assinado e idempotente) e **cartão** (opcional). Sem boleto na v1.
- **RN-038:** A licença só é emitida após confirmação do pagamento pelo webhook (fail-closed). Webhook duplicado não emite segunda licença (idempotência por `eventId`).
- **RN-039:** Trial não pede cartão. Ativação do trial gera licença `trial` assinada com `expiresAt = now + 7 dias` e fingerprint da máquina.
- **RN-040:** Reembolso: direito de arrependimento de 7 dias (CDC art. 49) para compra online — reembolso integral via Pix em até 5 dias úteis e revogação da licença. Após 7 dias, não há reembolso proporcional; exceções apenas por falha comprovada da entrega (licença não ativa e suporte não resolve em 5 dias úteis).
- **RN-041:** Inadimplência/chargeback: revoga a licença na hora (validação online na próxima renovação; bloqueio após tolerância).

### 4.4 Unit economics do produto (para decisões de preço)

- Custo variável do fornecedor: **zero** por geração (GPU do cliente) + hospedagem do servidor de licença (ordem de R$ 20–50/mês, Cloudflare Worker/Supabase free → upgrade) + PSP (~1–3% por transação) + suporte.
- Meta de margem bruta: ≥ 85% (após PSP/impostos). Com Pro a R$ 397/ano e custo direto ~R$ 40/ano (PSP + infra rateada + e-mail), margem bruta ~90%.
- CAC alvo: **≤ R$ 120** no Pro (≈ 30% do ARR) e **≤ R$ 200** no Studio; recuperação em ≤ 6 meses. Canais orgânicos (YouTube/TikTok com casos de consistência e benchmarks por GPU), afiliados (20–30% recorrente) e parcerias com canais de hardware.
- Não competir por preço por vídeo contra a VIDEOAPI: ela pratica R$ 0,10 por 10 s subsidiada por pool de contas. Nosso argumento é garantia de contexto + privacidade + sem créditos.

---

## 5. Regras de permissão e segurança funcional

- **RN-042:** O Estúdio Local é um app de **uso único local, sem login, sem senha e sem sessão**. Todo dado (projeto, cena, asset, take, job) pertence ao usuário local fixo (`userId = 'local'`, constante `LOCAL_USER_ID`); os repositories continuam filtrando por `userId` para manter o formato pronto a uma futura edição multiusuário. Não há `tb_users`, `tb_refreshTokens`, JWT ou refresh token.
- **RN-043:** (substituída por RN-042) Não há credenciais de usuário para proteger; nenhuma resposta da API inclui segredos de provedores (ex.: `LLM_API_KEY` nunca sai no `/engine/status`).
- **RN-044:** Rate-limit global generoso (6000 req/15 min) para não atrapalhar o polling de 1 s dos takes; `GET /files/*` fica fora do limiter; limites de upload (`UPLOAD_MAX_IMAGE_MB`) e de takes ativos (`QUEUE_MAX_ACTIVE_PER_USER`) são as travas de abuso acidental.
- **RN-045:** Recursos da API e a execução de fluxo exigem licença válida quando `LICENSE_REQUIRED=true` (`403 LICENSE_INVALID` ou `402 PAYMENT_REQUIRED` para gate de licença). Em desenvolvimento (`LICENSE_REQUIRED=false`) tudo liberado. (Fase 4)
- **RN-046:** Ninguém pode alterar assets/hashes de aprovação de um projeto para “forçar” aprovação; aprovação é sempre uma ação explícita do usuário local na UI/API.
- **RN-047:** Não existe isolamento entre contas (uso único). Se houver documentos com `userId` diferente de `'local'` (migração/futuro multiusuário), eles não aparecem nas listagens nem podem ser acessados por id.
- **RN-048:** Assets `mock` carregam `meta.mock=true`; a API inclui `isMock` na resposta; a UI marca; exportação final em modo mock é permitida apenas em desenvolvimento (não é bloqueada tecnicamente no dev, mas o arquivo contém a marca d’água “SIMULADO” e não deve ser vendido como entrega).

---

## 6. Regras de operação da fila e do motor

- **RN-049:** A GPU executa **um job por vez** (`MAX_CONCURRENT_JOBS=1`). Takes e jobs de projeto (de qualquer projeto) entram na mesma fila FIFO por `queuedAt`. Cota de 10 jobs ativos por usuário (RN-027).
- **RN-050:** Um projeto não pode ter dois jobs ativos simultaneamente (`409 PROJECT_LOCKED`) e um take não pode ter dois jobs ativos (`generation:<generationId>`). O lock é um índice único parcial em `tb_jobs.lockKey`.
- **RN-051:** Jobs órfãos (worker caiu/fechou) são recuperados no próximo boot: `running` com heartbeat velho (> 2 min) volta a `queued` se `attempts < maxAttempts`; senão `failed` com `WORKER_LOST`. O take/job correspondente é atualizado em conjunto (nunca fica `running` órfão).
- **RN-052:** Cancelamento: job `queued` vira `cancelled` na hora; job `running` recebe `cancelRequested` e o worker para entre cenas/nós/etapas do take. No runtime local, o processo Python filho é morto e nenhum asset é publicado; o take/job termina `cancelled`. Em download de modelo (`model_install`), o arquivo `.part` é mantido para retomar. Nenhuma cobrança é afetada (não há crédito).
- **RN-053:** Timeouts: runtime local `RUNTIME_TIMEOUT_MS` (default 30 min por take), `timeoutSec` do catálogo por rota em takes, FFmpeg 30 min por comando (configuráveis); Hub: `MODEL_HUB_CONNECT_TIMEOUT_MS` (20 s) e `MODEL_HUB_IDLE_TIMEOUT_MS` (60 s). Estouro do runtime = `PROVIDER_TIMEOUT` (transitório → retry até `maxAttempts`).
- **RN-054:** Falha de cena em uma etapa: a cena vai a `failed` com erro legível; o job continua as demais cenas e termina `failed` ao final se alguma cena ficou falha; as demais cenas mantêm seus assets; o cliente corrige e usa “Renderizar cena” nas que falharam. Erros de infraestrutura do fluxo (runtime indisponível, VRAM insuficiente, ffmpeg ausente) falham o job imediatamente. Take com erro vai a `failed` com `{ code, message }` acionável.
- **RN-055:** O `mock` é permitido como padrão em desenvolvimento/demonstração; em instalação vendida, o instalador configura `ENGINE_MODE=local` por padrão (ou exibe aviso claro no trial). Com `ENGINE_MODE=mock`, modelos reais aparecem indisponíveis (`PROVIDER_MISMATCH`) e apenas os modelos mock (marcados “Simulado”) ficam selecionáveis; com `ENGINE_MODE=local`, modelos reais instalados ficam disponíveis e os mock continuam como “Simulado” (rascunho).

### 6.1 Matriz de compatibilidade e expectativas (GPU do cliente)

| Recurso | **RX 580 2048SP 8 GB (referência de testes)** | RX 6800 16 GB | RTX 3060 12 GB | RTX 4070 12 GB+ / 4090 |
|---|---|---|---|
| LLM 7–8B Q4 (roteiro) | Sim | Sim | Sim |
| Keyframes SDXL 1024² | Sim (~20–40 s) | Sim (~25–60 s) | Sim (rápido) |
| Motion 480p/5 s (Wan 1.3B/LTX) | Sim (minutos) | Sim (minutos) | Sim |
| Redraw frame a frame SD1.5 LCM | Sim (lento) | Sim | Sim |
| Redraw SDXL frame a frame | Possível, lento | Limite | Recomendado |
| 720p/1080p 60 s “one-shot” | Não | Não | Não; usar cenas + upscale |

- A promessa comercial deve estar alinhada a essa matriz (não vender “60 s 1080p em 1 minuto na RX 6800”).

---

## 7. Dados, privacidade e LGPD

- **RN-056:** Fluxo padrão é 100% local: nenhum conteúdo de projeto, asset, prompt ou imagem é enviado para servidores nossos. A única chamada externa da API é o download de pesos pedido explicitamente pelo usuário no Hub (`MODEL_HUB_BASE_URL`/`MODEL_HUB_MIRROR_URL`, definidos só no `.env`); gerar, consultar catálogo e usar projetos não acessam a internet.
- **RN-057:** Telemetria (se existir) é **opt-in**: envia no máximo `{ version, os, engineMode, licenseIdHash, errorCode }`; nunca prompt, imagem, texto ou e-mail.
- **RN-058:** Dados de pagamento ficam no PSP; não armazenamos cartão. Dados do titular da licença: nome, e-mail, CPF/CNPJ (para nota fiscal), fingerprint de máquina (hash) — base legal: execução de contrato.
- **RN-059:** Retenção: dados de licença por 5 anos (fiscal); logs de erro sem conteúdo por 90 dias. O cliente pode excluir seus projetos/assets localmente a qualquer momento (soft delete + limpeza de arquivos em 7 dias via job de storage).
- **RN-060:** Incidente de segurança: notificação aos titulares afetados e ANPD em prazo razoável (LGPD art. 48).
- **RN-061:** O cliente é o controlador dos dados dos vídeos que produz; nós somos apenas desenvolvedores do software local. No contrato de licença, incluir cláusula de que o cliente é responsável pelo conteúdo gerado e pelo uso de imagens/dados de terceiros.

---

## 8. Propriedade intelectual e licença de uso do software

- **RN-062:** A licença concedida é **pessoal, não exclusiva, não transferível** (exceto troca de máquina prevista), para uso comercial dos vídeos gerados pelo licenciado.
- **RN-063:** Os vídeos, imagens e roteiros gerados são de propriedade do licenciado, sujeitos às licenças dos modelos utilizados (ver §10) e às políticas dos canais onde forem publicados.
- **RN-064:** Proibido: redistribuir o instalador, fazer engenharia reversa da verificação de licença, remover avisos de licença, hospedar o software para terceiros como serviço público sem contrato de white-label.
- **RN-065:** Templates de fluxo e assets visuais do produto são licenciados junto com o plano; templates de nicho do plano Studio podem ser usados comercialmente pelo licenciado, mas não revendidos como biblioteca própria.

---

## 9. Conteúdo e uso aceitável

- **RN-066:** É vedado usar o estúdio para conteúdo ilegal, difamatório, sexual envolvendo menores, assédio, fraude, desinformação eleitoral, ou que viole direitos de imagem/privacidade de terceiros.
- **RN-067:** Uso de rosto/voz de pessoa real requer consentimento documentável do titular (ou base legal); o produto inclui lembrete no Cofre de Contexto.
- **RN-068:** Conteúdo gerado deve ser sinalizado como IA quando exigido por lei/canal (ex.: rótulo de conteúdo sintético em plataformas que exigirem).
- **RN-069:** Suspensão de licença por violação comprovada após notificação e prazo de defesa de 5 dias (casos graves: imediata), sem reembolso.

---

## 10. Licenças de modelos e dependências (checklist obrigatório antes de distribuir templates)

> Modelos abertos mudam de licença com frequência. **Revisar cada versão** antes de incluir em template distribuído ou em instalador. Não distribuir pesos de modelos junto do software sem verificar.

| Componente | Uso previsto | Licença/observação |
|---|---|---|
| **diffusers / transformers / accelerate / safetensors / tokenizers** | Bibliotecas do nosso runtime local (`API/runtime/pylibs`, instaladas por `scripts/setup_runtime.ps1`) | Apache-2.0 (diffusers/transformers/accelerate) / Apache-2.0 (safetensors/tokenizers) — manter avisos de licença; versões fixadas no script. |
| **PyTorch / torch-directml** | Execução do runtime local (instalados pelo cliente/instalador no interpretador `RUNTIME_PYTHON`) | BSD-3-Clause (torch); torch-directml sob termos da Microsoft — não redistribuir sem revisar; o instalador apenas orienta/instala via pip. |
| **Pesos de modelos (ex.: DreamShaper 8)** | Baixados pelo Hub direto do repositório público de origem | Licença de cada modelo (`licenseTier` obrigatório no YAML). O instalador **não** redistribui pesos; o cliente baixa do repositório oficial. DreamShaper 8, SD 1.5 base, DreamShaper 8 LCM e Realistic Vision 5.1: CreativeML OpenRAIL-M (`open_restricted`). SD-Turbo: Stability AI Community License (`open_restricted`). |
| **Piper TTS (`piper-tts`) + vozes** | Runtime de narração em CPU (`API/runtime/estudio_audio.py`, `pylibs/`) e vozes medium 22 kHz baixadas pelo Hub de `rhasspy/piper-voices` | Código MIT; vozes `faber`/`cadu`/`jeff` CC0, `edresson` CC BY 4.0 (atribuição) e `tugão` conferir MODEL_CARD. Pesos das vozes não são redistribuídos no instalador. |
| **Opsis** (referência de formato) | Ideias de catálogo/takes | Apache-2.0; reimplementação em TypeScript; se algum trecho for adaptado, atribuir em `NOTICE.md` e no cabeçalho. |
| **SwarmUI / InvokeAI / Fooocus** | Referência de UX (dois níveis, avançado fechado) | MIT / Apache-2.0 / GPL-3.0; ideias apenas, sem código (ver `COMPARATIVO_OPEN_SOURCE.md`). |
| **SDXL** | Keyframes e imagens | CreativeML OpenRAIL++-M (uso comercial permitido com restrições de uso aceitável; verificar versão). |
| **SD 1.5** | Redesenho (LCM) | CreativeML OpenRAIL-M; verificar versões (ex.: RealisticVision tem licença própria). |
| **Wan 2.1 / 2.2** | Vídeo curto (candidatos da Fase 3B) | Pesos Apache-2.0 (Wan 2.1 1.3B/14B, Wan 2.2 5B TI2V) — confirmar versão escolhida e registrar `licenseTier` no YAML. Pesos não vão no instalador; cliente baixa pelo Hub. |
| **LTX-Video** | Vídeo curto (alternativa) | Código Apache-2.0; **pesos têm licença própria** (versões antigas OpenRail-M; LTX-2.x Community License). Só incluir no catálogo após revisão jurídica da versão. |
| **AnimateDiff / AnimateDiff-Lightning** | Vídeo curto (candidato da Fase 3B, motion adapter sobre SD 1.5) | Verificar licença do motion adapter/Lightning (repositórios públicos; OpenRAIL/outros) antes de habilitar. |
| **FLUX.2 klein** | Imagem (alternativa a SDXL) | Verificar licença dos pesos (Apache-2.0 nas versões abertas klein — confirmar) antes de incluir. |
| **Real-ESRGAN (ncnn)** | Upscale | BSD-3-Clause (código); verificar licença dos pesos. |
| **faster-whisper / Whisper** | Legendas | MIT (código); pesos Whisper MIT. |
| **Piper / Kokoro TTS** | Narração | MIT (verificar cada voz). |
| **ffmpeg** | Pós-produção | LGPL/GPL conforme build; distribuir como binário separado, não linkar código proprietário. |
| **LM Studio / llama.cpp** | LLM de roteiro | llama.cpp MIT; LM Studio é app de terceiro (cliente instala); modelos (Qwen, Llama, Mistral) têm licenças próprias — verificar uso comercial. |
| **React, Vite, Express, Zod, yaml, etc.** | App | MIT/ISC — manter avisos de licença. |

**RN-070:** Nenhum modelo real (`catalog/models/*.yaml` com `install` + `runtime`) é habilitado sem esta checklist preenchida e revisada (data + responsável + versão das libs do runtime + repo/revisão dos pesos + licença + `licenseTier`) e sem benchmark registrado na GPU de referência (RX 580 2048SP 8 GB nesta fase). Pesos **não** são redistribuídos pelo instalador: o cliente baixa do repositório oficial pelo Hub. Modelos `mock` não têm essa exigência.

### 10.1 Hub de Modelos, runtime local, memória e contexto em arquivo (RN-071 a RN-079)

- **RN-071:** O download de um modelo só acontece por ação explícita do usuário (`POST /hub/models/:modelId/install`); nunca em background nem ao abrir o app. Os arquivos vêm de repositórios públicos configurados no `.env` (`MODEL_HUB_BASE_URL`, espelho opcional) e são gravados em `MODELS_DIR/<modelId>/` (pasta confinada, sem traversal). Um download ativo por modelo (`lock model:<modelId>`); cancelar mantém `.part` para retomar.
- **RN-072:** Integridade: quando o catálogo declara `sizeBytes`/`sha256`, o arquivo baixado precisa conferir antes de ser aceito; divergência → `MODEL_FILE_HASH_MISMATCH` (arquivo descartado). Arquivos do modelo nunca são executados pelo downloader.
- **RN-073:** A inferência roda no **runtime local próprio** (`API/runtime/estudio_runtime.py`, processo Python filho controlado pela API), com bibliotecas isoladas em `API/runtime/pylibs` e pesos em `MODELS_DIR`. Não há ComfyUI nem serviço de terceiros em tempo de geração; o único tráfego em runtime é local (stdio/arquivos).
- **RN-074:** Em `ENGINE_MODE=local`, takes de imagem usam o provider `local` (ex.: DreamShaper 8) e produzem assets com `meta.mock=false`, `provider=local`, `device`, `seed`, `steps`, `runtime`, `precision`, `memoryTier`, `quantizationBits` e `contextTokens`. Enquanto não houver pipeline de vídeo habilitado no runtime, takes de vídeo continuam apenas pelo provider `mock` (rotulados “Simulado”). Remover um modelo instalado (`DELETE /hub/models/:modelId`) apaga só os pesos; takes e projetos já gerados permanecem.
- **RN-075 (memória estilo LM Studio):** O runtime **não limita** um modelo à VRAM do usuário. Para cada take, monta um plano de memória usando a VRAM orçada (`RUNTIME_GPU_VRAM_GB`), a RAM disponível e o orçamento de contexto (`contextTokens`), e tenta nesta ordem de qualidade: 16 e 8 bits em `gpu_full` → `gpu_partial` (text encoder + UNet na GPU, VAE na CPU) → `ram` (CPU); depois 4 bits nos três tiers; por último 2 e 1 bits. Se um plano falhar por memória na execução, tenta o próximo automaticamente; o asset registra `memoryTier`, `quantizationBits` e `fallbackAttempts`.
- **RN-076 (quantização 16/8/4/2/1 bits):** O usuário pode fixar `quantization` (`auto` padrão, `16`, `8`, `4`, `2`, `1`) no Avançado do Gerador (parâmetro do catálogo). Recomendação validada na RX 580: **16 e 8 bits** são utilizáveis e o 8 bits é visualmente equivalente ao fp16 com menos memória; **4 bits** é experimental e degrada a imagem (rótulo deixa claro); **2 e 1 bits** são experimentais e produzem ruído (para diagnóstico/teste, não para entrega). A escolha do usuário é respeitada nos bits, mas o runtime ainda escolhe o melhor tier de memória para esses bits.
- **RN-077 (mensagem de memória):** Só quando **nenhum** plano (GPU inteira, GPU parcial, RAM, com a quantização pedida/automática) couber ou todos falharem por memória, o take falha com `VRAM_INSUFFICIENT` e mensagem acionável em PT-BR (VRAM/RAM orçadas, tamanho dos pesos, dica de escolher 8/4/2/1 bits, reduzir resolução/etapas ou fechar programas). É erro de negócio: sem retry automático.
- **RN-078 (contexto em arquivo):** O contexto de cada take fica em arquivo JSONL em `storage/context/takes/<generationId>.jsonl` (snapshot do Cofre de Contexto do projeto, quando houver, + dados do take) e o histórico do projeto em `storage/context/projects/<projectId>.jsonl` (snapshot só quando o contexto muda — comparação canônica — + takes, sem duplicar em retry do mesmo `generationId`). O runtime recebe `contextFile` + `contextTokens`, lê o arquivo (não mantém o contexto em RAM) e considera o orçamento de tokens no plano de memória. Precedência: `contextTokens` explícito no take > `RUNTIME_CONTEXT_TOKENS` do `.env`. O arquivo do take é idempotente em retry; ids e escopos são validados e confinados em `storage/context` (sem traversal).
- **RN-079 (tiers experimentais):** `gpu_partial` é o plano oficial de “parte em cada memória” (GPU + CPU). `gpu_blocks` (streaming de blocos do UNet CPU↔GPU) é experimental, fica **fora** do automático (muito lento no DirectML) e só roda com `RUNTIME_FORCE_TIER=gpu_blocks` para diagnóstico.
- **RN-080 (explorador de modelos compatíveis):** o Hub só lista modelos que o runtime local executa (pipeline habilitado para o `kind`): imagem `sd15`, `sd15-lcm`, `sd-turbo`; áudio `piper`. Cada modelo real declara `recommended`, `specialties[]`, `recommendation`, `speed` e `licenseTier`, exibidos no Explorador (junto de peso, nº de arquivos, VRAM mínima ou “CPU — sem VRAM”, como roda, origem e licença). Modelo com pipeline não suportado aparece “Em breve” e **não** pode ser instalado (`pipelineSupported=false`); no Gerador/plan fica indisponível com `PIPELINE_UNSUPPORTED`. O download continua sendo só por ação explícita do usuário (Instalar/Retomar) e o Hub segue como único ponto de acesso à internet.
- **RN-081 (modelos carregados — estilo LM Studio):** o usuário pode **carregar** um modelo de imagem instalado escolhendo `quantization` (`auto|16|8|4|2|1`) e `contextTokens` (256–32768); o modelo fica residente na memória entre takes (mesmo processo/pipeline; `meta.reusedLoadedModel=true`, `meta.modelLoadedAt`). Vários modelos podem ficar carregados ao mesmo tempo se a soma das estimativas (`planVramBytes`/`planRamBytes`) couber no orçamento de VRAM/RAM; se não couber, a carga falha com `409 RUNTIME_MEMORY_FULL` e mensagem dizendo quais reservas existem — **não há ejeção automática** para abrir espaço (o usuário ejeta em Motor → Modelos carregados). Trocar bits/contexto de um modelo carregado recarrega-o. Geração de imagem sem carga prévia carrega sob demanda com a quantização/contexto do take. Modelo ocioso é descarregado após `RUNTIME_IDLE_UNLOAD_MS` (default 15 min; 0 = nunca). **Cancelar** ou estourar timeout durante um take mata o processo do modelo e o descarrega (próximo take recarrega); erro de geração que não seja de memória mantém o modelo carregado; erro de memória descarrega. Modelos de **áudio** não entram no pool (a voz escolhida é carregada sob demanda em ~1,5 s). O `load` exige `ENGINE_MODE=local` (`PROVIDER_MISMATCH` no modo simulado) e `RUNTIME_POOL_ENABLED=true` (`RUNTIME_POOL_DISABLED`).
- **RN-082 (novos modelos de imagem do catálogo):** `sd15-base` (SD 1.5 base, DPM++ karras, 20 passos padrão), `dreamshaper-8-lcm` (LCM, 4–8 passos, CFG 1–2, pesos fp32 ~4 GiB), `sd-turbo` (1–4 passos, CFG 0 sem classifier-free guidance, 512 px nativo, pesos fp16 ~2,4 GiB), `realistic-vision-51` (fotorrealismo, pesos fp32 ~4 GiB, prompt negativo recomendado). Como os demais modelos reais, cada um só entra com `install` exato do repositório, `licenseTier` e checklist/benchmark registrados (RN-070); a curadoria pode ser revista sem mudar código (YAML).
- **RN-083 (geração de narração / áudio TTS local):** novo tipo de take `audio` (modelo `kind: audio`, modo `t2a` “Texto para narração”, sem mídia; texto obrigatório até `maxChars=5000`; `prompt` vazio → `VALIDATION_ERROR` com mensagem de narração). Parâmetros do modelo `piper-pt-br`: `voice` (`faber`, `cadu`, `jeff`, `edresson`, `tugao`), `emotion` (`neutro`, `alegre`, `empolgado`, `serio`, `triste`, `calmo`, `suspense`, `sussurro`), `emotionIntensity` (0.3–1.0), `speed` (0.6–1.6×), `pitch` (−6..+6 semitons), `volume` (−12..+12 dB), `sentencePauseMs` (0–1500 ms). O runtime (`runtime/estudio_audio.py`, Piper ONNX em CPU, sem VRAM) aplica a emoção por **prosódia** (ritmo, tom, expressividade, dinâmica e pausas; intensidade mistura com o neutro), ajusta tom por reamostragem com compensação de duração e salva **WAV PCM 16-bit mono 22.050 Hz** (`result.wav` → asset `take_audio`, `mediaKind: audio`, meta com voz/emoção/intensidade/velocidade/tom/ganho/duração/taxa/trechos/caracteres). Emoção é aproximação de locução; **não há clonagem de voz** nesta versão. O modelo simulado `mock-audio` gera WAV de bipes marcado “Simulado” (disponível no modo mock e como fallback no modo local). O `eta` usa `textChars` (`6 + 0.045 * textChars`).
- **RN-084 (licenças de áudio e novos modelos):** Piper (`piper-tts`) é MIT; vozes do repositório `rhasspy/piper-voices`: `faber`, `cadu` e `jeff` são CC0; `edresson` é CC BY 4.0 (exige atribuição — manter crédito no README/sobre); `tugão` (pt-PT) verificar MODEL_CARD antes de uso comercial. `sd-turbo` usa a Stability AI Community License (`open_restricted`; uso comercial sujeito aos termos da Stability); `sd15-base`, `dreamshaper-8-lcm` e `realistic-vision-51` são CreativeML OpenRAIL-M (`open_restricted`). Pesos não são redistribuídos pelo instalador; o cliente baixa do repositório oficial pelo Hub.
- **RN-086 (vídeo real — AnimateDiff-Lightning):** o modelo `animatediff-lightning` (`kind: video`, `status: preview`, pipeline `animatediff`, licenças OpenRAIL-M do DreamShaper 8 e do AnimateDiff-Lightning) gera clipes de **2 a 10 s** (8 fps, 480p) a partir de texto, com 4 passos e CFG 1.0. Cada trecho de 2 s (16 quadros) é gerado nativamente em até 512 px (ex.: 512×288) e o runtime amplia via ffmpeg para 480p e codifica MP4 H.264; durações maiores são montadas em trechos de 16 quadros unidos por **cross-dissolve** (`video_segment_plan`/`merge_segment_frames`) preservando exatamente a duração pedida (meta: `frames`, `segments`, `segmentOverlaps`). Roda só em GPU (`gpu_full`; 16/8/4/2/1 bits; sem `gpu_partial`/CPU). O movimento é sutil (avaliação visual 3/5) — o catálogo e a UI deixam claro que é experimental e adequado a cenas simples. O `install` aceita `repo`/`revision` por arquivo (o motion adapter vem de `ByteDance/AnimateDiff-Lightning`).
- **RN-087 (segunda voz — Kokoro-82M):** o modelo `kokoro-pt-br` (`kind: audio`, Apache-2.0, pipeline `kokoro`) oferece as vozes pt-BR `pf_dora` (feminina), `pm_alex` e `pm_santa` a 24 kHz, em CPU, com a mesma personalização de voz/emoção/intensidade/velocidade/tom/volume/pausas do Piper. Pesos: `onnx/model.onnx` + `voices/<voz>.bin` (o runtime monta o npz de vozes ao carregar); o `eta` é `5 + 0.035 * textChars`. Vozes ausentes/não instaladas → `MODEL_UNAVAILABLE`; o modelo simulado `mock-audio` continua como rascunho.
- **RN-088 (LLM local para roteiro e QA dos projetos):** o modelo `qwen2.5-0.5b-instruct` (`kind: text`, pipeline `llm`, Apache-2.0, ~1 GB, CPU) é usado pelos Projetos quando `LLM_MODE=local` (roteiro) e/ou `QA_MODE=local` (QA); não aparece no Gerador nem entra no pool de modelos carregados. O contexto do projeto é lido do arquivo JSONL (RN-078) e resumido no prompt do sistema. O roteiro exige JSON (`scenes[]`); saída inválida tem 1 nova tentativa com instrução mais estrita e, persistindo, falha com `LLM_INVALID_OUTPUT` (sem publicar cenas quebradas); campos de exemplo copiados pelo modelo (prompt/título/negativo) são normalizados para valores utilizáveis. O QA combina o checklist objetivo (keyframe, clipe intermediário, duração, proporção, prompt, texto na tela) com o parecer do LLM (`score` 0–1 + comentário): check “avaliação do LLM local (coerência/contexto)” e nota final = média entre objetivo e LLM; aprovado se nota ≥ `minScore` e todos os checks ok. Modelo ausente/não instalado → `LLM_UNAVAILABLE` com instrução para instalar no Explorador. `LLM_MODE`/`QA_MODE=mock` mantêm o comportamento determinístico (testes/demonstração).
- **RN-089 (duração de vídeo ajustável):** a duração de vídeo no Gerador é sempre ajustável de **2 a 10 s** (slider do passo 2; padrão 4 s no modelo real e 5 s no simulado) — nunca fica travada em 2 s. No modelo real, o `eta` cresce por trecho (`38 + ceil(frames/16) * (steps*8 + 15)`) e cada trecho adicional aparece no progresso (“trecho i/n · passo s/S”). `timeoutSec` do modelo de vídeo real: 1800 s.
- **RN-090 (referências com visão local — imagens, vídeos e links):** no passo 4 do Gerador o usuário pode adicionar referências extras de qualquer tipo suportado: imagens (PNG/JPG/WEBP/GIF ≤ 10 MB), vídeos (MP4/MOV/WEBM/MKV/AVI ≤ 120 MB) e links http/https de páginas públicas. O upload é validado por assinatura mágica (não pelo header) e o limite é por tipo. A análise é feita por um VLM pequeno local (`smolvlm-256m-instruct`, Apache-2.0, ~513 MB, CPU): para imagens envia o arquivo; para vídeos extrai até `REFERENCE_MAX_FRAMES` (3) quadros via ffmpeg; para links busca título/descrição/imagem de capa (YouTube via oEmbed; demais páginas com limite ~2,5 MB e primeiro parágrafo como fallback) e analisa a capa. **O modelo é carregado em um processo por análise e descarregado ao final** (não entra no pool de modelos carregados; `POST /runtime/models/:id/load` o recusa). Sem o modelo instalado: imagem/vídeo → `409 VLM_UNAVAILABLE` com instrução para instalar no Explorador; link → salvo só com metadados (`engine: metadata`) + aviso (nunca falha por falta do VLM). A análise fica em cache (`asset.meta.analysis`/`link_references`) e só é refeita com `force: true`. Links para localhost, `.local`/`.internal`, IPs literais privados ou que resolvam para faixas privadas são bloqueados (`400 LINK_BLOCKED`); protocolos não http(s) ou URLs inválidas → `LINK_INVALID`. As descrições entram no prompt do take via `references[]` (até 8; deduplicadas; “Reference details: …”) respeitando `prompt.maxChars` — se faltar espaço, são resumidas ou ignoradas com aviso; narração (`kind: audio`) ignora referências com aviso. Áudio enviado como referência é aceito no upload, mas a análise automática ainda não está disponível (`UNSUPPORTED_MEDIA`).
- **RN-091 (Editor com timeline multi-faixa):** o Editor trabalha com projetos próprios (`editor_projects`) de proporção, resolução (480p/720p) e fps (24/30) definidos na criação. A timeline tem 3 trilhas: `video` (clipes de vídeo ou imagem da biblioteca), `text` (títulos com texto até 120 caracteres, tamanho pequeno/médio/grande e posição topo/centro/base; duração ≤ 30 s) e `audio` (narrações/músicas/efeitos). Cada clipe tem início na timeline, duração, trecho inicial (trim), velocidade 0,5–2× (vídeo/áudio), volume 0–2 (áudio) e nome; máximo 40 clipes. Assets precisam existir na biblioteca do usuário e ter tipo compatível com o clipe (`UNSUPPORTED_MEDIA`). A exportação (`POST /editor/:id/export`, job `editor_export`, lock `editor:<id>`) exige timeline não vazia (`NO_SCENES`), é exclusiva por projeto (`409 PROJECT_LOCKED` se já houver exportação ativa), roda no worker com ffmpeg (overlays + drawtext + atempo/volume/adelay/amix/alimiter) e gera um asset `export` (MP4 H.264 + AAC quando há áudio, faststart, 480p/720p, fps do projeto, duração = maior `início+duração`, limite 300 s) salvo na Biblioteca; sem ffmpeg → `FFMPEG_UNAVAILABLE`. Excluir um projeto com exportação ativa é bloqueado (`PROJECT_LOCKED`).
- **RN-092 (chaves de API opcionais — cofre local):** a ferramenta funciona 100% local sem nenhuma chave. As chaves de API são opcionais, ficam somente na máquina do usuário em `API/storage/secrets.json` (fora do `db.json`, fora do git, permissão restrita) e **nunca são devolvidas em texto claro** pela API (apenas `configured`, `masked` e `updatedAt`). A validação exige 8–500 caracteres sem espaços; provedores desconhecidos → `404 NOT_FOUND`. O token do Hugging Face só é enviado a hosts `*.huggingface.co` durante downloads do Hub (HEAD/GET), nunca a espelhos ou outros hosts. Recursos em nuvem só são acionados quando o usuário pede explicitamente (ex.: “Melhorar prompt” sem LLM local com chave configurada) e a resposta indica o modo usado (`local`, `cloud` ou `template`). Nenhuma chave real deve ser versionada em `.env.example`, docs ou repositório.
- **RN-093 (Melhorar prompt, Receitas e Auto-Tune):** “Melhorar prompt” (`POST /llm/enhance`) usa, nesta ordem: LLM local (quando `LLM_MODE=local`, saída limpa e limitada ao tamanho do prompt do modelo), nuvem somente se existir chave configurada (OpenRouter → OpenAI, timeout 25 s) ou template determinístico — sempre devolvendo `mode` e `note` para o usuário saber a origem. Receitas (presets) são por usuário, exigem nome (1–80), tipo (`image|video|audio`) e `modelId`, guardam prompt/negativo/avançado/áudio/formato e são reaplicadas ao rascunho do Gerador; excluir inexistente → `404`. Auto-Tune (`GET /engine/autotune`) apenas sugere (quantização, duração de vídeo, resolução, vozes, modelo de visão, contexto) com base em VRAM orçada, RAM e CPUs; aplicar é ação explícita do usuário no Gerador (não altera nada sozinho).
- **RN-094 (Modo Diretor e biblioteca global de personagens):** o Modo Diretor (`POST /projects/:id/run { autoApprove: true }`) executa o fluxo do projeto aprovando automaticamente cada gate **somente** quando o snapshot está completo (mesmas pré-condições da aprovação manual: `storyboardMissing`/`keyframesMissing`/`finalMissing` vazios), gravando `approvedBy: 'director'` e nota própria no gate; se faltar conteúdo, registra aviso e pausa no gate como no modo manual. Sem `autoApprove`, o comportamento manual (pausar e aguardar aprovação) é preservado; as aprovações continuam válidas por hash. A biblioteca global de personagens permite salvar (nome 1–80 + descrição ≤ 600 + até 10 referências visuais de assets existentes) e importar personagens para o Cofre de Contexto de qualquer projeto, sem duplicar pelo nome no mesmo projeto; `refAssetIds` inexistentes → `404`; exclusão é soft delete.
- **RN-095 (Editor 2.0 — transições, arrastar, frame para o Gerador e trilha):** clipes de vídeo/imagem aceitam `transition: 'none' | 'fade'` (padrão `none`): `fade` aplica fade-in/out de 0,3 s no canal alpha; sobreposto a outro clipe na mesma trilha funciona como cross-dissolve, sobre fundo preto como fade. Texto/áudio ignoram transição. No FRONT os blocos podem ser arrastados horizontalmente na timeline (encaixe de 0,25 s, início nunca negativo), salvando ao soltar; os campos numéricos/botões ±0,5 s continuam disponíveis. `POST /editor/:id/frame { clipId, timeSec? }` extrai um frame PNG de clipe de vídeo (clipe de imagem devolve o próprio asset) e cria um asset `reference` na biblioteca; clipes de texto/áudio → `400`; o FRONT leva o frame como `start_image` do Gerador. A aba Áudios do Editor aceita envio de trilha/música/SFX (WAV/MP3/OGG/FLAC/M4A, mesmo limite `UPLOAD_MAX_VIDEO_MB` e validação por assinatura mágica do upload geral).
- **RN-096 (upscale 2×/4× de imagem e vídeo):** `POST /assets/:assetId/upscale { factor: 2 | 4, engine?: 'auto' | 'lanczos' | 'realesrgan' }` (defaults `2` e `auto`) cria um job `asset_upscale` (mesmo lock por asset: `409 CONFLICT` se já houver ampliação ativa para aquele asset) e nunca altera o original: o resultado é um novo asset `kind: 'upscaled'` na biblioteca (`mediaKind` imagem/vídeo, `provider` `realesrgan` ou `ffmpeg`, `params { upscaleFactor, sourceAssetId, mediaKind, engine: 'realesrgan'|'lanczos', model }`, dimensões originais×fator quando detectadas). **Upscale neural opcional (imagens):** em `auto`, se `REALESRGAN_EXE` existir e houver o modelo `REALESRGAN_MODEL` (`.param`+`.bin` em `REALESRGAN_MODELS_DIR`, padrão `<pasta do exe>/models`) a imagem é ampliada pelo Real-ESRGAN ncnn Vulkan (`-s 2|4`); se o exe/modelo não estiver disponível ou falhar em `auto`, o job cai para ffmpeg/lanczos registrando aviso no log; `engine: 'realesrgan'` explícito sem exe/modelo → `400 VALIDATION_ERROR` citando `REALESRGAN_EXE`, e em vídeo → `400 VALIDATION_ERROR` (“amplia apenas imagens”). `engine: 'lanczos'` força o caminho ffmpeg; vídeos são sempre ffmpeg/lanczos (MP4 H.264 CRF 20 com áudio copiado ou reencodado em AAC). Áudio e imagens SVG simuladas são recusados com `400 UNSUPPORTED_MEDIA`; fator fora de 2/4 ou engine inválido → `400 VALIDATION_ERROR`; asset inexistente → `404`. Sem ffmpeg → job falha com `FFMPEG_UNAVAILABLE` (imagens com Real-ESRGAN disponível não dependem do ffmpeg para o upscale em si, mas o probe de dimensões e o fallback usam ffmpeg). O status do upscaler (disponível/exe/modelo/motivo) aparece em `/engine/status.upscaler` e no Motor.
- **RN-097 (projetos com mídia real e narração):** com `ENGINE_MODE=local` e modelos reais instalados, os Projetos preferem mídia real: keyframes por modelo de imagem (lado maior 512, 4–8 passos, 8 bits), movimento por AnimateDiff-Lightning (duração da cena limitada a 2–10 s, 8 fps, 8 bits) e narração TTS por cena (Piper preferido; Kokoro alternativa) mixada em AAC no vídeo final (APAD + shortest preserva a duração do vídeo). Sem modelo real utilizável (ou em `ENGINE_MODE=mock`), o fluxo continua simulado sem mudar o comportamento nem os testes. Como o projeto alterna modelo de imagem e de vídeo, se o pool recusar por memória (`RUNTIME_MEMORY_FULL`) o runner ejeta os modelos carregados e tenta mais uma vez automaticamente (o projeto usa um modelo por etapa, não vários ao mesmo tempo). Falha de TTS em uma cena gera aviso no job e o vídeo final segue sem aquela narração (não derruba o projeto); falha na geração real de keyframe/movimento marca a cena como `failed` com o erro do runtime. O nó de pós-produção padrão tem `tts: true`. Assets gerados de forma real carregam `mock: false` e `provider: 'local'` (o `redraw`/`post` preservam esses campos); o `final` fica `mock: false`/`provider: 'ffmpeg'` quando alguma cena é real e registra `params.narration`, `params.narrationModel` e `params.real`. O rerun por cena (`stage: keyframe|render`) também usa mídia real quando disponível (mesmas regras de passos/quantização/evict e `mock:false`/`provider:'local'`; redraw/pós preservam os campos reais); sem modelo real, continua simulado.
- **RN-098 (Editor — legendas SRT e dividir clipe):** o projeto do Editor aceita `subtitles` (SRT, até 20.000 caracteres), salvo por `PATCH /editor/:id`; na exportação o SRT é interpretado de forma tolerante (BOM/CRLF, horas opcionais, tags HTML removidas, blocos inválidos ignorados) e cada legenda é gravada com `drawtext` na base central (caixa semitransparente, ~42 caracteres por linha, até 4 linhas; no máximo 300 cues; cues fora da duração são recortados/ignorados). Sem `drawtext` no ffmpeg, a exportação sai sem legendas. “Dividir” no inspetor parte o clipe selecionado em dois no meio: o trecho da esquerda mantém início/transição/`trimStart`; o da direita começa em `início + duração da esquerda`, herda asset/texto/velocidade/volume, avança `trimStart` em `duração da esquerda × velocidade` (apenas vídeo/áudio) e começa com transição `none`; mínimo de 0,25 s por parte e botão indisponível para clipes com menos de 0,6 s. A operação é um PATCH comum de `clips` (validação e versão do servidor continuam valendo).
- **RN-099 (transcrição automática — Whisper local/STT para legendas SRT):** `POST /editor/:id/subtitles/transcribe` transcreve um clipe de **áudio** da timeline (o `clipId` informado ou o primeiro clipe de áudio por `startSec`) usando o modelo `whisper-base` (`kind: 'speech'`, pipeline `stt`, ~290 MB, CPU, Apache-2.0), carregado em **um processo por transcrição** e descarregado ao final (não entra no pool de modelos carregados; recusa no `/runtime/models/:id/load`). O áudio pode ser WAV (lido direto) ou outro formato suportado pelo ffmpeg (convertido para 16 kHz mono). O SRT gerado (marcações `-->`, timestamps por trecho; trechos sem fim usam o anterior/duração do áudio) é limitado a 20.000 caracteres e salvo em `project.subtitles` por padrão (`save:false` apenas devolve o resultado). `language` padrão `pt`. Clipes inexistentes → `404`; clipe que não é áudio ou projeto sem clipe de áudio → `400 VALIDATION_ERROR`; modelo ausente/não instalado → `409 STT_UNAVAILABLE` com instrução para instalar no Explorador; sem fala reconhecida → `422 STT_INVALID_OUTPUT`. A transcrição é uma sugestão editável: o usuário pode revisar a textarea antes de exportar; a gravação no vídeo segue as regras de legendas (RN-098).
- **RN-100 (licença offline Ed25519 e produção local):** a licença é uma chave `EL1.<payload>.<assinatura>` assinada com Ed25519 e verificada **sem internet** com a chave pública configurada (`LICENSE_PUBLIC_KEY`) ou a pública padrão embutida; a chave privada nunca é versionada nem exposta pela API (gerada por `scripts/license-keygen.mjs` em `storage/keys/`, gitignored). O payload traz `id`, `holder`, `plan` (`trial|pro|team`), `issuedAt`, `expiresAt` (nulo = sem expiração) e, opcionalmente, `machine` (impressão digital da máquina, 16 hex em 4 grupos derivada localmente de hostname/plataforma/arquitetura/CPU) e `features`. Regras: chave inválida/adulterada/assinada por outra chave/schema inválido/formato errado → `400 LICENSE_INVALID` sem gravar; máquina diferente → `LICENSE_INVALID` com motivo `machine` (a mensagem informa a impressão digital atual); expirada → recusada na ativação (`expired`) e marcada como `expired` se estava salva; `trial` é status próprio com `daysLeft`. Licença válida é salva em `storage/license.json` (fora do `db.json`, permissão restrita) e pode ser removida (`DELETE /license`). Nesta versão `LICENSE_ENFORCEMENT` (`off|warn|strict`, padrão `off`) é informativo: **nenhum recurso é bloqueado sem licença**; a UI (Configurações → Licença) mostra status, impressão digital e ativação. Produção local: `SERVE_FRONT=true` faz a própria API servir `FRONT/dist` (index, assets e fallback `index.html` para rotas da SPA em GET/HEAD), sem interceptar `/api` e `/files`; POST/outros em rotas desconhecidas continuam em 404 JSON. O instalador `scripts/install.ps1` automatiza dependências/build/runtime/`.env`/atalho `.bat`, sem sobrescrever um `.env` existente nem a chave privada.
- **RN-101 (modelos sem filtro de conteúdo — comunidade/18+):** o catálogo pode marcar modelos com `unfiltered: true` (campo booleano, padrão `false`): eles aparecem no Explorador com badge “Sem filtro · 18+”, filtro “Sem filtro (18+)”, aviso de uso responsável e o mesmo selo no Gerador. Os pipelines de imagem/vídeo do runtime não usam safety checker (`safety_checker=None`, `requires_safety_checker=False`; SDXL sem watermarker) e o app não filtra prompts; a responsabilidade pelo conteúdo gerado é do operador. Uso permitido apenas por maiores de 18 anos, com conteúdo legal e consentido; proibido conteúdo com menores, pessoas reais sem consentimento ou ilegal; a licença de cada modelo (Apache-2.0, OpenRAIL-M, Stability Community License etc.) continua valendo. Opções incluídas: `josiefied-qwen2.5-0.5b-abliterated` (LLM sem filtro, Apache-2.0, configurável via `LLM_MODEL`), `majicmix-realistic-v7` (SD 1.5 comunitário, OpenRAIL-M) e `juggernaut-xl-v9` (SDXL comunitário, OpenRAIL-M). Nenhuma chave/conteúdo sai da máquina.
- **RN-102 (dimensões personalizadas de imagem):** em takes de imagem (`kind: 'image'`), `params.width` e `params.height` (px) podem ser enviados no plano/geração e têm precedência sobre `aspectRatio`+`resolution`. Regras: os dois valores são obrigatórios (só um → aviso e fallback para proporção+qualidade); faixa 64–2048 px (`IMAGE_CUSTOM_MIN_SIDE`/`IMAGE_CUSTOM_MAX_SIDE`), arredondados para múltiplos de 8 (`IMAGE_CUSTOM_STEP`), com aviso “Dimensões ajustadas para W×H px” quando alterados; não numéricos → fallback com aviso; vídeos ignoram `width`/`height` com aviso (“só valem para imagem”). O plano devolve `resolved.width/height` e `params.width/height` e o take persiste as dimensões resolvidas. No FRONT, o passo ② de imagem oferece “Dimensões personalizadas” (checkbox, inputs 64–2048/passo 8, presets e sugestão a partir da proporção×qualidade) e desabilita proporção/qualidade enquanto ativo; o resumo mostra “W×H px”.
- **RN-103 (modelos grandes quantizados e alvo de 80% da VRAM):** `RUNTIME_GPU_VRAM_GB` representa a VRAM total da GPU e `RUNTIME_VRAM_TARGET_PERCENT` (padrão 80, faixa 30–100) é o máximo da VRAM que o plano de memória pode ocupar — o runtime calcula `vram_budget = VRAM × percentual/100` (ex.: 8 GB → 6,4 GB) antes de escolher bits/tier; o alvo aparece em `/engine/status`, `/runtime/models`, no Motor e no Auto-Tune. Modelos maiores que 2 GB (ex.: SDXL ~6,94 GB fp16) devem caber via quantização: no modo automático o runtime testa 16 bits e, se não couber no alvo, 8 bits (~3,5 GB de pesos para SDXL, ~4,8 GB de plano), depois 4/2/1 bits, antes de recorrer a tiers mais lentos/RAM. O pipeline `sdxl` (StableDiffusionXLPipeline) suporta texto→imagem com quantização em UNet e nos dois text encoders; modelos SDXL quantizados carregam componente por componente (UNet → quantiza → GPU; depois CLIP-L e OpenCLIP-bigG) para reduzir o pico de RAM. i2i SDXL não é suportado nesta versão (erro claro). `sdxl-turbo` (Stability AI Community License) e `juggernaut-xl-v9` (OpenRAIL-M, comunidade) são as opções SDXL do catálogo.
- **RN-085 (timeouts e erros de áudio):** narração tem `timeoutSec=600` por take (Piper roda ~7× mais rápido que o tempo real em CPU) e `RUNTIME_TIMEOUT_MS` como limite do processo; texto vazio/inválido → `VALIDATION_ERROR`; voz não instalada → `MODEL_UNAVAILABLE` (409, mensagem para instalar o modelo de narração no Hub); falha de síntese → `ENGINE_UNAVAILABLE`; cancelar mata o processo e não publica asset. O arquivo de contexto do take (`storage/context/takes/<id>.jsonl`) é gravado também para narrações.

---

## 11. Suporte e SLA

- **Pro:** e-mail, resposta em até 2 dias úteis; correções de bug em versões menores; atualizações do ano inclusas.
- **Studio:** prioridade (1 dia útil), instalação assistida remota de 2 h inclusa; templates de nicho.
- **Suporte não cobre:** configuração de hardware/overclock, modelos/checkpoints customizados não suportados, prompts do usuário, problemas de internet/login de contas de terceiros (não usamos), ou “qualidade artística” do vídeo.
- **Diagnóstico:** o app gera `diagnostico.json` (versões, modos, runtime local — python/dispositivo/libs —, modelos instalados, ffmpeg, últimos erros sem conteúdo sensível) para anexar em chamados.

---

## 12. Critérios de aceite do MVP (Fase 2 concluída)

O MVP está aceito quando, em uma máquina de desenvolvimento (sem GPU, **modo mock**), for possível:

**Gerador Guiado e takes (Fase 1)**
1. Abrir o app direto em `/generate`, sem login/senha (usuário local único); recarregar a página e reiniciar a API preservam takes, assets e rascunho do formulário (persistência em `storage/db.json` + `localStorage`); arquivo `db.json` corrompido gera backup e não derruba o boot.
2. Abrir o app e cair direto em `/generate`; o **Gerador Guiado** mostra os 5 passos com padrões inteligentes; dá para gerar sem abrir “Avançado” e sem tocar em nada além do prompt; nenhum termo técnico de nós/sampler aparece na visão básica.
3. Gerar uma **imagem** e um **vídeo de 5 s** em mock passando por tipo → formato → modelo → referências (opcional) → prompt; o take aparece na hora em “Na fila”, progride com % + etapa + ETA/“estimativa” e termina com player/imagem; recarregar a página no meio mantém o take e o progresso.
4. Enviar uma **referência** por clique/arrastar/Ctrl+V (PNG/JPG/WEBP ≤ 10 MB), gerar um take em modo com imagem inicial (i2v/i2i) e ver a referência aplicada; upload inválido mostra erro claro; mídia obrigatória ausente → `MEDIA_REQUIRED`.
5. Cancelar um take na fila e outro em execução → `cancelled` sem asset; “Baixar”, “Repetir” (mesma seed) e “Variar seed” funcionam; take concluído aparece na **Biblioteca**; excluir remove da lista.
6. Modelo indisponível aparece desabilitado com motivo (`unavailableReason`); trocar de modelo que não suporta o formato ajusta com aviso inline (nunca em silêncio); cota de 10 jobs ativos → `429 QUEUE_LIMIT_REACHED`.
7. Em `mock`, todo take tem selo/faixa “Simulado” e `meta.mock=true`; sem ffmpeg, take de vídeo falha com `FFMPEG_UNAVAILABLE` (não finge vídeo); `progress=100` só depois do asset salvo.

**Projetos e garantia de contexto (Fase 2)**
8. Criar projeto com contexto e formato; editar cenas manualmente; reordenar e excluir. O grafo padrão é criado com o projeto; `PUT /workflow` rejeita ciclos e grafos inválidos (`WORKFLOW_INVALID`/`WORKFLOW_CYCLE`) — o canvas **não** é requisito do MVP (é modo avançado da Fase 4).
9. Rodar o fluxo e **parar no gate de roteiro**; tentar aprovar keyframes sem keyframes → `GATE_NOT_READY`.
10. Aprovar roteiro; editar uma cena → aprovação invalidada (hash diverge, gate volta a `pending`).
11. Reaprovar e rodar: keyframes gerados (mock SVG) → para no gate de keyframes.
12. Aprovar keyframes e rodar: movimento, redesenho, QA e pós por cena → montagem (`final.mp4` via ffmpeg) → para no gate final.
13. Aprovar corte final e rodar de novo → projeto `completed`; só então a UI mostra “Entrega concluída”.
14. Rejeitar um gate com motivo, editar e reaprovar; rerun de uma cena (“keyframe” e “render”) funciona e invalida o final. “Salvar no projeto” a partir de um take vincula o asset à cena/referência e ele passa a entrar no hash.
15. Lock: dois `POST /run` simultâneos → um cria job, outro recebe `409 PROJECT_LOCKED`; job de take e job de projeto convivem na mesma fila FIFO sem se atropelar.
16. Cancelar job na fila e job em execução (para entre etapas) sem corromper estado.

**Transversal**
17. Arquivos: `GET /files/*` só serve `assets/local/...` (bloqueia `..`/encode e qualquer caminho fora de `STORAGE_DIR`) → `404`; exclusão de take remove os assets de saída não referenciados por projeto.
18. `npm run typecheck`, `npm run build` e `npm test` verdes em API e FRONT; suíte cobre catálogo (YAML válido/inválido, `plan`), render de template/mapping (mesmo sem GPU, com casos sintéticos), progresso 0–90/90–100, hash, workflow, gates, auth, takes mock e fluxo mock ponta a ponta.

**Fora do escopo do MVP (não bloqueia aceite):** motor ComfyUI real (Fase 3), LLM/QA reais, licença/pagamento e instalador (Fase 4), canvas avançado (Fase 4, atrás de flag), TTS/legendas reais, integração YouTube (Fase 5), modelos reais no catálogo.

---

## 13. Métricas de produto e negócio (acompanhar sem telemetria intrusiva)

- **Ativação (primeiro take):** % de trials que geram o primeiro take em ≤ 5 minutos após abrir o app pela primeira vez (meta ≥ 70%) — mede a simplicidade do Gerador Guiado.
- **Ativação (projeto):** % de trials que completam um projeto até `completed` em ≤ 7 dias (meta ≥ 40%).
- **Conversão trial → pago:** meta ≥ 15–25% com instalação assistida e conteúdo orgânico.
- **Retenção anual:** meta ≥ 60% na renovação.
- **Suporte:** tickets por licença/mês ≤ 0,5; tempo de primeira resposta dentro do SLA ≥ 90%.
- **Qualidade percebida:** % de cenas aprovadas na primeira rodada de QA (meta ≥ 80–90%); nº médio de refações por cena (meta ≤ 1,5).
- **CAC payback:** ≤ 6 meses no Pro; LTV/CAC ≥ 3.
- **Técnico (local, opt-in):** taxa de jobs/takes falhos por código de erro; taxa de takes concluídos sem erro (meta ≥ 95% em mock, ≥ 90% em GPU real); tempo médio por take e por cena por GPU (benchmark interno com RX 580 2048SP 8 GB / RX 6800 / RTX 3060); % de takes gerados sem abrir “Avançado” (meta ≥ 80%).

---

## 14. Decisões registradas (ADR de negócio)

| # | Decisão | Motivo |
|---|---|---|
| BN-001 | Não copiar pool de contas da VIDEOAPI | Violação de ToS, risco jurídico, negócio frágil; margem vem de licença, não de arbitragem. |
| BN-002 | Preço por licença anual, sem créditos | GPU é do cliente; zero custo marginal de inferência; alinhamento com “contexto garantido, sem pressa”. |
| BN-003 | Garantia = processo (gate por hash + QA + refação no escopo) | Não é possível prometer estética determinística de modelo generativo; é possível prometer aderência ao aprovado. |
| BN-004 | Trial com marca d’água e sem cartão | Reduz atrito e abuso; trial de 7 dias como avaliação real do fluxo. |
| BN-005 | ComfyUI via HTTP, nunca embutido | Evita obrigações GPL e simplifica atualização do motor. |
| BN-006 | Sem marketplace de modelos na v1 | Foco em fazer o fluxo ponta a ponta funcionar; modelos vêm do ComfyUI do cliente. |
| BN-007 | Modo mock explícito e marcado | Permite desenvolver/validar o produto sem GPU e sem enganar o usuário. |
| BN-008 | Dados 100% locais por padrão | Privacidade é pilar de venda para criadores e empresas. |
| BN-009 | Gerador Guiado é a porta de entrada; canvas de nós só na Fase 4, atrás de flag | Validação em SwarmUI/InvokeAI/Fooocus/Opsis: a maioria dos usuários nunca usa o grafo; simplicidade reduz churn e tempo até o primeiro resultado. |
| BN-010 | Take é entidade própria, sem projeto obrigatório | Gerar precisa ser imediato; garantia de contexto é opt-in via projeto. Evita “projeto fantasma” e atrito no primeiro uso. |
| BN-011 | Modelo é dado (YAML + workflow JSON + map YAML) | Adicionar modelo sem alterar código; licença e limites ficam explícitos por arquivo; testável sem GPU. |
