# Arquitetura — Estúdio Local

> Produto: estúdio de vídeo **local** com **garantia de contexto**.
> Stack: React (Vite) + TypeScript no front; Node.js + TypeScript no back.
> Modelo arquitetural: adaptado do projeto `../AUTOMATIZE` (camadas Router → Controller → Service → Repository → persistência, providers por ambiente, fila com worker embutido, front com React Query + Zustand + Axios).
> **Ajustes desta instalação:** sem login/senha (usuário local único `local`), persistência em **arquivo JSON local** (`API/storage/db.json`, escrita atômica) em vez de MongoDB, e GPU de referência para testes = **AMD Radeon RX 580 2048SP (8 GB)**. O código de `API/` e `FRONT/` já implementa as **Fases 0, 1, 2 e 3A** descritas aqui (projetos, gates por hash, workflow mock, salvar take no projeto, **Hub de Modelos** e **runtime local próprio** com DreamShaper t2i/i2i no DirectML).
>
> **Sem ComfyUI.** O motor é nosso: Hub de downloads + processo Python filho (`runtime/estudio_runtime.py`). Onde este documento citar “ComfyUI” em seções históricas de pesquisa, vale o disposto no §9: integração externa foi **descartada**; só usamos repositórios públicos de pesos (ex.: Hugging Face) no momento do install.

---

## 1. Visão geral e princípios

### 1.1 O que estamos construindo

Um software instalado na máquina do cliente (que tem GPU; referência de testes: **RX 580 2048SP 8 GB**; alvo também RX 6800 16 GB / RTX 3060 12 GB) que oferece — **sem login, sem nuvem, sem banco instalado**:

1. **Gerador Guiado** (tela padrão `/generate`): o usuário escolhe o tipo (Vídeo ou Imagem) → tamanho e tempo → modelo → referências (opcional) → prompt → gera e acompanha a barra de progresso (etapa, ETA, prévia). Sem nós, sem jargão. O resultado é um **take**.
2. **Cofre de Contexto** por projeto: briefing, estilo, personagens, produtos, restrições, proporção, duração e textos.
3. **Projetos com garantia de contexto**: briefing → roteiro → aprovação → keyframes → aprovação → movimento → redesenho → QA → pós → montagem → aprovação final. Por baixo roda um grafo de nós (motor); o usuário vê etapas e abas, não um canvas. Canvas de nós é apenas **modo avançado opcional** (Fase 4, desligado por padrão).
4. **Portões de aprovação com hash**: o cliente aprova um snapshot; se o conteúdo mudar, a aprovação é invalidada automaticamente.
5. **Fila local**: o worker usa a GPU em série (um job por vez), sem se preocupar com tempo.
6. **QA de aderência**: checagem automatizada de cada cena contra o checklist aprovado.
7. **Entrega rastreável**: cada asset guarda provedor, modelo, seed, parâmetros, duração, resolução e se é `mock`.

### 1.2 Princípios

| Princípio | Implicação prática |
|---|---|
| **Simplicidade radical na superfície** | O usuário nunca precisa ver um nó. Cinco passos no gerador; no projeto, abas e etapas. Poder vai para o catálogo/motor, não para o formulário. |
| **Modelo é dado, não código** | Adicionar modelo = YAML do modelo + workflow JSON + `.map.yaml`. O código não conhece “Wan” nem “SDXL”. |
| **Progresso honesto** | % real do nosso runtime local quando há step reportando (stdout JSON por linha); senão ETA rotulado como estimativa; mock rotulado “Simulado”; 100% só depois de salvar o arquivo. |
| **Garantia de contexto acima de velocidade** | O fluxo para em portões de aprovação; nada pesado roda sem aprovação da etapa anterior. |
| **Local-first e zero instalação de banco** | Dados, assets, fila e “banco” (arquivo JSON) rodam na máquina do cliente. Nuvem só para baixar modelos/LLM ou validar licença (Fase 4). |
| **Um único usuário local** | App de uso único na máquina: sem cadastro/login/sessão. Todo dado pertence ao usuário local fixo (`userId = 'local'`), mantendo o campo para uma futura edição multiusuário. |
| **Orçamento de VRAM explícito** | Catálogo declara `minVramGb`; com 8 GB de referência, só ofertamos modelos que caibam (ou degradam com segurança: 480p/rascunho). |
| **Determinismo rastreável** | Seed, prompts, parâmetros e versões de asset são persistidos; refazer uma cena usa os mesmos insumos. |
| **Uma GPU, um job** | `MAX_CONCURRENT_JOBS=1` por padrão; o worker carrega/descarrega modelos em série. |
| **Adaptadores por ambiente** | Motor, LLM, QA, storage e FFmpeg são interfaces com implementação `mock` e real. |
| **Validação fail-closed** | Toda entrada é validada com Zod; mídia só do próprio storage; upload validado por assinatura; licença inválida bloqueia escrita (Fase 4). |
| **Idempotência e retomada** | Jobs e nós são idempotentes: rodar o fluxo de novo pula o que já está satisfeito. |
| **Nada de conta de terceiros** | Não existe pool de contas, login compartilhado ou API key de terceiros embutida. |

---

## 2. Diagrama de componentes

```mermaid
flowchart LR
  subgraph Cliente["Máquina do cliente (local)"]
    direction TB
    subgraph Front["FRONT — React + Vite + TS"]
      UI["Páginas e componentes<br/>(Gerar, Biblioteca, Projeto, Jobs, Motor)"]
      RQ["TanStack Query + Zustand"]
      AX["apiClient (Axios, sem login)"]
      UI --> RQ --> AX
    end

    subgraph API["API — Node.js + Express 5 + TS"]
      RT["Routers /api/v1"]
      CT["Controllers"]
      SV["Services (regras de negócio)"]
      RP["Repositories (única camada que fala com o JSON store)"]
      WK["Worker de fila<br/>(embutido no processo)"]
      EN["EngineService<br/>orquestra nós do workflow<br/>+ catálogo e takes"]
      PR["Providers<br/>Engine (mock|local runtime)<br/>Hub de Modelos (download)<br/>LLM/QA (mock|local)<br/>Storage local<br/>FFmpeg"]
      RT --> CT --> SV --> RP
      SV --> EN --> PR
      WK --> EN
      WK --> RP
    end

    subgraph Infra["Infra local"]
      DB[("storage/db.json<br/>(arquivo JSON local)")]
      FS[("storage/assets<br/>storage/tmp")]
      MODELS[("models/<modelId><br/>pesos baixados pelo Hub")]
      RT["Runtime local (processo Python filho)<br/>runtime/estudio_runtime.py<br/>torch/diffusers · DirectML ou CPU"]
      FF["ffmpeg"]
    end

    AX -->|HTTP /api/v1| RT
    RP --> DB
    PR --> FS
    PR --> MODELS
    PR -->|spawn stdio JSON| RT
    PR -->|spawn| FF
    HUB["Hub de Modelos"] -->|download só ao instalar<br/>HTTPS repositório público| HFS[("Hugging Face / espelho")]
    API --> HUB
  end

  LIC["Servidor de licença (opcional, Fase 4)<br/>emite chave Ed25519"] -.->|ativação/renovação| API
```

### 2.1 Fluxo de uma requisição

```mermaid
sequenceDiagram
  participant F as FRONT
  participant R as Router
  participant C as Controller
  participant S as Service
  participant Rep as Repository
  participant M as storage/db.json
  participant W as Worker
  participant E as Engine/Provider

  F->>R: POST /api/v1/generations (ou POST /projects/:id/run)
  R->>C: (usuário local fixo — sem login)
  C->>S: create(userId='local', payload)
  S->>Rep: valida plano/catálogo + cota/lock ativo
  S->>Rep: cria take + job {status:'queued', lockKey:'generation:<id>'}
  Rep->>M: insert + gravação atômica (.tmp → rename)
  S-->>C: take
  C-->>F: 201 { success:true, data:{ generation } }
  loop polling de WORKER_POLL_MS (300–400 ms) / UI 1 s
    W->>Rep: claimNext() atômico (FIFO) → running
    W->>E: provider.run (mock | local runtime)
    E-->>W: progresso/etapas
    W->>Rep: atualiza take/job/assets
  end
  F->>R: GET /api/v1/generations/:id (a cada 1 s enquanto ativo)
  R-->>F: status, progresso, outputAssets, error
```

---

## 3. Stack e decisões técnicas

| Camada | Escolha | Motivo |
|---|---|---|
| Front | React 19, Vite 8, TypeScript, Tailwind CSS v4 | Padrão do `AUTOMATIZE`; build rápido e design tokens em CSS. |
| Roteamento | React Router 7 | Rotas com code-splitting por página; `/` redireciona para `/generate`. Sem guardas de login. |
| Estado servidor | TanStack Query 5 | Cache, polling (`refetchInterval`), invalidação após mutações. |
| Estado do formulário | Zustand com `persist` | `generationDraftStore` (rascunho do Gerador Guiado: tipo, formato, modelo, prompt, avançados e ids de mídia). |
| HTTP | Axios | `toApiError` em PT-BR; sem interceptors de autenticação/refresh. |
| Canvas (avançado) | `@xyflow/react` (lazy, Fase 4) | Só para o modo avançado opcional do grafo do projeto; fora do bundle inicial e desligado por padrão. |
| Back | Node.js 20+, Express 5, TypeScript 6 (ESM `NodeNext`) | Mesmo modelo do `AUTOMATIZE`: imports com `.ts`, `tsx` em dev. |
| Validação | Zod 4 | Env, schemas de payload, catálogo e workflow; erros 400 estruturados. |
| Persistência | **Arquivo JSON local** (`API/storage/db.json`) com cache em memória, escrita atômica (`.tmp` + rename) e fila de escrita serializada | Zero instalação de banco; uso único; fácil backup (é um arquivo). Repositórios isolam o acesso para permitir trocar por SQLite/Mongo no futuro. |
| Locks/fila | Claim síncrono em processo (`claimNext`, FIFO) + `lockKey` por projeto/take | App de um processo só (`MAX_CONCURRENT_JOBS=1`); sem corrida dentro do processo. |
| Login | **Não existe** | Uso único local: `LOCAL_USER_ID = 'local'`; sem `tb_users`, sem JWT, sem tela de login. |
| Segurança | helmet, cors allowlist, express-rate-limit, validação de upload por assinatura, `spawn` com array de args | Sem senha para proteger; foco em validação de entrada, confinamento de caminhos e privacidade. |
| Engine | **Runtime local próprio:** processo Python filho (`runtime/estudio_runtime.py`) com torch/diffusers + DirectML/CPU, controlado por `spawn` com protocolo JSON por linha no stdout | Sem ComfyUI e sem serviços externos em runtime; controle total do nosso serviço; progresso real por passo e cancelamento por kill. |
| Hub de modelos | Download HTTPS feito pela própria API (`fetch` + stream) direto de repositórios públicos (Hugging Face), com `.part`+`Range`, tamanho/sha256, progresso e retomada | O cliente baixa os modelos uma vez, de graça, e depois gera offline. Único acesso à internet, e só ao instalar. |
| Catálogo | `API/catalog/models/*.yaml` (`install` + `runtime` para modelos reais) parseados com `yaml` e validados com Zod; loader/schema/plan em `API/src/catalog/`; hot-reload por mtime | Modelo é dado; adicionar modelo não exige mudar código. Formulário do gerador é derivado do schema. |
| Upload | `multer` (multipart) + validação de MIME/tamanho + storage local | Referências (imagem inicial etc.) enviadas pelo usuário. |
| Tempo real | Polling curto (1 s) nas rotas de take/job; progresso do runtime chega por stdout JSON do processo filho | Simples e robusto; sem WebSocket no app. |
| LLM | Endpoint OpenAI-compatível (LM Studio, llama.cpp, Ollama) | Local e opcional; `mock` para dev. |
| Vídeo | ffmpeg via `child_process.spawn` | Concat, reencode, resolução/fps, extração de frame para QA. |
| Testes | Node test runner + `tsx` (API: unitários + integração HTTP real em porta efêmera, DB `:memory:` e storage temporário) e Vitest (FRONT) | Sem dependências nativas; seguindo o padrão de scripts do `AUTOMATIZE`. |

### 3.1 Decisões arquiteturais (ADRs resumidos)

- **ADR-001 — Persistência em arquivo JSON local, não MongoDB.** Decisão do dono do produto: uso único local, sem nuvem e sem banco para instalar. `API/storage/db.json` guarda `{ schemaVersion, collections: { generations, assets, jobs, … } }` com gravação atômica (`db.json.tmp` → rename) e escrita serializada; em testes, `DATA_FILE=:memory:`. Trade-off: sem queries complexas/índices — aceitável para um usuário; os repositórios isolam a persistência para uma troca futura (SQLite/Mongo) sem tocar em services/controllers.
- **ADR-002 — Fila no próprio processo/JSON, sem Redis.** Volume local é baixo (1 GPU). Um único processo API + worker: `claimNext()` síncrono (FIFO por `queuedAt`) + `lockKey` (`project:<id>` / `generation:<id>`) garantem um job ativo por projeto/take sem corrida. Cota de takes ativos por usuário checada no service.
- **ADR-003 — Worker no mesmo processo da API.** Simplicidade de instalação. `WORKER_ENABLED=false` permite rodar só a API; para escalar, o worker pode virar processo separado sem mudar contrato (ele só usa os repositories).
- **ADR-004 — O grafo de nós é a fonte da verdade da execução dos projetos, mas não é a interface.** O worker percorre o grafo salvo no projeto; nós desconhecidos/nota são ignorados; ramificações não são suportadas na v1 (primeiro caminho de saída). A UI padrão mostra abas/etapas; o canvas só aparece no modo avançado (Fase 4). Takes avulsos do Gerador Guiado não usam grafo: executam um template do catálogo direto (`GenerationRunner`).
- **ADR-005 — Aprovação por hash de snapshot.** Nenhuma aprovação vale para conteúdo diferente do aprovado; editar briefing/cena invalida gates a jusante naturalmente.
- **ADR-006 — Engine `mock` explícito.** Todo asset gerado em mock carrega `meta.mock=true` e aparece marcado na UI. Não pode ser confundido com render real.
- **ADR-007 — Sem créditos.** O cliente paga licença; a GPU é dele. Nada de medidor de crédito, reserva ou estorno por geração.
- **ADR-008 — Licença validada localmente.** Chave Ed25519 verificada com chave pública embutida; validação online só para ativar/renovar; tolerância offline de 7 dias.
- **ADR-009 — Gerador Guiado é a porta de entrada; canvas é opcional e tardio.** A jornada padrão é: tipo → tamanho/tempo → modelo → referências → prompt → progresso. O canvas de fluxo (`@xyflow/react`) só entra na Fase 4, atrás de `VITE_ADVANCED_WORKFLOW=true`, com carregamento lazy (não vai para o bundle inicial). Decisão validada pelo comparativo com SwarmUI, InvokeAI, Fooocus e Opsis (`COMPARATIVO_OPEN_SOURCE.md`).
- **ADR-010 — Take é uma entidade própria (`tb_generations`).** Gerar avulso não exige projeto e não cria projeto oculto. O take guarda modelo, modo, prompt, parâmetros normalizados, referências, status/progresso e assets de saída; pode ser repetido, virado referência, baixado ou salvo em projeto.
- **ADR-011 — Catálogo de modelos como dados versionados.** `catalog/models/<id>.yaml` com schema de UI/params/modos/rotas/eta + `install` (repo público e lista de arquivos) + `runtime` (pipeline/precisão). Loader tolerante: arquivo inválido gera aviso em `/engine/status` e não derruba o servidor. O formato ComfyUI (`workflows/*.json` + `.map.yaml`) estudado no comparativo **não é usado**.
- **ADR-012 — Progresso com fonte de verdade.** Em `local`: o runtime Python emite JSON por linha (`progress` por passo de sampler, `log`, `result`, `error`); o provider mapeia para 3–94% reais (loading/sampling) + 96% ao salvar; fallback = ETA do catálogo rotulado “estimativa”; em `mock`: ticks rotulados “Simulado”. Nunca exibir 100% antes de persistir o asset.
- **ADR-015 — Hub de modelos próprio, sem ComfyUI.** A API baixa os pesos direto de repositórios públicos (Hugging Face; espelho opcional) para `MODELS_DIR/<modelId>/`, com retomada, integridade e remoção. A inferência roda no processo Python filho do próprio Estúdio (torch/diffusers + DirectML/CPU). Nenhum serviço de terceiros é consultado em tempo de geração; o único acesso à internet é o download pedido pelo usuário.
- **ADR-013 — Sem login/senha.** O produto é instalado na máquina do dono e usado por uma pessoa; autenticação só adicionaria atrito. Todo documento carrega `userId = 'local'` (constante `LOCAL_USER_ID`) para preservar o formato; rotas não têm middleware de auth. Se um dia virar multiusuário, basta preencher `userId` real e adicionar o middleware.
- **ADR-014 — GPU de referência de 8 GB (RX 580 2048SP).** O catálogo declara `minVramGb` e o runtime cai para CPU se não houver DirectML; falta de memória vira `VRAM_INSUFFICIENT` acionável. Vídeos longos só via projeto (cenas curtas montadas); nada de prometer 720p/1080p “one-shot” em 8 GB.

---

## 4. Estrutura de pastas

```
VIDEOS E POSTS/
├─ docs/                       # esta documentação
├─ API/
│  ├─ package.json
│  ├─ tsconfig.json / tsconfig.test.json
│  ├─ .env.example             # sem segredos reais
│  ├─ catalog/                 # DADOS versionados (não é código)
│  │  └─ models/               # mock-image.yaml, mock-video.yaml, … (Fase 3: mais reais)
│  │     └─ (workflows/ na Fase 3: <nome>.json + <nome>.map.yaml)
│  ├─ scripts/                 # run-tests.mjs, lint-catalog.ts
│  ├─ tests/                   # setup.ts, helpers.ts, unit/, integration/
│  ├─ storage/                 # gitignored: db.json, assets/, tmp/
│  └─ src/
│     ├─ server.ts             # bootstrap: db.load → storage → catálogo → HTTP → worker
│     ├─ app.ts                # createApp() (Express) reutilizado pelos testes
│     ├─ defaultRouter.ts      # monta todos os routers em /api/v1
│     ├─ config/               # env.ts (Zod), cors.ts, timezone.ts
│     ├─ constants/            # localUser.ts (LOCAL_USER_ID, APP_VERSION, DB_SCHEMA_VERSION)
│     ├─ catalog/              # CÓDIGO do catálogo (dados ficam em API/catalog/)
│     │  ├─ schema.ts          # Zod: ModelSpec, ParamSpec, ModeSpec, RouteSpec, WorkflowMap
│     │  ├─ loader.ts          # lê catalog/models/*.yaml, valida, cache + hot-reload (mtime)
│     │  └─ plan.ts            # normaliza params (clamp + warnings), escolhe modo/rota, ETA/tamanho
│     ├─ enums/                # generation, job, asset (project/gate/scene na Fase 2)
│     ├─ exceptions/           # ApiError
│     ├─ helpers/              # apiResponse, publicDoc, paths, ffmpeg, upload (magic bytes)
│     ├─ middleware/           # error.middleware (ApiError, Multer, body-parser)
│     ├─ modules/
│     │  ├─ catalog/           # GET /catalog/models, GET /catalog/models/:id, POST /catalog/plan
│     │  ├─ generations/       # takes: router, controller, service, repository
│     │  ├─ assets/            # upload de referências, biblioteca, fileRouter (/files com Range)
│     │  ├─ jobs/              # router, controller, service, repository, worker (loop/recovery)
│     │  ├─ engine/            # EngineService (status) + GenerationRunner (takes) — Fase 2: EngineService de projetos
│     │  └─ license/           # (Fase 4) ativação/validação
│     ├─ providers/
│     │  ├─ jsonDb.ts          # JsonDatabase: arquivo JSON, escrita atômica, flush
│     │  ├─ engine/            # types.ts, index.ts (mock | local), mock.ts (SVG + ffmpeg), local.ts (spawn runtime)
│     │  │  └─ projectMock.ts  # pipeline mock de projetos (roteiro, keyframe SVG, ffmpeg, QA)
│     │  ├─ llm/               # (Fase 3) llmProvider (mock | openai_compat)
│     │  ├─ qa/                # (Fase 3) qaProvider (mock | llm)
│     │  └─ storage/local.ts   # paths de upload/take/tmp, saveBuffer, ingestFile, removeRelative
│     └─ types/                # generation.ts, asset.ts, job.ts (project/workflow na Fase 2)
└─ FRONT/
   ├─ package.json
   ├─ vite.config.ts           # proxy /api e /files → localhost:3333; manualChunks
   ├─ tsconfig.json / tsconfig.app.json / tsconfig.node.json
   ├─ vitest.config.ts
   ├─ .env.example             # VITE_API_URL=, VITE_ADVANCED_WORKFLOW=false
   ├─ index.html
   └─ src/
      ├─ main.tsx
      ├─ index.css             # Tailwind v4 @theme (tokens do design, dark-first)
      ├─ app/                  # App.tsx, routes.tsx, queryClient.ts
      ├─ types/                # api.ts, catalog.ts, generation.ts, asset.ts, job.ts, engine.ts
      ├─ components/           # Logo, EngineBadge
      │  └─ ui/                # Button, Card, Badge, Modal, Progress, EmptyState, Skeleton,
      │                        # SegmentedControl, AspectRatioPicker
      ├─ layouts/              # DashboardLayout (sidebar + topbar + drawer mobile)
      ├─ pages/                # NotFoundPage
      ├─ hooks/                # useEngineStatus
      ├─ services/             # apiClient, catalogApi, generationApi, assetApi, jobApi, engineApi
      ├─ stores/               # generationDraftStore
      ├─ utils/                # cn, format, mode (pickMode/allowedRoles)
      └─ features/
         ├─ generate/          # pages/GeneratePage + components/GenerateWizard, FormatStep, ModelStep,
         │                     # ReferenceStep, MediaSlot, PromptStep, GenerateSummary, TakesPanel, TakeCard, ProgressPanel
         ├─ library/           # LibraryPage (takes + referências)
         ├─ dashboard/         # DashboardPage
         ├─ projects/          # ProjectsPage (placeholder — Fase 2: ProjectWorkspacePage + abas)
         ├─ jobs/              # JobsPage (fila global, logs, cancelar)
         ├─ engine/            # EnginePage (status do motor, catálogo, doctor)
         └─ workflow/          # (Fase 4, flag) WorkflowTab/Canvas — lazy, fora do bundle padrão
```

### 4.1 Convenções de código (herdadas do `AUTOMATIZE`)

- **Camadas:** Router → Controller → Service → Repository → JsonDatabase. **Service nunca acessa o DB diretamente** (só repositories).
- **IDs públicos:** `userId` (fixo `"local"`), `projectId`, `sceneId`, `assetId`, `generationId`, `jobId` (UUID v4). Nenhum `_id` interno.
- **Enums em `src/enums/`** — sem strings soltas nas regras.
- **Soft delete:** `deletedAt` em `tb_projects`, `tb_assets`, `tb_generations` (não há `tb_users`).
- **Versionamento:** `version` incrementado em cada update de documento de negócio (nos repositories).
- **Resposta padrão:** sucesso `{ success: true, data }`; erro `{ success: false, code, message, errors? }`.
- **Erros:** services lançam `ApiError`; `errorMiddleware` converte; nunca vazar stack ou mensagem crua de provider.
- **Validação:** Zod no env, nos payloads (controller/service) e no catálogo.
- **Env:** sempre via `src/config/env.ts`; nunca `process.env.X` direto.
- **Imports:** ESM com extensão `.ts` (`import x from './x.ts'`), `verbatimModuleSyntax`.
- **Comentários em português** explicando o “porquê” (não o óbvio).

---

## 5. Modelo de dados (arquivo JSON local)

### 5.1 Usuário local (sem login)

Não existe `tb_users`, `tb_refreshTokens`, senha ou sessão. `API/src/constants/localUser.ts` define `LOCAL_USER_ID = 'local'`; controllers e services usam esse valor como `userId` e os repositories filtram por ele. Todo documento mantém o campo `userId` (formato pronto para multiusuário futuro). O app é de uso único na máquina — a “fronteira de segurança” é o próprio sistema operacional do cliente.

### 5.2 Arquivo de dados (`DATA_FILE`, default `storage/db.json`)

```jsonc
{
  "schemaVersion": 1,
  "collections": {
    "generations": [ /* GenerationRecord[] */ ],
    "assets":      [ /* AssetRecord[] */ ],
    "jobs":        [ /* JobRecord[] */ ],
    "projects":    [ /* ProjectRecord[] — cenas/gates/workflow embutidos (Fase 2, implementado) */ ]
  }
}
```

- **Provider:** `API/src/providers/jsonDb.ts` (`JsonDatabase`): carga no boot, cache em memória, `insert/update/remove` síncronos e gravação em background serializada (`db.json.tmp` → `rename`; fallback de escrita direta no Windows). `flush()` aguarda o disco (shutdown/testes). Em testes: `DATA_FILE=:memory:`.
- **Recuperação:** arquivo corrompido gera backup `db.json.corrupt-<ts>` e o app inicia vazio (não derruba o boot).
- **Atomicidade:** operações são síncronas no único processo ⇒ claim de job e reserva de lock são atômicos sem transação de banco.
- **Coleções:** os nomes `tb_*` abaixo são mantidos como conceito na documentação; no arquivo JSON as chaves são `generations`, `assets`, `jobs` (e `projects` na Fase 2).

### 5.3 `tb_projects`

```ts
interface ProjectDoc {
  projectId: string
  userId: string
  name: string
  description: string
  status: 'draft' | 'in_progress' | 'awaiting_approval' | 'completed' | 'archived'
  context: {
    briefing: string
    objective: string
    audience: string
    tone: string
    visualStyle: string
    palette: string[]
    negativePrompt: string
    restrictions: string[]
    characters: Array<{ characterId: string; name: string; description: string; refAssetIds: string[] }>
    products: Array<{ productId: string; name: string; description: string; refAssetIds: string[] }>
  }
  format: {
    aspectRatio: '16:9' | '9:16' | '1:1' | '4:3' | '3:4' | '21:9'
    targetDurationSec: number      // 5..180
    fps: number                    // 24 padrão
  }
  scenes: SceneDoc[]               // subdocumentos
  gates: {
    storyboard: GateDoc
    keyframes: GateDoc
    final: GateDoc
  }
  workflow: {
    nodes: WorkflowNode[]
    edges: WorkflowEdge[]
    updatedAt: Date | null
  }
  finalAssetId: string | null
  version: number
  deletedAt: Date | null
}

interface SceneDoc {
  sceneId: string
  order: number
  title: string
  action: string                 // o que acontece na cena
  durationSec: number            // 1..30
  camera: string                 // ex.: "plano médio, travelling lento"
  onScreenText: string           // composto em pós, nunca gerado por difusão
  narration: string              // texto para TTS / legenda
  prompt: string                 // prompt compilado para a imagem/movimento
  negativePrompt: string
  seed: number | null
  refAssetIds: string[]
  status: SceneStatus
  keyframeAssetId: string | null
  motionAssetId: string | null
  redrawAssetId: string | null
  clipAssetId: string | null
  qa: { status: 'idle' | 'passed' | 'failed'; score: number | null; checks: QaCheck[]; notes: string[]; checkedAt: Date | null }
  error: { code: string; message: string } | null
  version: number
}

interface GateDoc {
  status: 'idle' | 'pending' | 'approved' | 'rejected'
  hash: string | null            // hash do snapshot aprovado
  approvedAt: Date | null
  approvedBy: string | null      // userId
  note: string
}
```

Índices: `{ projectId: 1 }` único; `{ userId: 1, deletedAt: 1, updatedAt: -1 }`; `{ userId: 1, status: 1 }`.

### 5.4 `tb_assets`

| Campo | Tipo | Observação |
|---|---|---|
| `assetId` | string (UUID) | |
| `userId`, `projectId?`, `sceneId?`, `generationId?` | string \| null | `projectId` nulo para uploads e takes avulsos; `sceneId` nulo para `final`/referência; `generationId` presente em takes |
| `kind` | `'keyframe' \| 'motion' \| 'redraw' \| 'clip' \| 'final' \| 'audio' \| 'reference' \| 'upload' \| 'take_image' \| 'take_video'` | `upload`/`reference` = referências do usuário; `take_*` = saída do Gerador Guiado |
| `filename`, `mime`, `bytes` | | relativo a `STORAGE_DIR`; `originalName` opcional |
| `url` | string | `/files/<userId>/projects/<projectId>/<assetId>.<ext>` · `/files/<userId>/uploads/<assetId>.<ext>` · `/files/<userId>/takes/<generationId>/<assetId>.<ext>` (com checagem de dono; ver §9.5) |
| `meta` | objeto | `{ mock, provider, modelId?, mode?, width, height, durationSec, fps, seed, steps?, params, etaSec?, elapsedSec? }` |
| `version`, `deletedAt`, timestamps | | |

Índices: `{ userId: 1, generationId: 1 }`; `{ projectId: 1, sceneId: 1, kind: 1 }` (parcial quando `projectId` é string); `{ userId: 1, kind: 1, createdAt: -1 }`.

### 5.5 `tb_jobs`

| Campo | Tipo | Observação |
|---|---|---|
| `jobId` | string (UUID) | |
| `userId`, `projectId?` | string \| null | `projectId` nulo em job de geração avulsa (take) |
| `sceneId?`, `generationId?` | string \| null | `sceneId` para job de cena; `generationId` para job de take |
| `type` | `'workflow' \| 'scene' \| 'generation'` | workflow percorre o grafo do projeto; scene refaz etapa de uma cena; generation executa um take do catálogo (sem grafo) |
| `params` | objeto | União por tipo: projeto → `{ stage?, force?, fromNodeId? }`; take → `{ modelId, mode, generationId }` |
| `status` | `'queued' \| 'running' \| 'done' \| 'failed' \| 'cancelled'` | |
| `progress` | number 0..100 | |
| `currentNodeId`, `currentStep` | string \| null | para a UI mostrar onde parou |
| `logs` | `Array<{ at: Date; level: 'info'\|'warn'\|'error'; message: string }>` | limitado a 200 entradas |
| `result` | objeto \| null | `{ waitingApproval?: GateKey; completed?: boolean; processedScenes?: string[]; needsReview?: string[]; outputAssetIds?: string[]; warnings?: string[] }` |
| `error` | `{ code, message }` \| null | mensagem amigável |
| `attempts`, `maxAttempts` | number | default `maxAttempts = 2` |
| `cancelRequested` | boolean | worker checa entre etapas |
| `lockKey` | string \| null | `project:<projectId>` (jobs de projeto) ou `generation:<generationId>` (take) enquanto `queued/running`; `null` ao finalizar |
| `workerId`, `heartbeatAt` | string \| Date | recuperação de job órfão |
| `queuedAt`, `startedAt`, `finishedAt` | Date | |
| `version`, timestamps | | |

Índices:
- `{ jobId: 1 }` único;
- **único parcial** `{ lockKey: 1 }` com `partialFilterExpression: { lockKey: { $type: 'string' } }` → garante **um job ativo por projeto** e **um job ativo por take**;
- `{ status: 1, queuedAt: 1 }` para o worker;
- `{ projectId: 1, createdAt: -1 }` para listagem do projeto;
- `{ userId: 1, type: 1, createdAt: -1 }` para a fila global.

### 5.6 `tb_generations` (take do Gerador Guiado)

| Campo | Tipo | Observação |
|---|---|---|
| `generationId` | string (UUID) | público, único |
| `userId` | string | dono; ownership obrigatório |
| `kind` | `'video' \| 'image'` | tipo escolhido no passo 1 |
| `mode` | string | `t2v`, `i2v`, `flf2v`, `t2i`, `i2i`, … (derivado das mídias + catálogo) |
| `modelId`, `modelName` | string | snapshot do catálogo no momento da criação |
| `provider` | `'mock' \| 'local'` | provider efetivo da rota escolhida no plano (em modo local, modelo só-mock grava `mock`) |
| `prompt`, `negativePrompt` | string | |
| `params` | objeto | normalizados + `seed`; inclui `width`, `height`, `durationSec`, `fps`, `steps` quando aplicável |
| `media` | `Array<{ role, assetId }>` | referências (imagem inicial, final, etc.) |
| `status` | `'queued' \| 'running' \| 'done' \| 'failed' \| 'cancelled'` | |
| `progress` | number 0..100 | nunca 100 antes de salvar o asset |
| `progressEstimated` | boolean | `true` quando o % vem do ETA (sem sampler reportando) |
| `stage` | `'queued' \| 'preparing' \| 'loading' \| 'sampling' \| 'decoding' \| 'saving' \| null` | etapa atual |
| `message` | string | texto amigável da etapa |
| `etaSec` | number \| null | estimativa do catálogo/rota |
| `previewAssetId` | string \| null | última prévia (reservado; o runtime local ainda não envia prévias) |
| `outputAssetIds` | string[] | assets finais (`take_image`/`take_video`) |
| `generationTimeMs` | number \| null | tempo total |
| `error` | `{ code, message } \| null` | mensagem amigável em PT-BR |
| `isMock` | boolean | |
| `projectId` | string \| null | preenchido só se o take for vinculado a um projeto depois |
| `lockKey` | string \| null | `generation:<generationId>` enquanto `queued/running` |
| `version`, timestamps, `deletedAt` | | |

Índices: `{ generationId: 1 }` único; `{ userId: 1, deletedAt: 1, createdAt: -1 }`; `{ userId: 1, status: 1 }`; único parcial `{ lockKey: 1 }` com `partialFilterExpression: { lockKey: { $type: 'string' } }`.

### 5.7 (Fase 4) `tb_licenses`

`licenseId`, `userId?`, `plan`, `machineFingerprint` (hash), `payload` (JSON assinado), `signature` (Ed25519), `status`, `activatedAt`, `expiresAt`, `lastCheckAt`. A validação rotineira é offline (chave pública embutida); o servidor só entra para emitir/renovar.

---

## 6. Enums e máquinas de estado

### 6.1 Enums

```ts
// project
PROJECT_STATUS = { DRAFT:'draft', IN_PROGRESS:'in_progress', AWAITING_APPROVAL:'awaiting_approval', COMPLETED:'completed', ARCHIVED:'archived' }

// gates
GATE_KEYS = ['storyboard', 'keyframes', 'final']
GATE_STATUS = { IDLE:'idle', PENDING:'pending', APPROVED:'approved', REJECTED:'rejected' }

// cenas
SCENE_STATUS = {
  DRAFT:'draft',                // sem keyframe
  KEYFRAME_READY:'keyframe_ready',
  MOTION_READY:'motion_ready',
  REDRAW_READY:'redraw_ready',
  QA_PASSED:'qa_passed',
  QA_FAILED:'qa_failed',
  CLIP_READY:'clip_ready',
  FAILED:'failed',
}

// nós do workflow
NODE_TYPES = ['input','llm','gate','image','video','redraw','qa','post','compose','output','note']
GATE_NAMES = { storyboard:'storyboard', keyframes:'keyframes', final:'final' }

// jobs
JOB_STATUS = { QUEUED:'queued', RUNNING:'running', DONE:'done', FAILED:'failed', CANCELLED:'cancelled' }
JOB_TYPES = { WORKFLOW:'workflow', SCENE:'scene', GENERATION:'generation' }

// takes do Gerador Guiado
GENERATION_KIND = { VIDEO:'video', IMAGE:'image' }
GENERATION_STATUS = { QUEUED:'queued', RUNNING:'running', DONE:'done', FAILED:'failed', CANCELLED:'cancelled' }
GENERATION_STAGE = { QUEUED:'queued', PREPARING:'preparing', LOADING:'loading', SAMPLING:'sampling', DECODING:'decoding', SAVING:'saving' }

// assets
ASSET_KINDS = ['upload','reference','keyframe','motion','redraw','clip','final','audio','take_image','take_video']
```

### 6.2 Projeto

```mermaid
stateDiagram-v2
  [*] --> draft
  draft --> in_progress: editar contexto/cenas
  in_progress --> awaiting_approval: worker para em um gate
  awaiting_approval --> in_progress: aprovar/editar e rodar
  in_progress --> completed: gate final aprovado + output
  completed --> in_progress: editar algo (hash invalida gate final)
  completed --> archived
  draft --> archived
```

### 6.3 Job

```mermaid
stateDiagram-v2
  [*] --> queued
  queued --> running: worker faz claim atômico
  running --> done: fluxo termina (pode parar em gate = waitingApproval)
  running --> failed: erro após tentativas
  running --> queued: cancelRequested / recovery
  queued --> cancelled: cancelado antes de começar
  running --> cancelled: cancelado entre etapas
  done --> [*]
  failed --> [*]
  cancelled --> [*]
```

### 6.4 Cena (visão simplificada)

```
draft ──keyframe──▶ keyframe_ready ──motion──▶ motion_ready ──redraw──▶ redraw_ready
  ──qa ok──▶ qa_passed ──post──▶ clip_ready
  └─qa falhou──▶ qa_failed ──rerun──▶ ...
  (qualquer etapa) ──erro──▶ failed ──rerun──▶ ...
```

O status é derivado dos assets presentes; é persistido para consulta rápida e recalculado pelo service a cada mudança.

---

## 7. Cofre de Contexto e aprovação por hash

### 7.1 O que entra no hash

```
H_context   = sha256(canonicalJson(context) + canonicalJson(format) + canonicalJson(referenceAssetIds))
H_storyboard = sha256(H_context   + canonicalJson(scenes[].{sceneId,title,action,durationSec,camera,onScreenText,narration,prompt,negativePrompt,seed,refAssetIds}))
H_keyframes = sha256(H_storyboard + canonicalJson(scenes[].{keyframeAssetId}))
H_final     = sha256(H_keyframes  + canonicalJson(scenes[].{clipAssetId}) + canonicalJson({ finalAssetId }))
```

> `referenceAssetIds` = referências do projeto salvas a partir de takes (“Salvar no projeto → Referência” sem cena); entram no `H_context` para que salvar uma referência invalide o roteiro aprovado. Referências de uma cena ficam em `scene.refAssetIds` (entram no `H_storyboard`). Implementado em `API/src/modules/projects/projectGates.ts` + `API/src/helpers/hash.ts`.

- `canonicalJson` = JSON com chaves ordenadas (função própria em `helpers/hash.ts`).
- Um gate está **válido** se `gate.status === 'approved' && gate.hash === hashAtual`.
- Se o hash atual divergir, o gate volta a `pending` (na próxima avaliação do worker ou já no service de update) e a UI mostra “Aprovação invalidada — conteúdo mudou”.
- Aprovar grava `hash`, `approvedAt`, `approvedBy`, `note`.

### 7.2 Consequência prática

- Editar o briefing depois de aprovar o roteiro → roteiro precisa ser aprovado de novo (ou o cliente rejeita e volta).
- Trocar a keyframe de uma cena → aprovação de keyframes e final caem.
- Trocar um clipe → aprovação final cai e o projeto precisa de nova montagem/aprovação.
- O que está no vídeo final é **exatamente** o que foi aprovado na última rodada de hashes.

---

## 8. Fluxo em nós (workflow)

> **Importante:** este grafo é interno — é a fonte da verdade da execução dos **projetos** (Fase 2 em diante). A interface padrão **não** mostra nós: o usuário de projeto vê abas (Contexto, Cenas, Aprovações, Jobs) e uma linha de etapas. O canvas editável só existe como modo avançado opcional na Fase 4 (`VITE_ADVANCED_WORKFLOW=true`). Takes avulsos do Gerador Guiado **não** passam pelo grafo: usam o template do catálogo diretamente (§8.6).

### 8.1 Estrutura

```ts
interface WorkflowNode {
  id: string
  type: 'input'|'llm'|'gate'|'image'|'video'|'redraw'|'qa'|'post'|'compose'|'output'|'note'
  label: string
  position: { x: number; y: number }
  params: Record<string, unknown>   // validados por tipo
  gate?: 'storyboard' | 'keyframes' | 'final'   // apenas type === 'gate'
  notes?: string                     // type === 'note'
}
interface WorkflowEdge { id: string; source: string; target: string }
```

### 8.2 Grafo padrão (template)

```mermaid
flowchart LR
  input([Briefing]) --> llm[Roteiro / Storyboard<br/>LLM local]
  llm --> gateScript{Gate:<br/>Roteiro}
  gateScript --> image[Keyframes<br/>SDXL + IP-Adapter]
  image --> gateKey{Gate:<br/>Keyframes}
  gateKey --> video[Movimento base<br/>Wan/LTX 480p]
  video --> redraw[Redesenho<br/>SD + ControlNet + IP-Adapter]
  redraw --> qa[QA de aderência<br/>VLM + checklist]
  qa --> post[Pós<br/>upscale + TTS + legendas + ffmpeg]
  post --> compose[Montagem final<br/>ffmpeg concat]
  compose --> gateFinal{Gate:<br/>Corte final}
  gateFinal --> output([Entrega / MP4])
```

Posições iniciais padrão (usadas apenas pelo canvas do modo avançado): `x` crescente de 0 até ~2600, `y` alternando levemente para caber na tela; o FRONT aplica layout automático se `position` estiver zerada. O backend ignora `position` na execução.

### 8.3 Parâmetros padrão por nó

| Nó | Params padrão |
|---|---|
| `input` | `{}` (usa o Cofre de Contexto) |
| `llm` | `{ sceneCount: 3, model: '', temperature: 0.4 }` — `sceneCount: 0` = automático (1 cena a cada ~8 s) |
| `gate` | `{}` + `gate: 'storyboard' \| 'keyframes' \| 'final'` |
| `image` | `{ model: 'sdxl', width: 1024, height: 1024, steps: 28, cfg: 6, sampler: 'dpmpp_2m', regenerate: false }` |
| `video` | `{ model: 'wan-1.3b', width: 480, height: 854, fps: 16, durationSec: 5, regenerate: false }` |
| `redraw` | `{ model: 'sd15-lcm', controlnet: 'depth', ipAdapter: true, denoise: 0.55, strength: 0.8, regenerate: false }` |
| `qa` | `{ minScore: 0.75, checks: ['personagem', 'produto', 'ação', 'texto', 'duração', 'proporção'] }` |
| `post` | `{ upscale: true, tts: false, subtitles: false, fps: 24, format: 'mp4' }` |
| `compose` | `{ resolution: 'project', fps: 24, format: 'mp4', burnSubtitles: false }` |
| `output` | `{}` |
| `note` | `{ text: '' }` (não executa) |

Resolução por proporção (base):
`16:9 → 1280×720`, `9:16 → 720×1280`, `1:1 → 960×960`, `4:3 → 1024×768`, `3:4 → 768×1024`, `21:9 → 1344×576`.

### 8.4 Execução (EngineService)

1. Valida o grafo salvo: existe exatamente um `input`; todos os tipos são conhecidos; gates referenciam chaves válidas; existe um `output`.
2. Ordena topologicamente a partir do `input`; na v1 percorre **o primeiro caminho de saída** (sem ramificação). Arestas em ciclo → erro de validação.
3. Para cada nó executável, executa em sequência:
   - **input:** no-op; registra hash do contexto.
   - **llm:** se já existem cenas e o gate `storyboard` está válido (ou `force` falso e cenas existentes) → pula; senão gera roteiro (provider LLM) e cria/atualiza cenas, zera saídas e gates a jusante.
   - **gate:** calcula hash atual; se `approved` e hash bate → segue; senão marca `pending`, define projeto `awaiting_approval` e **termina o job com sucesso** em `result.waitingApproval = gate`.
   - **image:** para cada cena sem `keyframeAssetId` (ou todas, se `params.regenerate`), gera keyframe. Ao final marca gate `keyframes = pending` se ainda não aprovado.
   - **video:** para cada cena sem `motionAssetId`, gera movimento base.
   - **redraw:** para cada cena sem `redrawAssetId`, redesenha.
   - **qa:** para cada cena sem QA do ciclo atual, avalia; `qa_failed` em alguma cena encerra com `result.needsReview = [sceneIds]` (job `done`, projeto aguardando edição/rerun).
   - **post:** para cada cena sem `clipAssetId`, faz upscale/TTS/legendas/montagem da cena.
   - **compose:** se falta `finalAssetId` (ou algum clipe mudou), concatena clipes → asset `final`, zera aprovação final para `pending`.
   - **output:** no-op; se gate final aprovado, projeto `completed`.
4. Progresso = `(nós concluídos + fração do nó atual) / total`. `logs` recebem eventos legíveis.
5. Cancelamento: entre cada cena e antes de cada nó o worker confere `cancelRequested`.
6. Erro em etapa: a cena vai para `failed` com `error`; o job tenta de novo (até `maxAttempts`) somente para erros marcados como transitórios (`PROVIDER_UNAVAILABLE`, `PROVIDER_TIMEOUT`, `WORKER_LOST`); erro de validação/negócio falha direto (`ENGINE_UNAVAILABLE`, `FFMPEG_UNAVAILABLE` etc.).

### 8.5 Rerun por cena

`POST /projects/:id/scenes/:sceneId/rerun` com `{ stage: 'keyframe' | 'render' }`:
- `keyframe`: limpa `keyframeAssetId, motionAssetId, redrawAssetId, clipAssetId`, `qa`, `status=draft`; enfileira job `scene` que roda os nós `image`. Depois o cliente roda o workflow para seguir para aprovação/render.
- `render`: limpa `motionAssetId, redrawAssetId, clipAssetId`, `qa`; enfileira job `scene` que roda `video → redraw → qa → post`. O `finalAssetId` do projeto é limpo e o gate final cai; o cliente roda o workflow para recompor.
- Um job de cena não altera aprovações de roteiro; `gates.keyframes/final` são reavaliados por hash.

### 8.6 Caminho do take (Gerador Guiado) — sem grafo

```
POST /generations
  → CatalogService.getModel + plan.normalize (modo, params, seed, width/height/frames/fps, etaSec, warnings)
  → GenerationService.create (valida mídia/ownership/cota; cria tb_generations + tb_jobs type='generation')
Worker (claim atômico, FIFO, MAX_CONCURRENT_JOBS)
  → runGenerationJob:
       ctx.onProgress({ percent, stage, message, preview? })
       EngineProvider.run({ modelSpec, mode, prompt, negativePrompt,
                            resolved: { width, height, frames, fps }, media:[{role, localPath, mime}] }, ctx)
       → MockProvider: SVG (imagem) / ffmpeg lavfi (vídeo) — sempre meta.mock=true
       → ComfyProvider: renderiza workflow (.map.yaml) → /upload/image → /prompt → WS/History → /view
  → salva tb_assets (take_image | take_video) com meta completo
  → generation: done (outputAssetIds, progress=100) | failed | cancelled
```

- `mode` é derivado das mídias enviadas: sem mídia → `t2v`/`t2i` (ou `defaultMode`); `start_image` → `i2v`/`i2i`; `start_image`+`end_image` → `flf2v`; etc. Os modos válidos vêm do `ModelSpec`.
- O take **não** tem gates nem hash: garantia de contexto é do projeto (Cofre + aprovações). “Salvar no projeto” vincula o asset a uma cena/referência e só então passa a valer para aprovação.
- Cancelamento: `queued` → `cancelled` imediato; `running` → `cancelRequested`, checado entre etapas/ticks; no runtime local o processo Python filho é morto e o take termina `cancelled` sem publicar asset. Em download de modelo (`model_install`), o `.part` é mantido para retomar.
- Progresso: ver §9.1 e `PLANO_DE_IMPLEMENTACAO.md` §4.5.

---

## 9. Catálogo, Hub de Modelos e Runtime local (sem ComfyUI)

> **Direção atual:** o motor de inferência é **nosso**. A API baixa os pesos pelo Hub (direto de repositórios públicos, ex.: Hugging Face) e executa processos Python filhos: `runtime/estudio_runtime.py` (imagem, torch/diffusers + DirectML ou CPU, com **modelos carregados** estilo LM Studio) e `runtime/estudio_audio.py` (narração TTS local com Piper ONNX em CPU). Não há ComfyUI nem qualquer chamada externa em tempo de geração.

### 9.1 Catálogo de modelos (`src/catalog` + `API/catalog`)

Formato inspirado na Opsis (Apache-2.0), reimplementado em TypeScript. **Modelo é dado; o código não tem lógica por modelo.**

- `catalog/models/<id>.yaml` — `ModelSpec`:
  - identidade: `id`, `name`, `kind` (`video|image|audio`), `status` (`active|preview|disabled`), `licenseTier` (`open_permissive|open_restricted|non_commercial`), `minVramGb`, `tags`, `description`, `prompt: { maxChars, supportsNegative }`, `defaultMode`;
  - **explorador (Hub):** `recommended` (bool), `specialties[]` (ex.: “Fotorrealismo”, “Retratos”, “Narração”), `recommendation` (quando escolher este modelo), `speed` (`fast|medium|slow`) — exibidos como cartões no Explorador de modelos compatíveis;
  - `params[]`: `enum | int | float | bool | seed | text` com `label`, `default`, `min/max/step`, `options`, `labels`, `unit`, `ui` (`aspect|segmented|slider|switch|seed`), `group` (`basic|advanced`), `visibleIf`, `runtimeKey?`, `description`;
  - `modes[]`: `id` (`t2v`, `i2v`, `flf2v`, `t2i`, `i2i`, …), `label`, `media[]` (`{ role: start_image|end_image|reference_image|input_image, kinds, label, required, max }`);
  - `routes[]`: `provider` (`mock|local`), mapa de `modes → { task? }` (ex.: `t2i: { task: txt2img }`, `i2i: { task: img2img }`), `eta` (fórmula sobre params/tamanho, ex.: `"15 + steps * 2.8 * (width * height) / 262144"`, ou constante numérica), `timeoutSec`;
  - `install?` (obrigatório em modelos reais): `{ source: 'huggingface', repo, revision, files: [{ path, dest?, sizeBytes?, sha256? }], notes? }` — arquivos que o Hub baixa para `MODELS_DIR/<modelId>/`;
  - `runtime?`: `{ pipeline: 'sd15'|'sd15-lcm'|'sd-turbo'|'piper'|'sdxl'|'animatediff', precision: 'fp16'|'fp32' }` — pipeline executado pelo nosso runtime. **Habilitados:** imagem `sd15` (DPM++ karras), `sd15-lcm` (LCMScheduler, 4–8 passos), `sd-turbo` (Euler Ancestral, 1–4 passos, sem CFG) e áudio `piper` (Piper ONNX em CPU). `sdxl`/`animatediff` ficam declarados no enum para a Fase 3B (vídeo real) e não têm modelo habilitado.
- **Loader:** lê os YAMLs no boot e faz hot-reload por `mtime` (verificação a cada 1 s). Arquivo inválido vira **aviso** em `GET /engine/status.catalog.issues` e não derruba o servidor; `npm run catalog:lint` valida (rota local exige `install` + `runtime`).
- **`plan` (`plan.ts`):** dado `{ kind, modelId, mode?, params, media: Array<{ role: string }> }` → valida contra o schema, aplica defaults, faz clamp de faixas com `warnings`, deriva `seed` se ausente, escolhe o modo (pelas mídias), escolhe a rota (provider ativo; em `local`, modelo só-mock cai no fallback `mock`), resolve `{ width, height, frames, fps }` e devolve `etaSec` + `provider` efetivo.
- **Disponibilidade (`getModelAvailability`):**
  - `mock`: modelo com rota mock → disponível; sem rota mock (ex.: `dreamshaper-8`) → `PROVIDER_MISMATCH`;
  - `local`: o pipeline precisa ser suportado para o `kind` do modelo (`pipelines de imagem` para `image`, `piper` para `audio`; `video` ainda não tem pipeline real) → senão `PIPELINE_UNSUPPORTED`; depois exige **todos** os arquivos de `install.files` presentes em `MODELS_DIR/<modelId>/` → senão `MISSING_WEIGHTS` (“ainda não foi instalado — abra Motor → Hub de modelos”); modelo só-mock → continua disponível como “Simulado” (fallback de rascunho);
  - `status: disabled` → `DISABLED`; `VRAM_INSUFFICIENT` é usado quando o runtime acusa falta de memória.
- **Catálogo compatível (curadoria):** modelos reais só entram com pipeline habilitado, `install` com arquivos/tamanhos exatos do repositório e `benchmark` na GPU de referência (RN-070). Curadoria atual: imagem `dreamshaper-8` (SD 1.5 fp16, 2,1 GB), `sd15-base` (SD 1.5 base, 2,1 GB), `dreamshaper-8-lcm` (LCM, 4,0 GiB fp32), `sd-turbo` (1–4 passos, 2,4 GiB), `realistic-vision-51` (fotorrealismo, 4,0 GiB fp32); áudio `piper-pt-br` (5 vozes, ~380 MB) e simulados `mock-image`, `mock-video`, `mock-audio`.
- **`eta`:** além de `params` e `{width,height,fps,frames,durationSec}`, a fórmula recebe `textChars` (tamanho do prompt/texto) — usada pela narração (`"6 + 0.045 * textChars"`). `POST /catalog/plan` aceita `prompt` para calcular o ETA real do texto.
- **Seed:** gerada no servidor (`crypto.randomInt`) quando não enviada e sempre devolvida no take; “Repetir” reenvia a mesma seed.

### 9.2 Hub de Modelos (`modules/hub`) — downloads sob controle da API

- **Endpoints:** `GET /hub/models` (lista instaláveis com estado `installed`, `missingFiles`, `sizeBytes`, `repo`, `localPath`, `activeJob`, `lastJob` + **explorador**: `kind`, `recommended`, `specialties`, `recommendation`, `speed`, `modes`, `pipeline`, `pipelineSupported`, `loaded`), `GET /hub/models/:modelId`, `POST /hub/models/:modelId/install` (`202 { job, model }`), `DELETE /hub/models/:modelId` (apaga a pasta e devolve `freedBytes`). No front, o **Explorador de modelos compatíveis** (Motor) tem filtros (Todos / Recomendados / Imagem / Áudio / Instalados), cartões com especialidades, peso, licença, VRAM (ou “CPU — sem VRAM”), como roda, recomendação “quando escolher”, origem e ações Instalar/Retomar/Cancelar/Remover/Carregar…/Ejetar. Modelo com `pipelineSupported=false` aparece “Em breve” e não instala.
- **Job `model_install`** (worker embutido, lock `model:<modelId>`): baixa cada arquivo de `install.files` direto de `MODEL_HUB_BASE_URL/<repo>/resolve/<revision>/<path>` (redirects seguidos; `MODEL_HUB_MIRROR_URL` como fallback), grava em `MODELS_DIR/<modelId>/<dest>`.
  - **Progresso real por bytes** (`progress`, `currentStep` “Baixando unet/... (9/13) — 412 MB…”), com HEAD prévio para arquivos sem `sizeBytes` no catálogo.
  - **Retomada:** grava em `<dest>.part`; se o arquivo existe, envia `Range: bytes=<n>-`; `200` ignora Range e recomeça; `416` finaliza o `.part`.
  - **Integridade:** confere `sizeBytes` e `sha256` (quando declarados) antes do rename atômico para o destino; divergência → `MODEL_FILE_HASH_MISMATCH` (arquivo removido).
  - **Erros:** `HUB_UNREACHABLE` (rede/HTTP, transitório → retry até `maxAttempts=2`), `MODEL_DOWNLOAD_FAILED`, `MODEL_FILE_HASH_MISMATCH`; cancelar → job `cancelled` mantendo `.part` para retomar.
  - **Nada do repositório é executado** no download: apenas gravação de bytes em pasta confinada (bloqueio de traversal).
- **Config:** `MODELS_DIR` (default `models`), `MODEL_HUB_BASE_URL=https://huggingface.co`, `MODEL_HUB_MIRROR_URL=` opcional, `MODEL_HUB_CONNECT_TIMEOUT_MS`, `MODEL_HUB_IDLE_TIMEOUT_MS`.
- **Privacidade:** o Hub é o **único** ponto da API que acessa a internet, e apenas durante um install pedido pelo usuário. Nenhuma checagem de rede é feita em `/catalog/models` ou no `/engine/status`.
- **`dest` no install:** cada arquivo pode declarar `dest` (ex.: vozes Piper baixadas de `pt/pt_BR/faber/medium/pt_BR-faber-medium.onnx` para `voices/faber.onnx`), permitindo caminhos estáveis no runtime sem depender do layout do repositório (inclusive nomes com acentos, como a voz `tugão` → `voices/tugao.onnx`).

### 9.3 Runtime local (`providers/engine/local.ts` + `API/runtime/estudio_runtime.py`)

```ts
interface EngineRunInput { /* jobId, generationId, kind, mode, model, prompt, negativePrompt, params, resolved, media[{role,assetId,absolutePath,mime}], workDir */ }
interface ProviderCtx {
  onProgress(p: { percent: number; estimated?: boolean; stage?: GenerationStage; message?: string }): void
  shouldCancel(): Promise<boolean> | boolean
}
interface EngineOutput { files: Array<{ path; mime; kind: 'image'|'video'; ext; width?; height?; durationSec?; fps? }>; meta: Record<string, unknown> }
interface EngineProvider { readonly name: 'mock' | 'local'; run(input: EngineRunInput, ctx: ProviderCtx): Promise<EngineOutput> }
```

- **Seleção do provider:** `getEngineProvider(provider)` usa o provider efetivo da rota do take (`mock` ou `local`), gravado em `generation.provider` no `POST /generations`.
- **Como roda:** `LocalProvider` monta `workDir/runtime-job.json` (`task: txt2img|img2img`, `pipeline`, `precision`, `modelDir`, `outputDir`, `prompt`, `negativePrompt`, `width`, `height`, `steps`, `guidance`, `seed`, `strength`, `initImagePath`, `quantization: auto|16|8|4|2|1`, `contextFile`, `contextTokens`) e executa `spawn(RUNTIME_PYTHON, ['-u', RUNTIME_SCRIPT, jobFile])` com `PYTHONPATH` incluindo `RUNTIME_LIBS_DIR`, `ESTUDIO_RUNTIME_DEVICE=auto|dml|cpu`, `ESTUDIO_GPU_VRAM_GB`, `ESTUDIO_RUNTIME_FORCE_TIER`.
- **Protocolo (stdout, JSON por linha):** `{"type":"progress","percent":0..100,"message"}` (o provider mapeia para 3–94% + etapa `loading`/`sampling`; 96% “Salvando…” no `result`), `{"type":"log","message"}`, `{"type":"result","files":[...],"meta":{device,steps,guidance,seed,width,height,elapsedSec,loadSec,memoryTier,memoryTierLabel,quantizationBits,quantizedLayers,contextTokens,contextFileEntries,fallbackAttempts,...}}`, `{"type":"error","code":"...","message"}`. stderr vira só detalhe de erro.
- **Cancelamento:** polling de `ctx.shouldCancel()` a cada 250 ms → mata o processo filho → take `cancelled` sem publicar asset. **Timeout:** `RUNTIME_TIMEOUT_MS` → `PROVIDER_TIMEOUT`.
- **Erros:** spawn falho → `ENGINE_UNAVAILABLE` (“configure RUNTIME_PYTHON”); `INSUFFICIENT_MEMORY` do runtime (ou mensagem com OOM/VRAM) → `VRAM_INSUFFICIENT` (sem retry); saída inválida/arquivo fora de `workDir` → `ENGINE_UNAVAILABLE`.

**Plano de memória estilo LM Studio (`build_plan` + fallback automático):**

1. **Orçamento:** `RUNTIME_GPU_VRAM_GB` (default 8; 0 = desconhecido), RAM disponível medida via `GlobalMemoryStatusEx` (Windows) / `/proc/meminfo` (85% de margem) e `contextTokens` (default `RUNTIME_CONTEXT_TOKENS=2048`; cada token orçado em 4 KB de contexto/KV). O contexto em si **não fica em RAM**: vai para arquivo JSONL (§9.3.1).
2. **Tiers de memória:** `gpu_full` (tudo na GPU) → `gpu_partial` (text encoder + UNet na GPU; VAE na CPU em float32) → `ram` (tudo na CPU; GPU sem uso). `gpu_blocks` (streaming de blocos do UNet CPU↔GPU, hooks `forward_pre/post_hook`) existe só por `RUNTIME_FORCE_TIER=gpu_blocks` — é experimental e muito lento no DirectML (não entra no automático).
3. **Quantização weight-only (`runtime/estudio_quant.py`):** 16 bits (fp16 original), 8, 4, 2 e 1 bit (pesos empacotados em `uint8` + escala `fp16` por grupo de 64; desquantização no forward com operações básicas de tensor, funciona no DirectML). `QuantLinear`/`QuantConv2d` substituem camadas grandes (≥4096 pesos) do UNet e do text encoder; `auto` decide os bits.
4. **Ordem do automático (qualidade primeiro):** `(16, 8)` em `gpu_full` → `gpu_partial` → `ram`; depois `4` nos três tiers; por último `2` e `1`. Em GPU apertada (ex.: 3 GB) prefere **8 bits na GPU** (visualmente equivalente ao fp16) a RAM em 16 bits; sem GPU que caiba, cai para RAM em 16 bits; só reduz para 4/2/1 quando nada melhor couber. Escolher `quantization` fixo no Avançado (ou no Cofre do modelo) fixa os bits e o plano ainda escolhe o tier.
5. **Fallback em execução:** se um plano falhar por memória (OOM/DirectML), o runtime tenta o próximo candidato da lista; só quando todos falham emite `error INSUFFICIENT_MEMORY` com mensagem acionável (VRAM/RAM orçadas, pesos fp16, dica de escolher 8/4/2/1 bits, reduzir resolução/etapas ou fechar programas). Meta do asset registra `memoryTier`, `quantizationBits`, `fallbackAttempts`.
6. **`gpu_partial` e `_execution_device`:** com o VAE na CPU, o diffusers criaria latentes na CPU (primeiro módulo da assinatura); o runtime sobrescreve `_execution_device` só na instância do pipeline (`override_execution_device`) para os latentes irem para a GPU e decodifica o VAE manualmente em seguida (`vae.decode` em `torch.no_grad()`). No **i2i** em `gpu_partial`, a imagem inicial é pré-codificada pelo VAE na CPU e os latentes (4 canais) são passados como `image` ao pipeline (o `prepare_latents` do diffusers aceita tensor de 4 canais e pula o `vae.encode` na GPU).
7. **Estimativa de memória:** para bits < 16 o cálculo considera só UNet+text encoder (~93%) quantizados + escalas fp16 por grupo (~0,25 bit/peso) + VAE (~7%) em fp16; planos de GPU incluem o pico de carga em RAM (fp16 carregado/quantizado antes de ir para a GPU). `is_memory_error` usa padrões específicos (OOM, `bad_alloc`, `cannot allocate`, `d3d12`, `dxgi_error_device_removed/hung`, `vram`) — erros de backend não viram falso OOM.

- **Python (`runtime/estudio_runtime.py`):**
  - **dois modos:** job único (`estudio_runtime.py <job.json>`) e **servidor** (`estudio_runtime.py --serve`, usado pelo `RuntimePool` — §9.3.2);
  - adiciona `ESTUDIO_RUNTIME_LIBS` (default `runtime/pylibs`) ao `sys.path` antes de importar `diffusers`;
  - escolhe dispositivo: `torch_directml.device()` (DirectML → GPU AMD/Intel/NVIDIA no Windows) quando disponível, senão CPU (`RUNTIME_DEVICE=dml` força e falha se ausente);
  - carrega `StableDiffusionPipeline` de `modelDir` com `local_files_only=True` (sem internet), tentando `variant="fp16"` (arquivos `*.fp16.safetensors`), depois sem variant; `i2i` usa `StableDiffusionImg2ImgPipeline.from_pipe(pipe)` (compartilha os módulos, sem cópia); `enable_attention_slicing` + `enable_vae_slicing`;
  - **scheduler por pipeline (`configure_scheduler`):** `sd15` → `DPMSolverMultistepScheduler` (karras, dpmsolver++/sigma_min, fallback para o padrão); `sd15-lcm` → `LCMScheduler.from_config` (4–8 passos, CFG ~1,5); `sd-turbo` → `EulerAncestralDiscreteScheduler` (`timestep_spacing="trailing"`, 1–4 passos, CFG 0 = sem classifier-free guidance);
  - gera com `output_type="latent"` + `callback_on_step_end` emitindo progresso por passo, decodifica o VAE manualmente (permite VAE na CPU no `gpu_partial`) e salva `outputDir/result.png`.
  - **Estado atual:** pipelines de imagem `sd15`, `sd15-lcm` e `sd-turbo` (txt2img e img2img) habilitados; `video` real ainda não habilitado (`kind=video` → `ENGINE_UNAVAILABLE` claro; vídeo mock segue como “Simulado”); áudio via `piper` (§9.3.3). `animatediff`/`sdxl` estão no enum de pipeline para os próximos passos.
- **Vídeo real (`pipeline: 'animatediff'`, modelo `animatediff-lightning`):** base DreamShaper 8 (13 arquivos) + **motion adapter Lightning 4 passos** (`motion/animatediff_lightning_4step_diffusers.safetensors`, do repositório `ByteDance/AnimateDiff-Lightning`, via `repo` por arquivo no `install.files`). O runtime carrega `MotionAdapter().load_state_dict(...)` + `AnimateDiffPipeline.from_pretrained(base, motion_adapter=..., variant=fp16)`, scheduler `EulerDiscreteScheduler(timestep_spacing="trailing", beta_schedule="linear")`, 4 passos, CFG 1.0. **DirectML sem flash attention:** `install_chunked_sdpa()` troca `F.scaled_dot_product_attention` por uma versão em blocos (~220 MB) para não estourar a VRAM com 16 quadros (matriz 16×8×2304²). Tiers de vídeo: só `gpu_full` (não usa `gpu_partial`/`ram`). **Duração 2–10 s (8 fps):** o `video_segment_plan` divide `frames` em trechos de 16 quadros (2 s) e calcula `overlaps` (cross-dissolve) para que a soma dos quadros seja exatamente a duração pedida (ex.: 5 s = 40 quadros = 3 trechos com sobreposição 4+4; 10 s = 80 quadros = 5 trechos sem sobreposição); cada trecho usa seed `seed + i*7919`; `merge_segment_frames` faz o blend com PIL; o ffmpeg amplia do nativo (até 512 px, ex.: 512×288) para o alvo 480p (854×480) e codifica H.264 MP4 (`ESTUDIO_FFMPEG`). Meta: `frames`, `segments`, `segmentOverlaps`, `fps`, `durationSec`, `nativeWidth/Height`. Validado na RX 580: 2 s ≈ 45 s (modelo carregado) / 96 s (1º take no pool); 5 s = 177 s; `eta = 38 + ceil(frames/16) * (steps*8 + 15)`.
- **Ambiente do runtime:** `RUNTIME_PYTHON` (nesta máquina `D:/Krita_AI_Server/python/python.exe` = torch 2.4.1 + torch-directml 0.2.5 + onnxruntime 1.23.2), `RUNTIME_LIBS_DIR=runtime/pylibs` (diffusers 0.31.0 + transformers 4.46.3 + huggingface_hub 0.26.2 + tokenizers 0.20.3 + accelerate 1.1.1 + safetensors 0.4.5 + piper-tts 1.9.3 + pathvalidate + kokoro-onnx 0.7.0 + espeakng-loader 0.2.4 + phonemizer 3.6.0, instalados por `scripts/setup_runtime.ps1`; gitignored), `RUNTIME_DEVICE`, `RUNTIME_TIMEOUT_MS`, `RUNTIME_GPU_VRAM_GB`, `RUNTIME_CONTEXT_TOKENS`, `RUNTIME_FORCE_TIER`, `RUNTIME_POOL_ENABLED`, `RUNTIME_IDLE_UNLOAD_MS`, `RUNTIME_SCRIPT`, `RUNTIME_AUDIO_SCRIPT`, `RUNTIME_LLM_SCRIPT`, `RUNTIME_LLM_TIMEOUT_MS`, `RUNTIME_VLM_SCRIPT`, `RUNTIME_VLM_TIMEOUT_MS`, `VLM_MODEL`, `REFERENCE_MAX_FRAMES`, `UPLOAD_MAX_IMAGE_MB`, `UPLOAD_MAX_VIDEO_MB`.
- **Benchmark real (RX 580 2048SP 8 GB, DirectML, DreamShaper 8 fp16):**
  - 16 bits fp16: carga ~9–12 s; 512×512, 8 passos: t2i ~35 s total, i2i (strength 0.6) ~28 s total; PNG ~370–390 KB. `eta` do catálogo: `15 + steps * 2.8 * (width*height)/262144`.
  - 512×512, 4 passos, seed 42, mesmo prompt: 16 bits 12,6 s de geração (total ~28 s); **8 bits 18,9 s (total ~38 s)** — visualmente indistinguível do 16 bits (correlação 0,994 na miniatura 64×64; avaliação visual: mesma cena); **4 bits 18,2 s (total ~39 s)** — degradado (avaliação visual 2/5, centro estourado/artefatos; experimental); **2 bits 18,4 s (total ~36 s)** e **1 bit 21,9 s (total ~39 s)** — ruído sem cena reconhecível (avaliação visual 1/5; só diagnóstico). 354 camadas quantizadas; carga ~11–13 s com quantização.
  - `gpu_partial` (8/4 bits, 2 passos): ~32–33 s total (VAE na CPU em float32 decodifica em alguns segundos). `ram` (CPU, 4 bits, 1 passo): carga 10,5 s + geração 19,6 s (~36 s total). `gpu_blocks` forçado: >10 min para 2 passos — não usar no automático.

### 9.3.1 Contexto em arquivo (`modules/context/contextStore.ts` + `storage/context/`)

- O contexto **não fica residente em memória**: cada take grava um JSONL autocontido em `storage/context/takes/<generationId>.jsonl` (snapshot do Cofre de Contexto do projeto, quando houver, + a entrada `kind:"take"` com prompt, prompt negativo, params, resolved e ETA) e o runtime recebe `contextFile` + `contextTokens`.
- Projetos acumulam histórico em `storage/context/projects/<projectId>.jsonl`: snapshot `project_context` (briefing, estilo, personagens, produtos, restrições, formato, cenas, referências) **só quando muda** (compara com o último snapshot em JSON canônico, independente da ordem das chaves) + cada take do projeto. O arquivo do take é reescrito de forma idempotente em retry e o take não é anexado duas vezes ao histórico do projeto (checagem por `generationId`).
- **Precedência de `contextTokens`:** valor explícito nos params do take > `RUNTIME_CONTEXT_TOKENS` do `.env` (o parâmetro no YAML não tem default; o `planGeneration` injeta o valor do env quando o cliente não informa). Assim mudar o env muda o orçamento real, não só o status.
- O runtime Python lê o arquivo (conta entradas/caracteres, `contextFileEntries` no meta) em vez de manter o histórico em RAM; o orçamento `contextTokens` entra no plano de memória. Ids são validados (`[A-Za-z0-9_-]{1,80}`) e confinados em `storage/context` (sem traversal). A API expõe o caminho do arquivo no log do job; o LLM/QA locais da Fase 3B consumirão o mesmo arquivo.

### 9.3.2 Modelos carregados — `RuntimePool` (`providers/engine/runtimePool.ts`, estilo LM Studio)

- **Ideia:** em vez de carregar o modelo do zero a cada take, o `RuntimePool` mantém **processos servidores** do runtime (`estudio_runtime.py --serve`), um por modelo carregado, com o pipeline residente na memória (GPU/RAM). O mesmo modelo com as mesmas opções é reaproveitado (`meta.reusedLoadedModel=true`, `meta.modelLoadedAt`); trocar a quantização ou o contexto recarrega o modelo.
- **Protocolo servidor (stdin/stdout, JSON por linha):** comandos `load` (`model{modelId,modelDir,pipeline,precision}`, `options{quantization,contextTokens}`, `budget{reservedVramBytes,reservedRamBytes}`), `generate` (`modelId`, `job`), `unload`, `unload_all`, `ping`, `shutdown`; eventos `ready`, `progress`, `log`, `reply{ok,meta|code,message}`, `result{files,meta}`, `error{code,message}` — todos com `id` do comando.
- **Vários modelos ao mesmo tempo:** antes de carregar, o pool soma a memória estimada (`planVramBytes`/`planRamBytes`) dos modelos já carregados e envia como reserva; o runtime desconta essa reserva do orçamento de VRAM/RAM (`build_plan(..., reserved_vram, reserved_ram)`). Se nenhum plano couber com a reserva → `RUNTIME_MEMORY_FULL` (HTTP 409) com mensagem “Outros modelos já carregados ocupam ~X GB de VRAM e ~Y GB de RAM — ejete um deles em Motor → Modelos carregados”. **Não há ejeção automática** para abrir espaço; o usuário decide (ou `RUNTIME_IDLE_UNLOAD_MS` descarrega ociosos).
- **Ciclo de vida:** operações (load/unload/generate) serializadas numa fila interna; o worker já roda 1 job por vez. Modelo ocioso é descarregado após `RUNTIME_IDLE_UNLOAD_MS` (default 15 min; 0 = nunca). **Cancelar** ou estourar `RUNTIME_TIMEOUT_MS` durante um take mata o processo daquele modelo e o remove do pool (o próximo take recarrega). Erro de geração não-memória mantém o modelo carregado; erro de memória descarrega. `server.ts` mata os processos no shutdown (`runtimePool.shutdownSync()`).
- **Geração:** `LocalProvider.run` (kind `image`) delega ao pool quando `RUNTIME_POOL_ENABLED=true` (default); se o modelo não estiver carregado, o pool carrega sob demanda com a `quantization` e o `contextTokens` do take (parâmetros do catálogo) e reutiliza; `meta` inclui os campos do plano de memória + `reusedLoadedModel`, `modelLoadedAt`. O caminho legado de job único por take continua disponível (`RUNTIME_POOL_ENABLED=false`, usado em testes e como fallback).
- **API (`modules/runtime/*`, montada em `/api/v1/runtime`):**
  - `GET /runtime/models` → `{ models: LoadedModelView[], pool: { enabled, engineMode, device, vramBudgetGb, contextTokens, idleUnloadSec, forceTier, supportedPipelines } }`; cada modelo carregado traz `options{quantization,contextTokens}`, `memoryTier`, `quantizationBits`, `contextTokens`, `loadSec`, `loadedAt`, `lastUsedAt`, `busy`, `planVramBytes`, `planRamBytes`, `estimatedVramGb`, `estimatedRamGb`, `device`, `pipeline`, `scheduler`.
  - `POST /runtime/models/:modelId/load` body `{ quantization?: 'auto'|'16'|'8'|'4'|'2'|'1', contextTokens?: 256..32768 }` → carrega/reaproveita (síncrono; ~15–20 s típico para SD 1.5); erros: `400 VALIDATION_ERROR` (opções/modelo simulado/áudio), `404 MODEL_NOT_FOUND`, `409 PROVIDER_MISMATCH` (ENGINE_MODE=mock), `409 RUNTIME_POOL_DISABLED`, `409 MODEL_UNAVAILABLE` (`MISSING_WEIGHTS`), `409 PIPELINE_UNSUPPORTED`, `409 RUNTIME_MEMORY_FULL`, `409/500 VRAM_INSUFFICIENT`/`ENGINE_UNAVAILABLE`.
  - `POST /runtime/models/:modelId/unload` → `{ modelId, unloaded }`; `POST /runtime/models/unload-all` → `{ unloaded }`.
  - Modelos de **áudio** não entram no pool (a voz é carregada sob demanda em ~1,5 s); `load` de modelo `audio` → `400 VALIDATION_ERROR` explicando.
- **UI (Motor):** card **“Modelos carregados”** (`ModelRuntimePanel`) lista os carregados (tier, bits, tokens, VRAM/RAM estimadas, carga, dispositivo, último uso, “Gerando”), com **Ejetar** / **Ejetar todos**; no Explorador, modelos instalados de imagem têm **Carregar…** → modal com quantização (auto/16/8/4/2/1 com avisos de qualidade) e contexto (tokens), e quando carregados mostram “Carregado · N bits” + **Recarregar…**/**Ejetar**.
- **Validado na RX 580 (DreamShaper 8):** `load` 8 bits/1024 tokens → 18,1 s (carga 11,2 s; plano `gpu_full`, ~2,35 GB VRAM + ~2,74 GB RAM estimados); mesmo load de novo → 0,01 s (reaproveitado); take real `done` com `meta.reusedLoadedModel=true`, `quantizationBits=8`, `contextTokens=1024`; `unload` → 0 carregados.

### 9.3.3 Áudio: narração TTS local (`providers/engine/local.ts` + `API/runtime/estudio_audio.py`)

- **Motores:** [Piper](https://github.com/OHF-Voice/piper1-gpl) (`piper-tts 1.9.3`, ONNX, espeak-ng embutido no wheel; vozes medium 22 kHz de `rhasspy/piper-voices` em `MODELS_DIR/piper-pt-br/voices/<voz>.onnx`: `faber`, `cadu`, `jeff`, `edresson` pt-BR e `tugao` pt-PT; ~316 MB) e **Kokoro-82M** (`kokoro-onnx 0.7.0`, modelo `onnx-community/Kokoro-82M-v1.0-ONNX`, Apache-2.0: `model.onnx` ~325 MB + vozes pt-BR `pf_dora` (feminina), `pm_alex`, `pm_santa`; 24 kHz; `voices/<voz>.bin` são float32 510×256 e o runtime monta um npz temporário com shape (510,1,256) para o kokoro-onnx). Ambos rodam em **CPU** com `onnxruntime` do interpretador — não usam VRAM. O job leva `pipeline: 'piper'|'kokoro'`; `piper-pt-br` e `kokoro-pt-br` são modelos de áudio (`kind: audio`) no catálogo/Explorador e o Gerador mostra os controles de voz/emoção/prosódia para os dois. Kokoro estende a prosódia do Piper: velocidade/emoção ajustam o `speed` nativo (0.5–2.0) e o tom é aplicado por reamostragem com compensação (`synth_speed = speed_eff * r`). Validado: `pf_dora`/alegre 6,68 s em 8,1 s; `pm_alex`/suspense 5,75 s em 6,1 s; Hub instalou `kokoro-pt-br` (4 arquivos, 327 MB) em 13,3 s.
- **Catálogo (`piper-pt-br`, `kind: audio`, `runtime.pipeline: piper`):** modo `t2a` (“Texto para narração”, sem mídia; texto obrigatório até 5000 caracteres) e parâmetros:
  - `voice` (enum das 5 vozes, default `faber`), `emotion` (`neutro|alegre|empolgado|serio|triste|calmo|suspense|sussurro`, default `neutro`), `emotionIntensity` (0.3–1.0, default 0.7), `speed` (0.6–1.6×, default 1.0), `pitch` (−6..+6 semitons, default 0), `volume` (−12..+12 dB, default 0), `sentencePauseMs` (0–1500 ms, default 350).
  - `eta: "6 + 0.045 * textChars"`; `mock-audio` (kind audio, provider mock) gera WAV de bipes marcado “Simulado” (fallback no modo local).
- **Como o `estudio_audio.py` aplica a personalização:**
  - **Emoção por prosódia:** cada emoção define multiplicadores de ritmo, tom (semitons), `noise_scale`/`noise_w` (expressividade), ganho (dB) e pausa; a intensidade mistura o preset com o neutro (`valor = 1 + (preset−1)·intensidade`). `speed` do usuário multiplica o ritmo da emoção; `pitch` do usuário soma ao tom da emoção (limitado a ±8 semitons).
  - **Tom sem esticar tempo:** fator de reamostragem `r = 2^(semitons/12)`; o Piper sintetiza com `length_scale = r / velocidade_efetiva` e o áudio é reamostrado por `r` (scipy `resample_poly`, fallback interpolação) — o tom sobe/desce e a duração final fica `base / velocidade_efetiva`.
  - **Texto → trechos:** parágrafos (`\n`) → frases (`. ! ? …`) → quebra de frases longas (>320 caracteres) por vírgula/força bruta; pausa de `sentencePauseMs` entre frases e ~1,8× no fim de parágrafo; progresso emitido por trecho (8–88%).
  - **Volume/fade:** ganho `volume` + ganho da emoção (tanh suave quando > 1×), normalização de pico, fade in/out de 8 ms; saída **WAV PCM 16-bit mono 22.050 Hz** (`result.wav`), `durationSec`/`sampleRate` no result e no meta (`voice`, `emotion`, `emotionIntensity`, `speed`, `pitch`, `volume`, `gainDb`, `sentencePauseMs`, `chunks`, `chars`, `loadSec`, `elapsedSec`).
  - **Erros:** texto vazio/inválido → `VALIDATION_ERROR`; voz não instalada → `MODEL_UNAVAILABLE`; falha de síntese → `ENGINE_UNAVAILABLE`.
- **Provider:** `LocalProvider.run` (kind `audio`) monta `workDir/audio-job.json` (`modelDir`, `outputDir`, `text`, `voice`, `emotion`, `emotionIntensity`, `speed`, `pitch`, `volume`, `sentencePauseMs`) e executa `RUNTIME_AUDIO_SCRIPT` (`runtime/estudio_audio.py`) com o mesmo runner JSON-por-linha do runtime de imagem (progresso 3–94% + 96% salvando, cancelamento por kill, timeout, validação de saída dentro de `workDir`); saída `kind: 'audio'`, `mime: audio/wav` → asset `take_audio`.
- **Gerador Guiado:** passo 1 ganha o tipo **“Áudio (narração)”**; passo 2/4 viram notas (sem tamanho/referências); passo 5 mostra “Texto da narração” + controles **Voz e emoção** (voz, emoção, intensidade, velocidade) e “Avançado (tom, volume e pausas)”; exemplos e resumo próprios; o take tem player `<audio controls>`, duração, voz/emoção/velocidade e ações Baixar/Repetir (sem seed/salvar em projeto).
- **Limites honestos desta versão:** não há **clonagem de voz** (vozes são as do catálogo Piper) e a emoção é uma **aproximação por prosódia**, não atuação neural; vozes pt-BR disponíveis no Piper são masculinas (as femininas entram como novos modelos de voz compatíveis no futuro).
- **Validado na RX 580 (CPU Ryzen 5 4600G):** narração de 13,65 s (4 trechos, `faber`/`empolgado`, intensidade 0.8 → velocidade 1.1×, tom +2 st) em **3,3 s** totais (carga da voz 1,1 s); `tugao`/`suspense` (pitch −3,2 st, 0,81×) 4,06 s de áudio; `cadu`/`alegre` (1,35×, +3,05 st) 2,35 s; WAVs válidos (~353 kbps).

### 9.3.4 LLM local para projetos — roteiro e QA (`providers/llm/localLlm.ts`, `structured.ts`, `API/runtime/estudio_llm.py`)

- **Modelo (`kind: 'text'`, `runtime.pipeline: 'llm'`):** `qwen2.5-0.5b-instruct` (Qwen/Qwen2.5-0.5B-Instruct, Apache-2.0, 7 arquivos ~1 GB; safetensors + tokenizer) baixado pelo Hub. Não aparece no Gerador (não é um take) e não entra no pool de modelos carregados; é usado pelos **Projetos** quando `LLM_MODE=local` (roteiro) e/ou `QA_MODE=local` (QA).
- **Runtime (`runtime/estudio_llm.py`):** transformers 4.46 + torch em CPU (fp32, `trust_remote_code=False`, `local_files_only=True`), chat template do tokenizer, geração com `StoppingCriteria` emitindo progresso a cada ~8 tokens; lê o `contextFile` JSONL do projeto (último snapshot `project_context` + takes recentes) e injeta um resumo no system prompt (contexto em arquivo, RN-078). Protocolo de eventos igual aos outros runtimes (`progress/log/result/error`; `result.meta.text`).
- **Node:** `runLocalLlm({task, system, prompt, maxNewTokens, temperature, seed, contextFile, onProgress, shouldCancel})` valida o modelo (`resolveLocalLlmModel`: catálogo + `kind text` + pipeline `llm` + arquivos instalados → `LLM_UNAVAILABLE` acionável), roda o script com timeout `RUNTIME_LLM_TIMEOUT_MS` (300 s) e cancelamento por kill.
- **Roteiro (`buildStoryboardMessages`/`parseStoryboardDrafts`/`buildScenesFromDrafts`):** prompt em PT-BR com Cofre de Contexto, formato e contagem de cenas; resposta JSON `{"scenes":[{title,action,durationSec,camera,onScreenText,narration,prompt,negativePrompt}]}`; parser tolerante (cercas markdown, JSON ao redor), normaliza campos (clamp 1–30 s, fallback de prompt placeholder → ação + estilo visual + "cinematic lighting...", herda negativePrompt do projeto) e **1 nova tentativa** com instrução mais estrita se a saída não for JSON válido (`LLM_INVALID_OUTPUT`). `ensureProjectContextFile(project)` garante o JSONL do projeto com snapshot canônico.
- **QA (`buildQaMessages`/`parseQaResult`):** o LLM devolve `{"score":0..1,"notes":"..."}`; o runner combina com o **checklist objetivo** (`mockEvaluateQa`: keyframe, clipe intermediário, duração, proporção, prompt, texto na tela) + um check “avaliação do LLM local (coerência/contexto)” (ok = score ≥ minScore, note = comentário); `score final = média(objetivo, LLM)`, `status = passed` se score ≥ minScore e todos os checks ok. Também aceita o formato com `checks[]` (usado nos testes unitários). 1 nova tentativa em saída inválida.
- **Validado real (RX 580/CPU Ryzen 5 4600G):** Qwen2.5 0.5B ~6,3 tok/s; roteiro de 153 tokens em 24 s; QA por cena 48 tokens em 8,7 s; fluxo real do projeto: roteiro → aprovação → keyframes → aprovação → render/QA → `final` aprovado → `completed`. O modelo 0.5B às vezes copia o exemplo do formato; os fallbacks de prompt/campos e o QA combinado tornam o fluxo robusto.

### 9.3.5 Visão local para referências — VLM (`providers/vision/localVlm.ts`, `API/runtime/estudio_vlm.py`, `modules/references`)

- **Modelo (`kind: 'vision'`, `runtime.pipeline: 'vlm'`):** `smolvlm-256m-instruct` (HuggingFaceTB/SmolVLM-256M-Instruct, Apache-2.0, 11 arquivos ~513 MB, formato Idefics3/transformers) baixado pelo Hub. Não aparece no Gerador, não entra no pool e `POST /runtime/models/:id/load` o rejeita com mensagem clara (carregado sob demanda só durante cada análise).
- **Runtime (`runtime/estudio_vlm.py`):** um processo Python por análise (`RUNTIME_PYTHON -u estudio_vlm.py <job.json>`): carrega `AutoProcessor` + `AutoModelForVision2Seq` em CPU fp32 (`local_files_only=True`), ajusta o image processor (`do_image_splitting=False`, `size`/`max_image_size.longest_edge=512` — evita o erro de resize do Idefics3 no transformers 4.46), lê até `REFERENCE_MAX_FRAMES` imagens, gera com `max_new_tokens` (~60–70), `do_sample=False` e `repetition_penalty=1.1` (medido: evita loop do modelo pequeno sem degradar a frase), limpa prefixos/repetições (`trim_repetition`). Devolve `meta.descriptions[]`, `meta.text`, `meta.model`, tempos. Ao fim do processo a memória é liberada (o modelo não fica residente).
- **Node (`runLocalVlm`):** valida o modelo (`VLM_MODEL` + `kind vision` + pipeline `vlm` + arquivos instalados → `409 VLM_UNAVAILABLE` com instrução para instalar no Explorador), spawn com timeout `RUNTIME_VLM_TIMEOUT_MS`, kill no cancelamento, parse do protocolo JSON por linha; mapeia `MODEL_UNAVAILABLE`→`VLM_UNAVAILABLE`, `VALIDATION_ERROR`→400, `PROVIDER_TIMEOUT`→504, saída vazia→`VLM_INVALID_OUTPUT`.
- **Referências (`modules/references`):** `POST /references/analyze { assetId? | url?, force? }` (exatamente um), `GET /references`, `DELETE /references/:referenceId` (links). Uploads (`POST /assets`) aceitam imagem (PNG/JPG/WEBP/GIF), vídeo (MP4/MOV/WEBM/MKV/AVI) e áudio (WAV/MP3/OGG/FLAC) detectados por **assinatura mágica** (`detectMediaType`), com limite por tipo (`UPLOAD_MAX_IMAGE_MB` 10 MB / `UPLOAD_MAX_VIDEO_MB` 120 MB) — multer usa o maior limite e o service valida o limite do tipo.
  - **Imagem:** envia o arquivo direto ao VLM (prompt curto em inglês: sujeito, cenário, cores, luz, estilo). **Vídeo:** `probeVideoDurationSec` (stderr do `ffmpeg -i`), extrai N quadros (`REFERENCE_MAX_FRAMES`, default 3) em `storage/tmp/vlm-frames/<uuid>/` com `-ss t -frames:v 1 -vf scale=512:-2`, analisa cada quadro e compõe `Video (N frames): ...`; a pasta temporária é removida no `finally`. **Áudio:** upload aceito, análise recusada com `400 UNSUPPORTED_MEDIA` (mensagem explica).
  - **Links (`linkMeta.ts`):** `validateLinkUrl` só http/https, sem credenciais, bloqueia localhost/`.local`/`.internal`/IP literal e resolução DNS para faixas privadas (SSRF; `400 LINK_BLOCKED`/`LINK_INVALID`). `fetchLinkMetadata`: YouTube via oEmbed (`title`, `author_name`, `thumbnail_url`); demais páginas: GET com timeout 15 s, limite ~2,5 MB, só HTML/XML; `parseLinkMetadata` extrai `og:*`/`twitter:*`/`description`/`<title>`/canonical/`og:site_name`/`og:image` (resolvida contra a URL final) e usa o **primeiro parágrafo** (`<p>` ≥ 80 chars) como fallback de descrição, evitando menus. `downloadLinkImage` valida assinatura de imagem, limite 12 MB, grava em `storage/tmp/vlm-links/<uuid>/`. Se a imagem de capa existe: tenta o VLM; se `VLM_UNAVAILABLE`, o link é salvo só com metadados (`analysis.engine='metadata'`, `warning` orientando instalar o SmolVLM) — o link nunca falha por falta de VLM. Composição: `título. descrição. Visual: <descrição VLM>`, sem duplicar título/descrição (limite ~900 chars).
  - **Cache e armazenamento:** análise de asset fica em `asset.meta.analysis` (`ReferenceAnalysis: { text, engine: 'transformers'|'metadata', model, kind, frames, imageAnalysis?, elapsedSec, analyzedAt }`); links ficam na coleção `link_references` (`LinkReferenceRecord` com url, title, description, siteName, imageUrl, text, analysis, version). Sem `force` e com análise salva, responde do cache (0 s). `GET /references` mescla assets `upload`/`reference` e links ordenados por data (até 100).
  - **No prompt:** `POST /generations` aceita `references: [{ assetId?, url?, title?, description }]` (até 8, descrição 1–1200 chars). O `GenerationService` deduplica descrições, anexa `\n\nReference details: Título: descrição | ...` ao prompt respeitando `prompt.maxChars` (trunca com aviso “resumidas” ou ignora com aviso “ignoradas”); `kind: audio` ignora referências com aviso; guarda `params.referenceNotes`. O prompt efetivo é persistido no take (e “Repetir” o preserva).
  - **Validado real (RX 580/CPU):** SmolVLM 256M carrega em ~1,5 s; imagem (cabana na neve) analisada em ~9 s isolado / 16,6 s no 1º uso via API (“An animated scene with a house covered in snow, trees, and a warm, golden light.”); vídeo AnimateDiff de 3 quadros em ~15,6 s; link do YouTube (oEmbed + capa) em 11,5 s; Wikipédia em 11,9 s (parágrafo + “Visual: aerial view…”); link local `127.0.0.1` bloqueado com `LINK_BLOCKED`.

### 9.3.6 Editor com timeline multi-faixa (`modules/editor`, `editorComposer.ts`, `editorRunner.ts`)

- **Modelo:** `EditorProjectRecord` (coleção `editor_projects`): `editorProjectId`, `name`, `aspectRatio` (16:9, 9:16, 1:1, 4:3, 3:4, 21:9), `resolution` (`480p`/`720p`), `fps` (24/30), `clips[]`, `exportAssetId`, versão. Cada `EditorClip`: `clipId`, `track` (`video|text|audio`), `kind` (`video|image|audio|text`), `assetId` (nulo só em texto), `startSec`, `trimStartSec`, `durationSec`, `volume` (0–2), `speed` (0,5–2), `text` (até 200), `fontSize` (`small|medium|large`), `position` (`top|center|bottom`), `name`.
- **Serviço (`EditorService`):** CRUD `GET/POST /editor`, `GET/PATCH/DELETE /editor/:id`, `POST /editor/:id/export` (202 `{ job, editorProject }`). Validação Zod + coerência trilha↔tipo (texto exige texto e duração ≤ 30 s; trilha de vídeo aceita vídeo/imagem; trilha de áudio só áudio; asset precisa existir para o usuário e ter `mediaKind` igual ao `kind` → `UNSUPPORTED_MEDIA`; máximo 40 clipes). `toView` devolve `assets` dos clipes + exportado, `durationSec` (máximo `start+duration`) e `activeJob` (job `editor_export` ativo do projeto). Exportação vazia → `400 NO_SCENES`; exportação concorrente → `409 PROJECT_LOCKED` (lock `editor:<id>`).
- **Composição (`editorComposer.ts`):** `editorDimensions(aspect, resolution)` (lado menor 480/720, dimensões pares: 16:9 → 854×480 / 1280×720; 9:16 → 480×854 / 720×1280; 1:1 → 480×480 / 720×720 etc.). `composeEditorVideo` monta `ffmpeg -filter_complex`: entrada 0 = `color=c=black:s=WxH:r=FPS:d=total`; cada clipe de vídeo/imagem entra com `-ss/-t` (ou `-loop 1 -t` para imagem) e filtro `scale+pad+setsar+fps`, `setpts=(PTS-STARTPTS)/speed` (vídeo) e `setpts=PTS+start/TB`, sendo sobreposto com `overlay=0:0:eof_action=pass:enable='between(t,start,end)'`; títulos viram `drawtext` com `fontfile` (Arial/Segoe UI/Verdana no Windows; DejaVu/Liberation no Linux), `fontsize` proporcional (0,055/0,08/0,115 do lado menor), borda, `x=(w-text_w)/2`, `y` por posição e `enable` pela janela; áudio usa `-ss/-t`, `atrim`, `atempo` (0,5–2×), `volume`, `adelay`, `amix normalize=0` + `alimiter limit=0.95`, `apad`/`atrim` até a duração total. Saída: `libx264 -preset veryfast -crf 22 -pix_fmt yuv420p -r FPS -movflags +faststart` (+ `aac 160k 44.1 kHz estéreo` se houver áudio; senão `-an`), `-t total` (máx. 300 s). Sem `drawtext` no ffmpeg, títulos são omitidos; ffmpeg ausente → `FFMPEG_UNAVAILABLE`.
- **Worker (`editorRunner.ts` → job `editor_export`):** marcado `running` (5%), resolve caminhos dos assets, compõe em `storage/tmp/<jobId>/editor-export.mp4` (25% → 85%), ingere em `assets/local/editors/<editorProjectId>/<assetId>.mp4`, cria asset `kind: 'export'` (`mediaKind: video`, `meta: provider 'ffmpeg', mock false, prompt = nome do projeto, width/height/fps/durationSec, params { editorProjectId, clips, texts, hasAudio }`), atualiza `exportAssetId` e conclui o job (`result.exportAssetId`, `durationSec`). Cancelamento marca job `cancelled`; falhas viram `job.error` com o código (`FFMPEG_UNAVAILABLE`, `NO_SCENES`, `MEDIA_REQUIRED`, `ENGINE_UNAVAILABLE`).
- **Validado real na RX 580 (API ao vivo):** timeline de 3,5 s com vídeo AnimateDiff (5 s, recortado 2 s) + imagem PNG (1,5 s) + título “Estúdio Local — Editor” + narração Kokoro (2 s, volume 0.8) exportou em **0,4 s**: ffprobe = `h264 854×480 24 fps` + `aac 44100 Hz estéreo`, duração 3,5 s. Teste de integração `editor.test.ts` gera mídia real via ffmpeg e verifica o mesmo caminho.

### 9.3.7 Recursos estilo Maestro (chaves de API, Melhorar prompt, Receitas, Auto-Tune, Modo Diretor, personagens)

- **Cofre de chaves (`modules/settings/apiKeyStore.ts`):** provedores fixos (`API_KEY_PROVIDERS`): `huggingface` (hub), `openrouter`/`replicate` (cloud), `openai`/`anthropic`/`google` (text/cloud), `minimax` (video), `stability` (image), `elevenlabs` (audio). Chaves gravadas em `storage/secrets.json` (fora do `db.json` e gitignored, permissão 0o600, escrita atômica tmp+rename). `GET /settings/api-keys` devolve `{ providers: [{id, name, category, description, docsUrl, configured, masked, updatedAt}], note }` — nunca a chave; validação 8–500 chars sem espaços (`PUT /settings/api-keys/:providerId { apiKey }`, `DELETE`). `hubAuthHeaders(baseUrl)` só adiciona `Authorization: Bearer` quando o host termina em `huggingface.co` (usado no HEAD e no GET do `installRunner`).
- **Melhorar prompt (`modules/llm/llmService.ts`):** `POST /llm/enhance { kind: image|video|audio, prompt (1–3000), modelId? }` → `{ enhanced, mode: 'local'|'cloud'|'template', model, note }`. Ordem: se `LLM_MODE=local` tenta o LLM local (Qwen2.5 0.5B, `runLocalLlm`, `maxNewTokens` 170/260, sistema específico por tipo: prompt visual em inglês para imagem/vídeo, pontuação expressiva para narração); falhando ou desligado, tenta nuvem **somente** se houver chave (OpenRouter `openai/gpt-4o-mini` → OpenAI `gpt-4o-mini`, timeout 25 s); senão template determinístico (`templateEnhance`; áudio normaliza reticências/pontuação e quebra parágrafos). `cleanEnhancedText` remove cercas/rótulos/aspas. Testes cobrem template/validação e o modo local com runtime fake.
- **Receitas (`modules/presets`):** coleção `presets`; `GET/POST/DELETE /presets` (`name` 1–80, `kind`, `modelId`, `prompt`, `negativePrompt`, `advanced { seed, steps, quantization }`, `audioParams`, `format { aspectRatio, resolution, durationSec }`; Zod strict; `201` ao criar, `404` ao excluir inexistente). No FRONT, `RecipeBar` no topo do Gerador aplica a receita ao rascunho (tipo, modelo, prompt, avançado, áudio, formato) e “Salvar atual” usa o estado do rascunho/modelo selecionado.
- **Auto-Tune (`EngineService.autotune`):** `GET /engine/autotune` lê `RUNTIME_GPU_VRAM_GB`, RAM total/livre e nº de CPUs e sugere `quantization` (`auto` ≥ 7 GB; `8` 3,5–7 GB; `4` < 3,5 GB), `videoDurationSec` (4 s com folga; 2 s com pouca VRAM/RAM < 10 GB), `videoResolution: '480p'`, `audioModel`/`audioModelQuality`, `visionModel`, `contextTokens` + `note`; card no Motor com “Aplicar no Gerador” (ajusta `advanced.quantization` e `formatByKind.video.durationSec/resolution`).
- **Modo Diretor (`POST /projects/:id/run { autoApprove: true }`):** `runSchema` aceita `autoApprove`; o job `workflow` guarda em `params`. No `projectRunner`, ao chegar num nó `gate`, se `autoApprove` e o conteúdo estiver pronto (`storyboardMissing`/`keyframesMissing`/`finalMissing` vazios), o gate é aprovado automaticamente (`status: approved`, `hash` atual, `approvedAt`, `approvedBy: 'director'`, `note: 'Aprovado automaticamente (Modo Diretor).'`, `final` marca `completed`), registra log e segue; se faltar algo, loga aviso e pausa como no fluxo manual. Sem a flag, o comportamento é o atual (pausa e aguarda aprovação). No FRONT, botão “Modo Diretor” no cabeçalho do projeto (ao lado de “Executar fluxo”).
- **Biblioteca global de personagens (`modules/characters`):** coleção `characters` (`characterId`, `name`, `description`, `refAssetIds[]` até 10, versão). `GET/POST /characters`, `PATCH/DELETE /characters/:characterId` (soft delete; `refAssetIds` validadas contra assets do usuário → `404 NOT_FOUND`; nome obrigatório 1–80). No FRONT, no Cofre de Contexto: botão de salvar cada personagem na biblioteca e select “Importar da biblioteca…” que adiciona nome/descrição ao projeto atual (sem duplicar pelo nome).
- **Fora do escopo desta fase (backlog):** provider de vídeo em nuvem (MiniMax H3/Hailuo) usando a chave do cofre, upscaler neural (Real-ESRGAN ncnn), geração local de música/SFX, legendas queimadas (SRT) e uso do RuntimePool real no `projectRunner`.

### 9.3.8 Editor 2.0 e ferramentas de mídia (transições, arrastar, frame→Gerador, upload de trilha, upscale)

- **Transição (`EditorClip.transition`: `'none' | 'fade'`, padrão `none`):** clipes de vídeo/imagem com `fade` recebem no composer `format=rgba,fade=t=in:st=0:d=min(0.3,dur/2):alpha=1,fade=t=out:st=dur-d:d=min(0.3,dur/2):alpha=1` antes do offset `setpts=PTS+start/TB`; o overlay respeita o alpha. Parado sobre fundo preto = fade-in/out; **sobreposto a outro clipe na mesma trilha = cross-dissolve** (medido: em 50% do fade sobre vermelho+azul o pixel fica roxo ~ (107,0,144)). Texto/áudio normalizam `transition='none'`. Zod valida o enum; o campo entra no PATCH de clipes.
- **Arrastar blocos na timeline (FRONT):** `TrackRow` usa Pointer Events + `setPointerCapture` + `touch-action: none`; calcula `pxPorSegundo = larguraDaFaixa / span`, converte `deltaX` em segundos e encaixa em 0,25 s; durante o arraste o bloco é posicionado localmente (sem PATCH por movimento) e no `pointerup` chama `patchClip(clipId, { startSec })` (PATCH único). Clique sem arrastar só seleciona. O inspetor continua com campos numéricos e botões ±0,5 s.
- **Frame → Gerador (`POST /editor/:editorProjectId/frame { clipId, timeSec? }` → `201 AssetView`):** para clipe de **imagem** devolve o próprio asset (sem copiar); para clipe de **vídeo** valida ffmpeg, calcula `t = trimStart + min(timeSec ?? min(0,5; dur×speed/2), dur×speed - 0,05)`, extrai 1 quadro PNG (`-ss t -frames:v 1`) em `storage/tmp/frames/<uuid>/`, ingere em `assets/local/editors/<editorProjectId>/<frameAssetId>.png` e cria asset `kind: 'reference'` (`mime: image/png`, `meta: provider 'ffmpeg', mode 'editor_frame', prompt 'Frame de <projeto>', params { editorProjectId, clipId, timeSec }`). Clipes de texto/áudio → `400 VALIDATION_ERROR`; clipe inexistente → `404`. No FRONT, “Frame → Gerador” no inspetor copia o asset para o rascunho (`media.start_image`), troca o tipo para vídeo se necessário e navega para `/generate`. Validado real: frame em `t=0,8 s` do clipe AnimateDiff → `Validação real - frame.png` servido em `/files` com assinatura PNG.
- **Upload de trilha/música/SFX no Editor:** a aba **Áudios** da biblioteca lateral ganhou o botão “Enviar trilha / música / SFX” (input `audio/*,.wav,.mp3,.ogg,.flac,.m4a`, limite `UPLOAD_MAX_VIDEO_MB`) que usa o mesmo `POST /assets` (assinatura mágica) e invalida a lista; o asset entra na biblioteca como `upload`/`mediaKind: audio` e pode ser adicionado à trilha de áudio (trim, velocidade, volume, atraso/mix).
- **Upscale 2×/4× (`POST /assets/:assetId/upscale { factor: 2|4, engine?: 'auto'|'lanczos'|'realesrgan' }` → `202 { job, asset }`):** job `asset_upscale` (`runAssetUpscaleJob` em `modules/assets/upscaleRunner.ts`, lock `upscale:<assetId>`, concorrente → `409 CONFLICT`). Valida: asset do usuário (`404`), áudio → `400 UNSUPPORTED_MEDIA`, SVG simulado → `400 UNSUPPORTED_MEDIA`, fator fora de 2/4 → `400 VALIDATION_ERROR`; `engine='realesrgan'` em vídeo → `400 VALIDATION_ERROR` (“amplia apenas imagens”) e sem exe/modelo disponível → `400 VALIDATION_ERROR` citando `REALESRGAN_EXE`. **Motor (`realesrgan.ts`):** `getRealesrganInfo()` exige `REALESRGAN_EXE` existente e `<modelsDir>/<REALESRGAN_MODEL>.param/.bin` (modelsDir padrão: `<pasta do exe>/models`; `REALESRGAN_MODEL` padrão `realesrgan-x4plus`); `runRealesrgan` executa o `realesrgan-ncnn-vulkan.exe` via spawn direto (`-i/-o/-n/-s`, `-m` só quando a pasta difere da padrão), timeout 600 s e cancelamento por kill. No runner: imagens com `engine auto` usam Real-ESRGAN quando disponível (senão loga aviso e usa lanczos); `engine realesrgan` explícito falha com `ENGINE_UNAVAILABLE` se o exe falhar; falha em `auto` apaga a saída parcial e cai para lanczos com aviso no job. `meta`: `provider 'realesrgan'|'ffmpeg'`, `modelId 'realesrgan'|'upscaler'`, `params { upscaleFactor, sourceAssetId, mediaKind, engine: 'realesrgan'|'lanczos', model }`; `job.result` inclui `engine`/`model`. `/engine/status.upscaler` expõe `{ realesrgan: getRealesrganInfo(), fallback: 'ffmpeg lanczos' }` e o Motor mostra disponibilidade/modelo. Validado real: src `512×288` → `1024×576` em 9,2 s com `realesrgan-x4plus` (2×) e fallback lanczos em 0,2 s quando `REALESRGAN_EXE` está vazio. Runner: probe de dimensões lendo o stderr do `ffmpeg -i` (linha `Video:`), filtro `scale=iw*f:ih*f:flags=lanczos`; imagem → PNG 1 frame; vídeo → `libx264 -preset veryfast -crf 20 -pix_fmt yuv420p -c:a copy` (fallback `-c:a aac -b:a 160k` se o áudio de origem não couber em MP4) + faststart; salva `assets/local/upscaled/<uuid>.png|mp4`, asset `kind: 'upscaled'` (`mediaKind` pelo mime, `meta: provider 'ffmpeg', modelId 'upscaler', mode 'upscale', prompt '<nome> (f×)', width/height originais×fator, params { upscaleFactor, sourceAssetId, mediaKind }`), `job.result { assetId, factor, width, height }`; o original não é alterado. No FRONT, botões “2×/4×” em cada imagem/vídeo não-SVG na Biblioteca (toast + refresh da lista). Validado real: PNG 512×288 → 1024×576 (2×) e vídeo 160×90 com AAC → 640×360 (4×); testes `upscale.test.ts` cobrem validações e imagem 2× + vídeo 4× reais.
- **Front (detalhes):** `EditorWorkspacePage` ganhou `transition` no inspetor, `onMove` nas 3 trilhas (arrastar), botão “Frame → Gerador” (`editorApi.frame`), envio de áudio (`assetApi.upload`); `LibraryPage` ganhou botões 2×/4× (`assetApi.upscale`); `JobType` no FRONT inclui `asset_upscale` (rótulo “Ampliação (upscale)”) e `JobsPage`/`ProjectJobsTab` foram atualizados.
- **Legendas SRT (`EditorProjectRecord.subtitles`, até 20.000 caracteres):** `PATCH /editor/:id { subtitles }` salva o SRT; o composer usa `parseSrt` (tolerante a BOM, CRLF, horas opcionais, `,`/`.` nos milissegundos, tags HTML removidas, blocos inválidos ignorados, até 300 cues) e, quando o ffmpeg tem `drawtext`, emite `drawtext` por linha de cada cue na base central (`x=(w-text_w)/2`, `y=h-margem-linha`, `fontsize ≈ 0,058×lado menor`, `box=1:boxcolor=black@0.55`, quebra em ~42 caracteres/linha, máximo 4 linhas, `enable='between(t,start,end)'`), encadeado após overlays/títulos (`[current] → [vsubs]`); `ComposeEditorResult.subtitles` e `asset.meta.params.subtitles` trazem a contagem e o log cita “N legenda(s)”. Sem `drawtext`/sem cues, exporta sem legendas. Validado real: projeto com 2 cues exportou 854×480 H.264+AAC 3,2 s com `params.subtitles: 2`.
- **Dividir clipe (FRONT):** botão “Dividir” (ícone tesoura) no inspetor chama `splitClipInTwo` (`utils/editor.ts`): o clipe vira dois — o da esquerda mantém início, transição e `trimStart`; o da direita começa em `start + duraçãoEsquerda`, dura o restante, tem `trimStart += duraçãoEsquerda × velocidade` (vídeo/áudio; imagem/texto não deslocam) e `transition: 'none'`; duração mínima 0,25 s por parte; botão desabilitado para clipes < 0,6 s. É um PATCH normal de `clips` (mesma validação do servidor); testado em `utils/editor.test.ts`.

### 9.3.9 Projetos com mídia real (`modules/projects/projectMedia.ts`, integração no `projectRunner`)

- **Quando ativa:** somente com `ENGINE_MODE=local` e modelos reais utilizáveis (`pickProjectModel(kind, preferred)`: usa o `model` do nó se for real/instalado/suportado, senão tenta padrões curados — imagem `dreamshaper-8` → `dreamshaper-8-lcm` → `sd-turbo` → `realistic-vision-51` → `sd15-base`; vídeo `animatediff-lightning`; áudio `piper-pt-br` → `kokoro-pt-br`). Sem modelo real (ou em `ENGINE_MODE=mock`), o runner segue no caminho simulado (SVG, MP4 colorido, WAV de bipes) — os testes em mock continuam iguais.
- **Keyframes (`generateRealKeyframe`):** `planGeneration` kind `image`, modo `t2i`, `aspectRatio` do projeto (21:9 → 16:9), `resolution: '512'`, `steps` limitado a **4–8** (o nó do workflow traz 28 do mock; 8 passos ≈ 40 s na RX 580 contra ~110 s com 28), `quantization: '8'` (≈ 16 bits visualmente e libera VRAM/RAM para o modelo de vídeo depois), seed da cena quando houver; prompt = `scene.prompt + visualStyle`, negativo = `scene.negativePrompt || project.context.negativePrompt`. Executa pelo `LocalProvider` (RuntimePool quando ligado), ingere o arquivo como asset `keyframe` (`mock: false`, `provider: 'local'`, `modelId`, `params.real: true`).
- **Movimento (`generateRealMotion`):** `planGeneration` kind `video`, modo `t2v`, `resolution: '480p'`, `durationSec` = clamp(duração da cena, 2–10), `quantization: '8'`, steps/guidance do nó; AnimateDiff gera o clipe (ex.: 854×480, 8 fps, 2 s) ingerido como asset `motion` (`mock: false`, `provider: 'local'`). O `redraw` e o `post` copiam o clipe preservando `mock`/`provider`/`modelId` reais (antes forçavam `mock: true`).
- **Troca de modelo no pool (evict):** `runWithPoolEvict` executa no provider local e, se o pool responder `RUNTIME_MEMORY_FULL` (o projeto alterna imagem → vídeo e os dois modelos não cabem juntos), chama `runtimePool.unloadAll()` e tenta **uma vez** de novo. Ex.: DreamShaper 8 (8 bits, ~2,35 GB VRAM / 2,74 GB RAM reservados) bloqueava o AnimateDiff (8 bits) por RAM orçada; após a ejeção o AnimateDiff carrega sozinho e gera.
- **Narração TTS (`generateRealNarration` + `muxNarrationIntoVideo`):** no nó `compose`, se `tts !== false` e houver modelo de áudio real, cada cena com `narration` não vazia gera um WAV pelo `LocalProvider.run` (kind `audio`, modo `t2a`, `planGeneration` com modelo Piper/Kokoro). Falha de TTS em uma cena é logada como aviso e não derruba o projeto. Os WAVs são concatenados (`ffmpeg -f concat` → `narration.wav` pcm_s16le) e mixados no final: `-i final.mp4 -i narration.wav -filter_complex [1:a]apad[a] -map 0:v:0 -map [a] -c:v copy -c:a aac -b:a 160k -ar 44100 -ac 2 -shortest -movflags +faststart` (o `apad + shortest` preserva a duração do vídeo mesmo com narração mais curta/longa). O asset `final` ganha `params.narration`, `params.narrationModel`, `params.real`; se algum clipe da cena não é simulado, o final fica `mock: false`, `provider: 'ffmpeg'`. O nó `post` padrão passou a ter `tts: true` (no mock não há modelo de áudio real, então nada muda).
- **Quantização — correção `QuantLinear`:** o `forward` passou a se chamar `input` (como no `nn.Linear`), aceitando chamadas posicionais e `layer(input=x)`. O pipeline do AnimateDiff em 8 bits chamava `input=` e falhava com `QuantLinear.forward() got an unexpected keyword argument 'input'`; o `QuantConv2d` recebeu o mesmo ajuste. (Processos do pool já carregados precisam ser ejetados/recarregados para pegar o código novo.)
- **Validado real na RX 580 (projeto de 1 cena, 2 s, Modo Diretor):** 1ª execução gerou keyframe real 512×288 (DreamShaper 8, 8 bits; levou ~110 s por causa dos 28 steps — agora limitado a 8) e falhou ao carregar o AnimateDiff por `RUNTIME_MEMORY_FULL`; com o evict a 2ª execução falhou por `QuantLinear input=`; após a correção e ejeção do pool, a 3ª execução concluiu em **106 s**: keyframe reaproveitado, movimento real 854×480 2 s (`modelId: animatediff-lightning`, `mock: false`), narração `piper-pt-br` mixada, `final` com `mock: false`, `provider: 'ffmpeg'`, `params { narration: true, narrationModel: 'piper-pt-br', real: true }` e ffprobe = `h264 854×480 8 fps` + `aac 44100 Hz estéreo`, duração 2,0 s; gates `approvedBy: director` e projeto `completed`. (O `meta.width/height` do final continua usando as dimensões do projeto — 1280×720 — mesmo quando o clipe real tem outra resolução; os arquivos de cena trazem a resolução real.)
- **Teste (`projectsReal.test.ts`):** catálogo temporário com modelos reais falsos (imagem/`sd15`, vídeo/`animatediff`, áudio/`piper`), `fake_project_runtime.py` (PNG 1×1 para imagem e MP4 azul 160×90 via ffmpeg para vídeo) e `fake_audio_runtime.py`; `ENGINE_MODE=local` + `autoApprove` → keyframe/motion/clip com `mock=false` e `provider=local`, final `mock=false`/`provider=ffmpeg` com `params.narration=true`, `params.narrationModel='piper-pt-br'`, `params.real=true`, logs de keyframe/movimento/narração e arquivo MP4 válido (`ftyp`).
- **Rerun por cena com mídia real (`runSceneRerun`):** `stage: 'keyframe'` usa `pickProjectModel('image')` + `generateRealKeyframe` (nodeParams `{}` → 8 passos, 8 bits) e grava asset `keyframe` real (`mock:false`, `provider:'local'`, `params.real:true`); `stage: 'render'` usa `pickProjectModel('video')` + `generateRealMotion` e grava `motion` real, com `redraw`/`post` preservando `mock`/`provider`/`modelId` reais (antes forçavam mock). Sem modelo real, o rerun segue simulado (SVG/MP4 colorido). Logs “Keyframe real com … (rerun)” / “Movimento real com … (rerun)”. Validado real na RX 580: rerun `render` do projeto de 1 cena em 99 s (≈48 s de carga do AnimateDiff 8 bits + geração 2 s) → clipe 854×480 2 s `mock=false`/`provider=local`/`modelId=animatediff-lightning`; teste cobre rerun de render e de keyframe com os runtimes falsos.

### 9.3.10 Fala → texto (STT): Whisper local e legendas automáticas (`providers/speech/localStt.ts`, `runtime/estudio_stt.py`, `modules/editor`)

- **Modelo (`kind: 'speech'`, `runtime.pipeline: 'stt'`):** `whisper-base` (openai/whisper-base, Apache-2.0, 11 arquivos ~290 MB, transformers) baixado pelo Hub e listado no Explorador com o filtro **Fala**. Não aparece no Gerador, não entra no pool e `POST /runtime/models/:id/load` o rejeita (mensagem explica que é carregado sob demanda ao gerar legendas no Editor); `etaHint` é `null`, `autotune` sugere `speechModel` e `/engine/status` expõe `stt: { model, script }`.
- **Runtime (`runtime/estudio_stt.py`):** um processo Python por transcrição (`RUNTIME_PYTHON -u estudio_stt.py <job.json>`): lê o áudio (WAV é decodificado direto em `wave` — PCM 8/16/32 bits, canais convertidos para mono, reamostragem linear para 16 kHz com `numpy`; outros formatos são convertidos pelo ffmpeg para WAV 16 kHz mono), carrega `pipeline('automatic-speech-recognition', model/tokenizer/feature_extractor = modelDir, device=-1, torch_dtype=float32)` com `local_files_only` (modelDir local), chama `asr({'array', 'sampling_rate': 16000}, return_timestamps=True, generate_kwargs={'language': language, 'task': 'transcribe'})` e converte os chunks `{timestamp: [início, fim], text}` em **SRT** (`build_srt`: timestamps ausentes herdam o fim anterior / duração do áudio; último trecho sem fim usa a duração; sem chunks usa o texto inteiro como um cue; `fmt_srt_time` com arredondamento de ms). Limpa `forced_decoder_ids` (aviso do transformers), `torch.set_num_threads(min(8, cpu-1))`; ao terminar o processo libera o modelo. Meta: `{ engine, task:'stt', model, language, text, srt, cues, chunks, durationSec, loadSec, elapsedSec, totalSec }`. Erros: `MODEL_UNAVAILABLE` (sem config.json/pesos), `VALIDATION_ERROR` (áudio ausente/vazio/não decodificável), `STT_INVALID_OUTPUT` (sem fala reconhecida).
- **Node (`runLocalStt`/`resolveLocalSttModel`):** valida `STT_MODEL` (catálogo + `kind speech` + pipeline `stt` + instalado → `409 STT_UNAVAILABLE` com instrução para instalar no Explorador), spawn com timeout `RUNTIME_STT_TIMEOUT_MS` (600 s), kill no cancelamento, parse JSON por linha; mapeia `MODEL_UNAVAILABLE`→`STT_UNAVAILABLE` (409), `VALIDATION_ERROR`→400, `STT_INVALID_OUTPUT`→422, timeout→`PROVIDER_TIMEOUT` (504), saída vazia→`STT_INVALID_OUTPUT`.
- **API (`EditorService.transcribeSubtitles`):** `POST /editor/:editorProjectId/subtitles/transcribe { clipId?, language?, save? }` — sem `clipId` usa o primeiro clipe de áudio da timeline (ordenado por `startSec`); `clipId` precisa existir (`404`) e ser `kind: audio` (`400` “Adicione um clipe de áudio…”); asset precisa existir no storage (`404`); `language` default `pt`. Roda o Whisper, trunca o SRT em 20.000 caracteres, salva em `project.subtitles` quando `save !== false` (atualiza `version`) e devolve `{ srt, text, cues, language, model, elapsedSec, saved, clipId }`. Front: botão **“Gerar do áudio (Whisper)”** no card Legendas do Editor (usa o clipe de áudio selecionado ou o primeiro; preenche a textarea e salva; toast com nº de trechos e tempo).
- **Validado real na RX 580 (CPU):** `whisper-base` instalado em `API/models/whisper-base` (290 MB, 11 arquivos); narração Kokoro `pf_dora` de 5,76 s transcrita pelo endpoint em **7,7 s** → `SRT` com 2 trechos (“Atenção, uma história de mistério começa agora.” 0,000–3,360 e “Escute com calma.” 3,920–5,760), salvo no projeto e exportado em seguida (854×480 H.264 + AAC 3,2 s, `params.subtitles: 1` — cue 2 começa depois do fim do vídeo e é ignorada). Testes `editorStt.test.ts` com `fake_stt_runtime.py` cobrem geração/salvamento, `save:false`, clipes inválidos/inexistentes, `STT_UNAVAILABLE` e recusa no pool.

### 9.3.11 Licença offline Ed25519, produção local e instalador (Fase 4 — `modules/license`, `app.ts`, `scripts/install.ps1`)

- **Formato e verificação (`modules/license/licenseService.ts`):** chave `EL1.<payloadBase64Url>.<assinaturaBase64Url>` onde a assinatura Ed25519 (`crypto.verify(null, "EL1.<payload>", publicKey, sig)`) cobre os bytes `EL1.<payloadBase64Url>`; payload validado por Zod strict `{ v: 1, id, holder, plan: 'trial'|'pro'|'team', issuedAt, expiresAt?: string|null, machine?: string|null, features?: string[] }`. Chave pública: `env.LICENSE_PUBLIC_KEY` (aceita `\n` literal) ou `DEFAULT_LICENSE_PUBLIC_KEY` embutida (SPKI PEM); a chave **privada** nunca vai para o repositório (`scripts/license-keygen.mjs` grava em `storage/keys/license-private.pem`, dentro de `storage/` gitignored, 0o600). `machineFingerprint()` = 16 hex (4 grupos `XXXX-XXXX-XXXX-XXXX`) de `sha256(hostname|platform|arch|cpuModel)`, estável e calculado localmente. `verifyLicenseKey` puro devolve `{ ok, payload, status, daysLeft }` ou `{ ok:false, reason: 'format'|'signature'|'schema'|'machine'|'expired' }`; `daysLeft = ceil((expiresAt - now)/dia)` e `expiresAt` nulo = sem expiração; licença com `machine` só vale naquela impressão digital; `issuedAt` precisa ser data válida (não bloqueia por relógio adiantado).
- **Persistência e serviço:** licença ativada em `storage/license.json` (`{ version: 1, key, activatedAt }`, 0o600, tmp+rename); `LicenseService.status()` devolve `{ status: unlicensed|active|trial|expired|invalid, plan, holder, licenseId, issuedAt, expiresAt, daysLeft, features, machineBound, machineFingerprint, enforcement, reason, message }`; `activate(payload)` rejeita chave fora de 20–8000 chars ou inválida com `400 LICENSE_INVALID` (motivo em `errors.reason`), sem gravar nada; `remove()` apaga o arquivo. `LICENSE_ENFORCEMENT=off|warn|strict` (padrão `off`): nesta versão a licença é informativa — a mensagem de status inclui a nota do modo e **nenhum recurso é bloqueado** (`strict` reservado para a distribuição).
- **Rotas:** `GET /license` (status), `POST /license/activate { key }`, `DELETE /license` (remove). Código de erro novo: `LICENSE_INVALID`. Scripts operacionais: `scripts/license-keygen.mjs [caminho.pem] [--force]` (gera par, grava privada, imprime pública + linha `LICENSE_PUBLIC_KEY="…"` para o `.env`) e `scripts/license-sign.mjs --key <privada> --holder "…" --plan trial|pro|team [--days 365 (0=sem expiração)] [--machine XXXX-XXXX-XXXX-XXXX] [--features a,b] [--id LIC-…] [--out licenca.txt]` (UUID-like `LIC-…`, `issuedAt` agora, `expiresAt` calculado, imprime a chave `EL1.…`).
- **Produção local / instalador:** `env.SERVE_FRONT` (bool, default `false`) e `env.FRONT_DIST_DIR` (`../FRONT/dist`): em `app.ts`, depois de `/api/v1`, cria `express.static(distDir)` + fallback `GET` para `index.html` apenas para caminhos fora de `/api` e `/files` e métodos GET/HEAD (POST/outros seguem no 404 JSON; sem `index.html` cai no 404 JSON). `scripts/install.ps1` (UTF-8 com BOM para Windows PowerShell 5): confere Node 20+/npm, `npm install` + `npm run build` na API e no FRONT, roda `setup_runtime.ps1` (salvo `-SkipRuntime`), cria `API/.env` a partir do `.env.example` se ausente (`ENGINE_MODE=local`, `RUNTIME_PYTHON=<PythonExe>`, `SERVE_FRONT=true`) sem sobrescrever `.env` existente, gera `Iniciar Estudio Local.bat` na raiz (compila a API se `dist/server.js` faltar, abre `http://localhost:3333`, roda `node dist/server.js`). Instalador validado com `-SkipRuntime -SkipBuild` (npm install API/FRONT ok e `.bat` gerado) e sintaxe conferida pelo parser do PowerShell; o guia operacional completo é `docs/INSTALACAO.md` (requisitos, manual, produção, backup/restauração, licença, atualização, troubleshooting).
- **Front (Configurações):** novo componente `LicenseCard.tsx` acima das chaves de API — badge de status, mensagem, impressão digital com “Copiar”, dados da licença (titular/plano/ID/emissão/validade/dias/vínculo/recursos/exigência), textarea da chave, “Ativar licença” e “Remover licença” (`licenseApi.status/activate/remove`; query `['license']`). Testes: `license.test.ts` (5 cenários com par Ed25519 gerado no teste, `LICENSE_PUBLIC_KEY` sobrescrito, persistência/remoção, erros por motivo e `verifyLicenseKey` com relógio injetado), `serveFront.test.ts` (SPA fallback + /api/files intactos). API 102 testes; FRONT 25.

### 9.3.12 Modelos grandes quantizados (SDXL) e alvo de VRAM (`RUNTIME_VRAM_TARGET_PERCENT`, pipeline `sdxl`)

- **Alvo de VRAM (padrão 80%):** `vram_budget_bytes(device)` no runtime lê `ESTUDIO_GPU_VRAM_GB` (VRAM total) e `ESTUDIO_VRAM_TARGET_PERCENT` (padrão 80, faixa 30–100, passado pelo Node via `RUNTIME_VRAM_TARGET_PERCENT`) e devolve `int(vram_gb × pct/100 × GB)` — em 8 GB o plano usa até **6,4 GB**, deixando ~20% para picos/ativações. `build_plan`/`fits` comparam `need_vram` com esse orçamento (menos reservas de outros modelos carregados); `/engine/status.runtime` expõe `vramBudgetGb` + `vramTargetPercent`, `memoryNote` explica o alvo, `/runtime/models` inclui `vramTargetPercent` e `supportedPipelines: ['sd15','sd15-lcm','sd-turbo','sdxl','animatediff']`. Ajustável no `.env` (`RUNTIME_VRAM_TARGET_PERCENT=80`).
- **SDXL no runtime (`pipeline: 'sdxl'` — `IMAGE_LOCAL_PIPELINES` no Node inclui `sdxl`; `SUPPORTED_PIPELINES` no Python também):** `load_sdxl_with_variants` usa `StableDiffusionXLPipeline.from_pretrained(..., variant='fp16', add_watermarker=False)` (sem safety checker). Para **quantizado na GPU (`bits < 16` e tier GPU)**: `load_sdxl_quantized` carrega **componente por componente** — UNet fp16 (~5,1 GB) → `quantize_model(unet, bits)` → `.to(device)` → libera CPU; depois `CLIPTextModel` (text_encoder) e `CLIPTextModelWithProjection` (text_encoder_2), cada um quantizado e movido antes do próximo; por fim `StableDiffusionXLPipeline.from_pretrained(model_dir, unet=…, text_encoder=…, text_encoder_2=…, variant='fp16', add_watermarker=False)` carrega só VAE/scheduler/tokenizers. Pico de RAM ~5,5 GB em vez de ~7,7 GB (cabe nos 14 GB da máquina de referência). O caminho não-quantizado usa o load completo; o bloco genérico de quantização foi ajustado para iterar `text_encoder` **e** `text_encoder_2`. Scheduler (`configure_scheduler`): se o `model_index` traz `EulerAncestralDiscreteScheduler` (SDXL-Turbo) mantém Euler-Ancestral com `timestep_spacing='trailing'`; caso contrário usa `EulerDiscreteScheduler` `trailing`. VAE slicing/tiling e attention slicing ativados para `sdxl`. `generate_with_entry`: SDXL roda **texto→imagem** (`output_type='latent'` → decode manual pelo VAE; fallback de `image_processor` com `VaeImageProcessor`); **i2i com SDXL é recusado** com mensagem clara (`PlanError`).
- **Estimativa (inalterada, conservadora):** `estimate_quantized_bytes` considera 93% dos pesos quantizados (UNet + text encoders, com escala fp16 por grupo de 64) e 7% em fp16 (VAE); para SDXL-Turbo fp16 6,94 GB: 16 bits → `need_vram = 7,72 GiB` (> 6,4 GiB, **rejeitado** no alvo de 80% de 8 GB; cabe em orçamento de 100%); 8 bits → `estimate ≈ 3,55 GiB` + 1,25 GiB + contexto = **~4,8 GiB**, primeira opção do `auto` dentro de 6,4 GiB; 4 bits ≈ 3,3 GiB.
- **Catálogo (18 modelos):** `sdxl-turbo` (stabilityai/sdxl-turbo, 18 arquivos fp16 ~6,94 GB, Stability AI Community License → `open_restricted`, 1–4 passos, CFG 0, resolução 512/768/1024, `t2i`; `eta = 40 + steps*4*(w*h)/589824`) e `juggernaut-xl-v9` (RunDiffusion/Juggernaut-XL-v9, 18 arquivos fp16 ~6,94 GB, CreativeML OpenRAIL-M, 10–30 passos, CFG 2–10, 768/1024, `t2i`, `unfiltered: true`). O tamanho aparece no Explorador (ex.: “~6,9 GB”) e o rótulo do pipeline explica “modelo grande quantizável (8 bits ≈ 16 bits)”.
- **Validado real na RX 580 (2026-12-29):** Hub instalou `sdxl-turbo` (18 arquivos, 172 s, `sizeBytes` 6.940.751.526 ≈ 6,46 GiB); `GET /engine/status` mostrou `vramBudgetGb: 8 · vramTargetPercent: 80`; 1º take (768×768, 2 passos, CFG 0, seed 42) → plano automaticamente **GPU inteira (DirectML) · 8 bits** (16 bits rejeitado pelo alvo de 6,4 GB), carga componente por componente em **109 s** (bibliotecas 5 s + UNet fp16 → quantização 8 bits → GPU + CLIP-L/OpenCLIP-bigG), geração 24 s (passo 1 8 s, passo 2 4 s + decode), **total 133 s**; saída PNG 768×768 `mock=false`, `modelId: sdxl-turbo`, `runtime: sdxl`, `device: DirectML (AMD Radeon RX 580 2048SP)`. 2º take (768×432, seed 7) reutilizou o modelo no pool (`reusedLoadedModel: true`) em **20 s**. `juggernaut-xl-v9` não foi baixado/validado na GPU (mesmo pipeline SDXL; arquivos fp16 conferidos na API do HF).

### 9.3.13 Modelos sem filtro de conteúdo (`unfiltered`) e uso responsável

- **Schema:** `catalog/schema.ts` ganha `unfiltered: z.boolean().default(false)` (strictObject); `ModelSpec`/`HubModelView`/`CatalogModelView` expõem o campo (`hubService` inclui `unfiltered: model.unfiltered`; `GET /catalog/models` espalha o spec) e o FRONT (`CatalogModel`, `HubModelView`) mostra badge **“Sem filtro · 18+”**, filtro **“Sem filtro (18+)”** no Explorador (`ExplorerFilter = ... | 'unfiltered'`) e aviso de uso responsável no cartão do Hub. No Gerador (`ModelStep`, modal de detalhes) o modelo aparece com o mesmo selo.
- **Sem safety checker no runtime:** pipelines de imagem SD 1.5 já usam `safety_checker=None, requires_safety_checker=False`; SDXL usa `add_watermarker=False` e não tem safety checker; AnimateDiff não possui safety checker. Nenhum filtro de prompt é aplicado pelo app — a moderação é responsabilidade de quem opera o estúdio local.
- **Modelos adicionados (todos `unfiltered: true`):** `josiefied-qwen2.5-0.5b-abliterated` (Goekdeniz-Guelmez/Josiefied-Qwen2.5-0.5B-Instruct-abliterated-v1, Apache-2.0, 9 arquivos ~1,26 GB, `kind: text`/pipeline `llm` — usado como `LLM_MODEL` nos Projetos/“Melhorar prompt”; mesmo runtime `estudio_llm.py`, CPU; validado real: carga ~3,8 s + 23 tokens em 4,8 s), `majicmix-realistic-v7` (digiplay/majicMIX_realistic_v7, SD 1.5 fp16 13 arquivos ~2,2 GB, OpenRAIL-M, `kind: image`/pipeline `sd15`, t2i + i2i, `unfiltered: true`; validado real na RX 580 com 512×768 personalizado, 8 passos, 16 bits, 44 s, `mock=false`) e `juggernaut-xl-v9` (SDXL comunidade, ~6,94 GB, `unfiltered: true`).
- **Limites de uso (documentados na UI e nos docs):** modelos sem filtro destinam-se a maiores de 18 anos e conteúdo legal e consentido; não gerar conteúdo com menores, pessoas reais sem consentimento ou qualquer conteúdo ilegal; respeitar a licença de cada modelo (OpenRAIL-M/Community License). O app é local e não envia prompts para servidores.
- **Testes:** `catalog.test.ts` verifica os 18 ids, `unfiltered` dos 3 modelos, pipeline `sdxl`, licenças e tamanho > 6,9 GB do SDXL. Hub/Explorer testados por typecheck/build do FRONT (25+2 testes Vitest).

### 9.3.14 Dimensões personalizadas de imagem (`width`/`height`)

- **API/plano (`catalog/plan.ts`):** `planGeneration` lê `params.width`/`params.height` (removidos antes do `normalizeParams`) para modelos `kind: 'image'`; exige **os dois** valores; limita a `64–2048` px (`IMAGE_CUSTOM_MIN_SIDE`/`IMAGE_CUSTOM_MAX_SIDE`) e arredonda para múltiplo de 8 (`IMAGE_CUSTOM_STEP`), avisando “Dimensões ajustadas para W×H px…” quando muda algo; valores inválidos → fallback proporção+qualidade com aviso; só uma dimensão → aviso “Informe largura e altura juntas…”; vídeo ignora com aviso “só valem para imagem”. Os valores normalizados entram em `params.width/height` e em `resolved.width/height` (`resolveSize` dá precedência a width/height em imagens; vídeo segue `aspectRatio`+`resolution`). O `GenerationService` já persiste `width/height` resolvidos em `params` e envia ao runtime pelo job (`width`, `height`).
- **Front:** `DraftFormat` ganhou `width?: number | null` e `height?: number | null` (persistidos no rascunho). `FormatStep` (somente imagem) mostra o checkbox **“Dimensões personalizadas (largura × altura em px)”**; ao marcar, sugere dimensões a partir da proporção × qualidade (`suggestedImageDims`, ex.: 16:9 em 512 → 512×288; 9:16 em 512 → 288×512; 4:3 em 640 → 640×480; tudo múltiplo de 8 via `even8`), exibe inputs de Largura/Altura (64–2048, passo 8, normalização no blur) e presets (512×512, 512×768, 768×512, 768×768, 1024×1024, 1280×720); proporção e qualidade ficam desabilitadas (`pointer-events-none opacity-50`) enquanto personalizado. `GenerateWizard` envia `width`/`height` em `planParams` e no `handleSubmit`, sincroniza os valores ajustados pelo plano de volta ao rascunho e `GenerateSummary` mostra “W×H px” no lugar de proporção/qualidade.
- **Testes:** `tests/unit/imageDimensions.test.ts` (resolveSize com/sem custom; imagem 768×512 exatos sem aviso; 770×515 → 768×512 com aviso; 10/9999 → 64/2048; só largura → fallback 768×432 com aviso; não numérico → fallback; vídeo ignora com aviso) e `FRONT/src/utils/imageDims.test.ts` (sugestões por proporção/qualidade; `even8` arredonda e limita). Validado real: geração `majicmix-realistic-v7` com `width: 512, height: 768` (apesar de `aspectRatio: 16:9`) saiu em PNG **512×768** (44 s, 8 passos, 16 bits, `mock=false`, DirectML RX 580).

**`mock` (padrão para testes/demonstração — tudo marcado “Simulado”):**
- Imagem: SVG com selo “IMAGEM SIMULADA” (embute a referência no i2i); Vídeo: MP4 via ffmpeg com selo “VÍDEO SIMULADO” (sem ffmpeg → `FFMPEG_UNAVAILABLE`); Áudio: WAV PCM mono 22 kHz com bipes de “fala” (duração proporcional ao texto; sem ffmpeg), `meta.mock=true`.
- Progresso em ticks (`MOCK_STEP_MS`), `estimated=true`, nunca 100% antes de gravar.
- Projeto (Fase 2): roteiro determinístico, keyframe SVG, movimento/redesenho/QA/pós, compose `ffmpeg -f concat` → `final.mp4`.

**Status:** `GET /engine/status` devolve `engine` (modo/ok/nota), `runtime` (python, script, audioScript, libsDir, device, timeoutSec, modelsDir, installedModels, vramBudgetGb, vramTargetPercent, contextTokens, contextDir, forceTier, poolEnabled, idleUnloadSec, loadedModels, memoryNote), `hub` (baseUrl, mirror, total/installed, nota), `catalog`, `ffmpeg`, `llm`, `qa`, `vlm` (`{ model, script, maxFrames }`), `stt` (`{ model, script }`), `upscaler` (`{ realesrgan: { available, exe, modelsDir, model, reason }, fallback }`), `storage`, `queue`, `limits` (`uploadMaxImageMb`, `uploadMaxVideoMb`, `queueMaxActivePerUser`).

### 9.4 LLM (`providers/llm`)

```ts
interface LlmProvider {
  readonly name: 'mock' | 'openai_compat'
  generateStoryboard(input: StoryboardInput, ctx): Promise<StoryboardSceneDraft[]>
}
```

- `mock`: divide `targetDurationSec` em `sceneCount` cenas (ou 1 cena a cada ~8 s), gera títulos, ações, prompts e textos a partir do briefing; seed determinística via hash do briefing (mesmo briefing → mesmo roteiro em mock).
- `openai_compat`: `POST {LLM_BASE_URL}/chat/completions` com `response_format: json_object` (ou instrução de JSON estrito), prompt de sistema definindo o schema de saída, timeout configurável (`LLM_TIMEOUT_MS`), 1 tentativa de reparo de JSON. Funciona com LM Studio (`http://127.0.0.1:1234/v1`), llama.cpp (`http://127.0.0.1:8080/v1`), Ollama (`http://127.0.0.1:11434/v1`).
- Saída validada com Zod; se inválida → `LLM_INVALID_OUTPUT`.

### 9.5 QA (`providers/qa`)

- `mock`: checklist objetivo (assets presentes, duração, proporção, coerência de campos, `onScreenText` definido), score derivado; `passed` se `score >= minScore`.
- `llm` (Fase 3): VLM via endpoint OpenAI-compatível com imagem (frame extraído por ffmpeg) comparando com o checklist aprovado; retorna `checks[]` com `ok`, `evidence`, `score`.

### 9.6 Storage (`providers/storage`)

- Diretório: `STORAGE_DIR` (default `storage/`), com:
  - `assets/<userId>/projects/<projectId>/<assetId>.<ext>` — assets de projeto;
  - `assets/<userId>/uploads/<assetId>.<ext>` — referências enviadas pelo usuário;
  - `assets/<userId>/takes/<generationId>/<assetId>.<ext>` — saídas do Gerador Guiado;
  - `tmp/<jobId>/` (pasta de trabalho do job — saída do runtime, `runtime-job.json`, lista de concat — apagada ao fim do job).
- Escrita atômica (arquivo temporário + rename); nunca aceitar caminho vindo do cliente; extensão derivada do mime/engine; nome sempre UUID.
- Servido em `GET /files/...` na v1 **com checagem de sessão/ownership** (rota autenticada que resolve o asset e faz stream do arquivo); na Fase 3+, URLs assinadas de curta duração (token + TTL) para `<img>/<video>` não precisarem de header. Nunca expor listagem de diretório.
- Uploads: multipart limitado ao maior dos limites (`max(UPLOAD_MAX_IMAGE_MB=10, UPLOAD_MAX_VIDEO_MB=120)`), MIME real conferido por assinatura mágica (imagem PNG/JPEG/WEBP/GIF; vídeo MP4/MOV/WEBM/MKV/AVI; áudio WAV/MP3/OGG/FLAC), limite por tipo validado no `AssetService`, nome gerado por UUID.
- Limpeza: job periódico remove `tmp/` com mais de 24 h; assets órfãos (sem referência em projeto/cena/take) com mais de 7 dias; takes excluídos têm arquivo removido na hora ou em até 7 dias.

### 9.7 FFmpeg (`helpers/ffmpeg.ts`)

- `spawn` sem shell (evita injeção), caminho via `FFMPEG_PATH` (default `ffmpeg`).
- Funções: `probe()` (versão), `makeColorClip()`, `reencode()`, `concatClips()`, `extractFrame()`, `burnText()` (via drawtext/filtro ou overlay).
- Sempre `-nostdin -y -hide_banner -loglevel error`; timeout por comando; stderr resumido em log.

---

## 10. API HTTP (`/api/v1`)

### 10.1 Convenções

- **Sem autenticação:** todas as rotas são locais e usam `userId = LOCAL_USER_ID ('local')`. Não há header `Authorization`.
- Erro: `{ success: false, code, message, errors? }` com status adequado (400/404/409/413/429/500/503).
- **Escopo:** todo repository recebe `userId` e filtra por ele (defesa para o futuro multiusuário); na prática só existe o usuário local. Mídia referenciada precisa existir no storage.
- Rate limits: global generoso (6000 req/15 min) — o FRONT faz polling de 1 s em takes ativos; `GET /files/*` fica fora do limiter.
- **Arquivos:** `GET /files/assets/local/{uploads|takes/…}/<arquivo>` (fora de `/api/v1`) serve os assets do storage com `Range` (seek de vídeo) e bloqueio de path traversal. Como não há login, o isolamento é o próprio app local de usuário único.

### 10.2 Rotas

| Método | Rota | Descrição |
|---|---|---|
| GET | `/health` | `{ success:true, data:{ status:'ok', version }, systemStatus:'ok' }` |
| GET | `/catalog/models` | lista modelos do catálogo (`?kind=video\|image`), com `available`, `unavailableReason`, `unavailableMessage`, `isMock`, `recommended`, `etaHint`, `modes`, `params` (schema do formulário), `minVramGb`, `licenseTier` |
| GET | `/catalog/models/:modelId` | detalhe do modelo (descrição, limites, modos, params) |
| POST | `/catalog/plan` | `{ kind, modelId, mode?, params, media: Array<{ role: string }>, prompt? }` → `{ mode, params normalizados, warnings, etaSec, missingMedia, ready }` (`kind`: `video\|image\|audio`) |
| GET | `/assets` | biblioteca do usuário (`?kind=&type=image\|video\|audio&cursor=&limit=`) |
| GET | `/assets/:assetId` | detalhe de um asset |
| POST | `/assets` | upload multipart (`file`) → asset `upload` (imagem PNG/JPG/WEBP/GIF ≤ `UPLOAD_MAX_IMAGE_MB`; vídeo MP4/MOV/WEBM/MKV/AVI e áudio WAV/MP3/OGG/FLAC ≤ `UPLOAD_MAX_VIDEO_MB`; validado por assinatura mágica) |
| POST | `/assets/:assetId/upscale` | `{ factor: 2 \| 4, engine?: auto\|lanczos\|realesrgan }` → enfileira job `asset_upscale` (imagem: Real-ESRGAN se configurado em auto, senão ffmpeg/lanczos; vídeo: ffmpeg/lanczos) → `202 { job, asset }`; imagem → PNG, vídeo → MP4 H.264; `409 CONFLICT` se já houver ampliação ativa; áudio/SVG → `400 UNSUPPORTED_MEDIA`; `realesrgan` sem exe/modelo ou em vídeo → `400 VALIDATION_ERROR` |
| DELETE | `/assets/:assetId` | soft delete; remove arquivo se não referenciado por outro asset/projeto |
| POST | `/generations` | cria take (`kind: video\|image\|audio`, `modelId`, `mode?`, `prompt`, `negativePrompt?`, `params` — em imagem aceita `width`/`height` personalizados 64–2048 múltiplos de 8 com precedência sobre `aspectRatio`/`resolution` —, `media[]`, `references?: [{ assetId?, url?, title?, description }]` até 8 — descrições entram no prompt como “Reference details” respeitando o limite); `Idempotency-Key` opcional; retorna `201` |
| GET | `/generations` | lista takes do usuário (`?status=&kind=&limit=&cursor=`) |
| GET | `/generations/:generationId` | take com `progress`, `progressEstimated`, `stage`, `message`, `etaSec`, `previewUrl`, `outputAssets`, `error` |
| POST | `/generations/:generationId/cancel` | cancela se `queued`; senão marca `cancelRequested` |
| POST | `/generations/:generationId/save-to-project` | `{ projectId, sceneId? , target: 'keyframe' \| 'clip' \| 'reference', role?, replace?: boolean }` → vincula o asset do take ao projeto criando um asset de projeto (`keyframe`/`clip`/`reference`) que aponta para o mesmo arquivo, preenche `scene.keyframeAssetId`/`clipAssetId` ou a lista de referências e marca `generation.projectId`; exige take `done`, projeto/cena do usuário e `replace` quando o destino já tem asset; erros `NOT_FOUND`, `VALIDATION_ERROR`, `CONFLICT` (destino ocupado sem `replace`); invalida gates a jusante por hash |
| DELETE | `/generations/:generationId` | soft delete do take + soft delete dos assets de saída (bloqueado se ativo; `409 CONFLICT`) |
| GET | `/jobs` | fila do usuário (`?projectId=&generationId=&type=&status=&limit=&cursor=`) |
| GET | `/jobs/:jobId` | detalhe do job + logs + result + error |
| POST | `/jobs/:jobId/cancel` | cancela job `queued`; em `running` marca `cancelRequested`; job de take delega ao cancelamento do take |
| GET | `/engine/status` | engine (modo/ok/nota), `runtime` (python, script, audioScript, libsDir, device, timeoutSec, modelsDir, installedModels, vramBudgetGb, contextTokens, contextDir, forceTier, poolEnabled, idleUnloadSec, loadedModels, memoryNote), `hub` (baseUrl, mirror, total/installed), catálogo (total/disponíveis + `issues`), ffmpeg, llm, qa, storage, fila, limites |
| GET | `/hub/models` | modelos instaláveis do catálogo com `installed`, `missingFiles`, `sizeBytes`, `repo`, `localPath`, `activeJob`, `lastJob` + explorador (`kind`, `recommended`, `specialties`, `recommendation`, `speed`, `modes`, `pipeline`, `pipelineSupported`, `loaded`) |
| GET | `/hub/models/:modelId` | estado de instalação de um modelo |
| POST | `/hub/models/:modelId/install` | enfileira job `model_install` (download direto do repositório público); `409 CONFLICT` se já instalado ou com download ativo |
| DELETE | `/hub/models/:modelId` | remove a pasta de pesos do modelo (`freedBytes`); `409` se houver download ativo |
| GET | `/runtime/models` | modelos carregados na memória (`LoadedModelView[]`) + configuração do pool (VRAM/contexto/ociosidade/pipelines suportados) |
| POST | `/runtime/models/:modelId/load` | carrega/reaproveita modelo de imagem com `{ quantization: auto\|16\|8\|4\|2\|1, contextTokens: 256..32768 }`; erros `409 RUNTIME_MEMORY_FULL` / `VRAM_INSUFFICIENT` / `MODEL_UNAVAILABLE` / `PIPELINE_UNSUPPORTED` / `PROVIDER_MISMATCH` |
| POST | `/runtime/models/:modelId/unload` | ejeta um modelo carregado (`{ modelId, unloaded }`) |
| POST | `/runtime/models/unload-all` | ejeta todos os modelos carregados (`{ unloaded }`) |
| GET | `/engine/default-workflow` | grafo padrão + parâmetros default (usado pelo modo avançado/pipeline) |
| GET | `/projects` | lista projetos do usuário (`?status=`) |
| POST | `/projects` | cria projeto (name, description, format, context parcial) |
| GET | `/projects/:projectId` | projeto completo + hashes atuais dos gates |
| PATCH | `/projects/:projectId` | atualiza nome/descrição/contexto/formato; recalcula gates |
| DELETE | `/projects/:projectId` | soft delete |
| PUT | `/projects/:projectId/workflow` | salva grafo (Zod valida tipos, ids, gates, sem ciclos, 1 input, 1 output) |
| POST | `/projects/:projectId/workflow/reset` | volta ao grafo padrão |
| POST | `/projects/:projectId/scenes` | adiciona cena manual (campos do Cofre) |
| PATCH | `/projects/:projectId/scenes/:sceneId` | edita cena; invalida saídas a jusante conforme mudança |
| DELETE | `/projects/:projectId/scenes/:sceneId` | remove cena (reordena) |
| PUT | `/projects/:projectId/scenes/reorder` | `{ sceneIds: string[] }` |
| POST | `/projects/:projectId/scenes/:sceneId/rerun` | `{ stage: 'keyframe' \| 'render' }` → job `scene` |
| POST | `/projects/:projectId/gates/:gate/approve` | `gate ∈ {storyboard,keyframes,final}`; valida pré-condições; grava hash |
| POST | `/projects/:projectId/gates/:gate/reject` | `{ note }` → gate `rejected` |
| POST | `/projects/:projectId/run` | `{ force?: boolean, fromNodeId?: string, autoApprove?: boolean }` → cria job `workflow`; `autoApprove: true` = Modo Diretor (aprova gates sozinho quando prontos) |
| GET | `/settings/api-keys` | provedores de chave de API com `configured`/`masked`/`updatedAt` (nunca a chave) + `note` |
| PUT | `/settings/api-keys/:providerId` | `{ apiKey }` (8–500 chars sem espaços) → salva no cofre local (`storage/secrets.json`) e devolve a visão mascarada |
| DELETE | `/settings/api-keys/:providerId` | remove a chave (`{ provider, removed }`) |
| POST | `/llm/enhance` | Melhorar prompt: `{ kind: image\|video\|audio, prompt, modelId? }` → `{ enhanced, mode: local\|cloud\|template, model, note }` |
| GET | `/presets` | lista Receitas do usuário (mais recentes primeiro) |
| POST | `/presets` | cria Receita (`name`, `kind`, `modelId`, `prompt?`, `negativePrompt?`, `advanced?`, `audioParams?`, `format?`) → `201` |
| DELETE | `/presets/:presetId` | exclui Receita (`{ presetId, deleted: true }`) |
| GET | `/engine/autotune` | sugestões por hardware (`hardware`, `suggestions`, `note`) |
| GET | `/references` | referências do usuário: uploads (`upload`/`reference`) + links, com análise e `analyzed` |
| POST | `/references/analyze` | `{ assetId? \| url?, force? }` → analisa imagem/vídeo/link com o VLM local (processo único, descarregado ao final); cache em `asset.meta.analysis`/`link_references`; `409 VLM_UNAVAILABLE` se o modelo não está instalado; `400 LINK_BLOCKED`/`LINK_INVALID` para links inválidos/privados |
| DELETE | `/references/:referenceId` | remove um link de referência (uploads usam `DELETE /assets/:assetId`) |
| GET | `/editor` | lista projetos do Editor (`{ items }`) |
| POST | `/editor` | cria projeto do Editor (`{ name, aspectRatio?, resolution?: 480p\|720p, fps?: 24\|30 }`) → `201` |
| GET | `/editor/:editorProjectId` | projeto do Editor com `clips`, `assets`, `durationSec`, `activeJob` |
| PATCH | `/editor/:editorProjectId` | atualiza nome/formato e/ou `clips[]` (valida trilha/tipo/assets; até 40 clipes) |
| DELETE | `/editor/:editorProjectId` | soft delete (bloqueado com exportação ativa) |
| POST | `/editor/:editorProjectId/export` | enfileira job `editor_export` → `202 { job, editorProject }` (`409 PROJECT_LOCKED` se já houver exportação; `400 NO_SCENES` se timeline vazia) |
| POST | `/editor/:editorProjectId/frame` | `{ clipId, timeSec? }` → extrai um frame PNG de um clipe de vídeo (ou devolve o asset, se imagem) como asset `reference` na biblioteca → `201 AssetView` |
| POST | `/editor/:editorProjectId/subtitles/transcribe` | `{ clipId?, language?, save? }` → transcreve um clipe de áudio da timeline com o Whisper local e devolve `{ srt, text, cues, language, model, elapsedSec, saved, clipId }` (salva em `subtitles` por padrão); `409 STT_UNAVAILABLE` sem modelo; `422 STT_INVALID_OUTPUT` sem fala |
| GET | `/characters` | biblioteca global de personagens (`{ items }`) |
| POST | `/characters` | cria personagem (`{ name, description?, refAssetIds?[] }`) → `201` |
| PATCH | `/characters/:characterId` | atualiza personagem |
| DELETE | `/characters/:characterId` | soft delete de personagem |
| GET | `/license` | status da licença offline (`unlicensed\|active\|trial\|expired\|invalid`), titular/plano/validade/dias, impressão digital da máquina, `enforcement`, `message` |
| POST | `/license/activate` | `{ key: "EL1.…" }` → valida assinatura Ed25519/formato/máquina/expiração e salva em `storage/license.json`; inválida → `400 LICENSE_INVALID` (`errors.reason`) |
| DELETE | `/license` | remove a licença ativada (`unlicensed`) |
| GET | `/jobs` | fila do usuário (`?projectId=&generationId=&type=&status=&limit=`) — tipos: `workflow`, `scene`, `generation`, `model_install`, `editor_export`, `asset_upscale` |
| GET | `/jobs/:jobId` | detalhe + logs + result |
| POST | `/jobs/:jobId/cancel` | marca `cancelRequested` (ou cancela se `queued`) |

### 10.3 Códigos de erro de negócio

`VALIDATION_ERROR`, `AUTHENTICATION_REQUIRED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `RATE_LIMITED`, `PROJECT_LOCKED` (já existe job ativo para o projeto/editor), `QUEUE_LIMIT_REACHED` (usuário com 10 jobs ativos), `MODEL_NOT_FOUND`, `MODALITY_NOT_SUPPORTED` (modelo não faz o tipo/modo pedido), `MODEL_UNAVAILABLE` (motivo em `errors.reason`: `VRAM_INSUFFICIENT`, `MISSING_WEIGHTS`, `PROVIDER_MISMATCH`, `DISABLED`), `MEDIA_REQUIRED`, `UNSUPPORTED_MEDIA`, `FILE_TOO_LARGE`, `UPLOAD_INVALID`, `HUB_UNREACHABLE` (transitório), `MODEL_DOWNLOAD_FAILED`, `MODEL_FILE_HASH_MISMATCH`, `VRAM_INSUFFICIENT`, `GATE_NOT_READY` (aprovar sem pré-condição), `GATE_INVALIDATED` (hash divergente), `SCENE_NOT_FOUND`, `WORKFLOW_INVALID`, `WORKFLOW_CYCLE`, `NO_SCENES`, `LLM_INVALID_OUTPUT`, `LLM_UNAVAILABLE`, `VLM_UNAVAILABLE`, `VLM_INVALID_OUTPUT`, `STT_UNAVAILABLE`, `STT_INVALID_OUTPUT`, `LICENSE_INVALID`, `LINK_INVALID`, `LINK_BLOCKED`, `ENGINE_UNAVAILABLE`, `FFMPEG_UNAVAILABLE`, `PROVIDER_UNAVAILABLE` (transitório), `PROVIDER_TIMEOUT` (transitório), `WORKER_LOST` (transitório), `JOB_NOT_CANCELLABLE`, `LICENSE_INVALID` (Fase 4), `PAYMENT_REQUIRED` (Fase 4).

### 10.4 Pré-condições de aprovação

| Gate | Só pode aprovar se |
|---|---|
| `storyboard` | projeto tem ≥ 1 cena; todas as cenas têm `title`, `action`, `durationSec` entre 1 e 30; soma das durações > 0 e ≤ 180 s |
| `keyframes` | gate `storyboard` válido; todas as cenas têm `keyframeAssetId` |
| `final` | `keyframes` válido; todas as cenas têm `clipAssetId`; `finalAssetId` existe; QA sem cenas `qa_failed` pendentes |

Rejeitar: grava `rejected` + `note`; o cliente edita o que quiser e aprova de novo (ou rejeita e volta a `in_progress`).

---

## 11. Worker da fila

### 11.1 Ciclo

```
a cada WORKER_POLL_MS (default 400 ms no .env de dev; 300 ms em testes):
  1. se jobsRunning >= MAX_CONCURRENT_JOBS: aguarda
  2. job = JobRepository.claimNext(workerId)   // síncrono no processo:
       //  - ignora jobs cujo lockKey já está em running
       //  - escolhe o queued mais antigo (FIFO por queuedAt/createdAt)
       //  - seta status:'running', attempts+1, startedAt, heartbeatAt, workerId, version+1
       //  - persiste no db.json (escrita atômica)
  3. if (!job) continue
  4. despacha por job.type:
       generation → GenerationRunner.run(job)   (take: template do catálogo)
       workflow|scene → EngineService.run(job)  (projeto: grafo de nós)
     ambos recebem callbacks de progresso/log
  5. finaliza: status done|failed|cancelled, finishedAt, lockKey:null, heartbeatAt:null
```

### 11.2 Heartbeat e recuperação

- Enquanto executa, o worker atualiza `heartbeatAt` a cada 15 s.
- No boot (e a cada 60 s), jobs `running` com `heartbeatAt` mais velho que 2 min são considerados órfãos:
  - `attempts < maxAttempts` → voltam para `queued` (lockKey mantido);
  - senão → `failed` com `WORKER_LOST`, `lockKey=null`.
- Jobs `queued` com `cancelRequested=true` são marcados `cancelled` no claim.

### 11.3 Cancelamento

- `POST /jobs/:jobId/cancel`: se `queued`, marca `cancelled` e libera `lockKey`; se `running`, seta `cancelRequested=true` (worker checa entre cenas, etapas e antes de chamar providers). Em take no runtime local, o processo Python filho é morto; em install de modelo, o `.part` fica para retomar; take/job terminam `cancelled`.
- `POST /generations/:generationId/cancel` delega para o cancelamento do job vinculado (`generationId`), mantendo take e job em sincronia.

### 11.4 Ordem e justiça

- FIFO por `queuedAt` (um único worker → sem starvation). `MAX_CONCURRENT_JOBS=1` por padrão por causa da VRAM; pode ir a 2 em GPUs grandes (24 GB+) com modelos leves.
- Jobs `generation`, `scene` e `workflow` competem na mesma fila FIFO. O lock por projeto impede que rodem juntos para o mesmo projeto; o lock `generation:<id>` impede enfileirar o mesmo take duas vezes. Cota: no máximo 10 jobs ativos (`queued`+`running`) por usuário (`429 QUEUE_LIMIT_REACHED`).

### 11.5 Timeouts

- `RUNTIME_TIMEOUT_MS` (default 30 min por take no runtime local), `MODEL_HUB_CONNECT_TIMEOUT_MS` (20 s) / `MODEL_HUB_IDLE_TIMEOUT_MS` (60 s por conexão de download), `FFMPEG_TIMEOUT_MS` (30 min por comando). Estouro do runtime → `PROVIDER_TIMEOUT` (transitório, elegível a retry).

---

## 12. Front-end

### 12.1 Bootstrap

```
main.tsx → App.tsx
  QueryClientProvider → BrowserRouter → AppRoutes (+ <Toaster/> Sonner)
  AppRoutes: DashboardLayout (sidebar + topbar) com páginas lazy (GeneratePage eager)
```

Não há validação de sessão, tela de login nem guarda de rota: o app abre direto em `/generate`.

### 12.2 Rotas

| Rota | Página |
|---|---|
| `/` | redireciona para `/generate` |
| `/generate` | **Gerador Guiado** (tela padrão): 5 passos + Receitas + painel de takes ao vivo (referências extras com VLM, Melhorar prompt) |
| `/editor` | Editor: lista/criação de projetos de edição |
| `/editor/:editorProjectId` | Editor: timeline multi-faixa (vídeo/títulos/áudio) com blocos arrastáveis, inspetor (transição, velocidade, volume, texto, “Dividir”, “Frame → Gerador”), envio de trilha/música/SFX, card “Legendas (SRT)” (colar/enviar `.srt` ou “Gerar do áudio (Whisper)”), exportação e preview |
| `/settings` | Configurações: licença offline (status, impressão digital, ativar/remover) + cofre de chaves de API opcionais (mascaradas) |
| `/library` | Biblioteca (takes + referências + exportações do Editor + upscales), filtros, baixar, usar como referência, ampliar 2×/4×, excluir |
| `/dashboard` | Visão geral (atalhos “Novo vídeo/Imagem”, métricas, últimos takes, motor) |
| `/projects` | Placeholder da Fase 2 (Cofre, Cenas, Aprovações, Jobs) |
| `/jobs` | Fila global de jobs (filtros, progresso, logs, cancelar) |
| `/engine` | Motor, catálogo, FFmpeg, storage, fila e checklist |
| `*` | NotFound |

### 12.3 Stores e services

- `generationDraftStore` (Zustand + persist, chave `estudio-generate-draft`, versão 4): `kind`, `formatByKind` (`aspectRatio`, `resolution`, `durationSec`), `modelIdByKind`, `prompt`, `negativePrompt`, `advanced { seed, steps, quantization }`, `audioParams`, `media` (role → `assetId`; nunca blobs) e `references: DraftReference[]` (id, source asset|link, kind, title, url, thumbnailUrl, description, include, analyzed, warning). **Não há `authenticationStore`** — sem login.
- Serviços adicionais: `referenceApi` (`analyze/list/removeLink`), `editorApi` (`list/create/get/update/remove/exportVideo`), `settingsApi` (`listKeys/saveKey/removeKey`), `llmApi` (`enhance`), `presetApi` (`list/create/remove`), `characterApi` (`list/create/update/remove`); `apiClient` expõe `putData` e `patchData` além de `getData/postData/deleteData`. Páginas/components novos: `ReferenceBag`, `RecipeBar`, `PromptStep` com “Melhorar prompt”, `SettingsPage`, `AutotuneCard`, `ModelHub` (filtro Visão), `EditorPage`, `EditorWorkspacePage`, `ContextVaultTab` (importar/salvar personagens), `ProjectWorkspacePage` (botão Modo Diretor).
- `apiClient.ts`: base `VITE_API_URL || '/api/v1'`; sem Bearer/refresh; `getData/postData/deleteData` devolvem `response.data.data`; `toApiError` normaliza `{ message, status, code, errors }` e traduz falha de rede (“Não foi possível falar com a API local. Verifique se a API está rodando (porta 3333).”).
- `catalogApi`, `generationApi`, `assetApi`, `jobApi`, `engineApi`: funções tipadas (`listModels`, `plan`, `create/list/get/cancel/remove`, `upload/list/get/remove`, `list/cancel`, `status`).
- Hooks/queries: `useEngineStatus` (10 s), catálogo por tipo (`['catalog','models',kind]`), plano (`['catalog','plan',kind,modelId,params,roles]`), takes (`['generations','recent',filter,limit]`), biblioteca (`useInfiniteQuery ['library','assets',filter]`), jobs (`['jobs','list']`), assets (`['asset',assetId]`, `['assets','picker']`).
- Polling: takes ativos (1 s) e jobs ativos (2 s); sem nada ativo, para; engine a cada 10 s; ao terminar o último take ativo, invalida `assets`, `jobs` e `engine/status`.

### 12.4 Gerador Guiado (tela padrão `/generate`)

- Layout em duas colunas: `GenerateWizard` (5 passos: Tipo → Formato → Modelo → Referências → Prompt + resumo sticky) e `TakesPanel` (take recém-criado + últimas gerações).
- Todos os campos/opções vêm de `GET /catalog/models`; a cada mudança de tipo/modelo/parâmetro/mídia o wizard chama `POST /catalog/plan` para normalizar e estimar; se o plano ajustar um campo básico (ex.: duração máxima do modelo), o wizard aplica o valor e mostra um aviso inline âmbar. O botão “Gerar” fica desabilitado com motivo visível quando falta mídia obrigatória/prompt/modelo disponível.
- O modo é derivado localmente com `pickMode(model, roles)` (espelha `catalog/plan.ts`); o slot “opcional” (imagem inicial) aparece quando o modo texto puro não tem slots e o modelo aceita mídia em outro modo.
- `MediaSlot` aceita arrastar-soltar, clique e Ctrl+V; envia para `POST /assets` (barra de progresso) e mostra miniatura; o rascunho guarda só `assetId` e o asset é buscado em `GET /assets/:id`; “Usar como referência” num take grava `media.start_image` e o wizard passa a derivar i2v/i2i.
- `TakeCard` mostra `status`, barra `progress` (+ rótulo “estimativa” quando `progressEstimated`), `stage`/`message`, ETA, tempo decorrido, prévia quando houver, player/imagem, seed copiável e ações (Baixar, Repetir — mesma seed, Variar seed, Usar como referência quando há saída de imagem, Excluir, Cancelar). “Salvar no projeto…” entra na Fase 2 (F2-09).
- Recarregar a página mantém o estado (tudo vem do servidor); rascunho do formulário sobrevive em `localStorage`.
- Selo “Simulado” sempre visível quando `isMock` (lista, card e player).

### 12.5 Canvas de fluxo — modo avançado opcional (Fase 4)

- Fora do caminho padrão: nenhuma rota/aba é exibida sem `VITE_ADVANCED_WORKFLOW=true`; o chunk de `@xyflow/react` é carregado por `lazy()` só ao abrir a aba “Fluxo”.
- Quando habilitado: `ReactFlowProvider`, `Background` (dots), `Controls`, `MiniMap`; nós `StageNode`; arrastar/conectar com validação no cliente (sem self-loop, sem duplicata, sem ciclo); `NodeInspector` edita `label`, `gate` e `params`; “Salvar fluxo” (`PUT /projects/:id/workflow`) e “Restaurar padrão” (`POST .../workflow/reset`); a API revalida e devolve `WORKFLOW_INVALID`/`WORKFLOW_CYCLE`.
- A execução do projeto independe do canvas: o grafo padrão é criado junto com o projeto e pode ser alterado pela API mesmo sem a UI.

### 12.6 Segurança no front

- App local sem login: não há tokens nem segredos no FRONT; nenhuma chave de provider vai para o bundle.
- Nunca renderizar HTML vindo de provider sem sanitização (textos de cena são React text; SVG mock é gerado pelo nosso servidor com texto escapado).
- Dados do rascunho ficam em `localStorage` apenas do formulário (prompt, formato, ids de mídia) — nada de blobs.

---

## 13. Configuração de ambiente (`API/.env`)

Todos validados com Zod em `API/src/config/env.ts` (defaults seguros; `.env.example` é a referência). **Não há `JWT_KEY` nem `MONGO_*`.**

```ini
# Servidor
PORT=3333
ENVIRONMENT=development
FRONTEND_URL=http://localhost:5173
CORS_ORIGINS=http://localhost:5173

# Persistência local (JSON) + storage
DATA_FILE=storage/db.json        # ":memory:" só em testes
STORAGE_DIR=storage

# Catálogo de modelos (dados) + pesos baixados pelo Hub
CATALOG_DIR=catalog              # catalog/models/*.yaml
MODELS_DIR=models                # models/<modelId>/... (gitignored)

# Hub de modelos — único acesso à internet, só ao instalar
MODEL_HUB_BASE_URL=https://huggingface.co
MODEL_HUB_MIRROR_URL=
MODEL_HUB_CONNECT_TIMEOUT_MS=20000
MODEL_HUB_IDLE_TIMEOUT_MS=60000

# Motor próprio: mock (simulado) | local (runtime Python filho, sem ComfyUI)
ENGINE_MODE=mock                 # nesta máquina de dev: local
RUNTIME_PYTHON=python            # nesta máquina: D:/Krita_AI_Server/python/python.exe (torch 2.4.1 + torch-directml 0.2.5 + onnxruntime 1.23.2)
RUNTIME_SCRIPT=runtime/estudio_runtime.py
RUNTIME_AUDIO_SCRIPT=runtime/estudio_audio.py   # narração TTS (Piper/Kokoro ONNX em CPU)
RUNTIME_LLM_SCRIPT=runtime/estudio_llm.py       # LLM local (roteiro/QA — transformers em CPU)
RUNTIME_VLM_SCRIPT=runtime/estudio_vlm.py       # visão local (referências: imagem/vídeo/link — 1 processo por análise)
RUNTIME_VLM_TIMEOUT_MS=180000
VLM_MODEL=smolvlm-256m-instruct                 # modelo de visão do catálogo (instale pelo Explorador)
REFERENCE_MAX_FRAMES=3                          # quadros extraídos de vídeo de referência (1–8)
RUNTIME_STT_SCRIPT=runtime/estudio_stt.py       # fala→texto (Whisper em CPU — legendas SRT no Editor; 1 processo por transcrição)
RUNTIME_STT_TIMEOUT_MS=600000
STT_MODEL=whisper-base                          # modelo de transcrição do catálogo (instale pelo Explorador)
RUNTIME_LLM_TIMEOUT_MS=300000
RUNTIME_LIBS_DIR=runtime/pylibs  # diffusers 0.31.0 + transformers 4.46.3 + piper-tts 1.9.3 (setup_runtime.ps1; gitignored)
RUNTIME_DEVICE=auto              # auto (DirectML → CPU) | dml | cpu
RUNTIME_TIMEOUT_MS=1800000
RUNTIME_GPU_VRAM_GB=8            # VRAM total da GPU (0 = desconhecido)
RUNTIME_VRAM_TARGET_PERCENT=80   # alvo do plano de memória (% da VRAM; 8 GB × 80% = 6,4 GB; modelos grandes entram em 8 bits)
RUNTIME_CONTEXT_TOKENS=2048      # orçamento de contexto (tokens); conteúdo fica em storage/context/*.jsonl
RUNTIME_FORCE_TIER=              # vazio = automático; diagnóstico: gpu_full | gpu_partial | gpu_blocks | ram
RUNTIME_POOL_ENABLED=true        # modelos carregados (estilo LM Studio): mantém o pipeline na memória entre takes
RUNTIME_IDLE_UNLOAD_MS=900000    # descarrega modelo ocioso após 15 min (0 = nunca)

# Gerador Guiado / uploads / fila
MOCK_STEP_MS=250                 # atraso entre ticks de progresso no mock (600 é o default do schema)
UPLOAD_MAX_IMAGE_MB=10           # imagens de referência
UPLOAD_MAX_VIDEO_MB=120          # vídeos/áudios de referência
QUEUE_MAX_ACTIVE_PER_USER=10

# Licença offline Ed25519 (Fase 4) — pública padrão embutida se vazio; exigência informativa por padrão
LICENSE_PUBLIC_KEY=
LICENSE_ENFORCEMENT=off          # off | warn | strict (reservado)
# Produção local: a API serve FRONT/dist em http://localhost:3333 (instalador)
SERVE_FRONT=false
FRONT_DIST_DIR=../FRONT/dist

# Upscale neural opcional de imagens (Real-ESRGAN ncnn Vulkan); vazio = só ffmpeg/lanczos
REALESRGAN_EXE=                 # ex.: C:/ferramentas/realesrgan/realesrgan-ncnn-vulkan.exe
REALESRGAN_MODELS_DIR=          # padrão: <pasta do exe>/models
REALESRGAN_MODEL=realesrgan-x4plus

# FFmpeg
FFMPEG_PATH=ffmpeg
FFMPEG_TIMEOUT_MS=1800000

# Worker embutido
WORKER_ENABLED=true
WORKER_POLL_MS=300               # default do schema: 400
WORKER_HEARTBEAT_MS=15000
WORKER_ORPHAN_MS=120000
MAX_CONCURRENT_JOBS=1

# LLM / QA dos projetos (roteiro e avaliação): mock = determinístico | local = LLM local (runtime/estudio_llm.py)
LLM_MODE=mock                    # mock | local (local exige o LLM instalado no Hub)
LLM_MODEL=qwen2.5-0.5b-instruct
QA_MODE=mock                     # mock | local
```

`FRONT/.env`: `VITE_API_URL=` (vazio = proxy do Vite `/api` e `/files` → `http://localhost:3333`) e `VITE_ADVANCED_WORKFLOW=false` (modo avançado/canvas; Fase 4). Variáveis de licença (`LICENSE_REQUIRED`, `LICENSE_PUBLIC_KEY`) entram na Fase 4.

---

## 14. Segurança e privacidade

- **Sem login/senha:** não há usuários, senhas, tokens ou sessão. `LOCAL_USER_ID` é fixo; a proteção física é a conta do Windows do cliente.
- **Segredos:** nenhuma API key de terceiros no repositório; `.env` no `.gitignore`; `.env.example` sem valores reais. O `/engine/status` nunca devolve `LLM_API_KEY`.
- **Escopo por `userId`:** repositories filtram por `userId` (hoje sempre `'local'`) — formato pronto para multiusuário.
- **Rate limit:** global generoso; `/files` fora do limiter.
- **Validar tudo:** env e payloads com Zod; IDs como UUID; nunca interpolar entrada em comando de shell (`spawn` com array de args; `ffmpeg` recebe args separados).
- **SSRF / rede:** as únicas URLs externas são `MODEL_HUB_BASE_URL` e `MODEL_HUB_MIRROR_URL` (definidas só no `.env`, nunca vindas do usuário). O caminho relativo do arquivo vem do catálogo (`install.files[].path`), é codificado por segmento e o destino é confinado a `MODELS_DIR/<modelId>/` (`modelFilePath` bloqueia traversal). Nenhuma chamada de rede em geração/consulta.
- **Uploads:** limite de tamanho por tipo (`UPLOAD_MAX_IMAGE_MB` para imagens; `UPLOAD_MAX_VIDEO_MB` para vídeos/áudios), MIME permitido (imagem/vídeo/áudio) conferido por assinatura mágica do arquivo (não só pelo header), nome gerado por UUID, diretório fora da raiz pública. Links de referência passam por validação anti-SSRF (protocolo http/https, sem credenciais, bloqueio de localhost/IPs privados e DNS para faixas privadas) e têm limite de download (HTML ~2,5 MB; imagem de capa 12 MB, só imagem com assinatura válida); o token do Hugging Face (cofre local) só é enviado a `*.huggingface.co` nos downloads do Hub; segredos ficam em `storage/secrets.json` (0o600) e nunca são devolvidos pela API. `GET /files/*` só aceita caminhos `assets/local/...` com segmentos `[a-zA-Z0-9._-]` e nunca sai de `STORAGE_DIR` (bloqueio de `..`/`%2F`).
- **Catálogo/templates:** `catalog/` é somente leitura para o processo; validação Zod estrita; ETA por fórmula só com whitelist de caracteres e sem palavras perigosas (`constructor`, `process`, `require`, `Function`…), executada como expressão aritmética simples.
- **Mock SVG:** texto do prompt e nomes são escapados para XML; nada de HTML cru.
- **Runtime local:** o processo Python filho recebe um JSON de job (sem segredos); `LocalProvider` valida que todo arquivo de saída está dentro de `workDir` antes de aceitar; o processo é morto no cancelamento/timeout; erros do runtime viram mensagens acionáveis (nunca vaza stack crua ao usuário).
- **Download de modelos:** nada do repositório é executado; verifica tamanho e `sha256` (quando declarados); grava em `.part` e só renomeia após validar; `DELETE /hub/models/:id` só apaga `MODELS_DIR/<id>` (id validado).
- **Privacidade:** nenhum envio de dados para nuvem no fluxo padrão. O único acesso à internet é o download de pesos pedido pelo usuário (Hub) e, na Fase 4, a validação de licença (opt-in).
- **Logs:** nunca logar `.env` inteiro; logs de job ficam no `db.json` local e são visíveis na página Fila/Motor.

---

## 15. Testes e qualidade

**Já implementado (Fase 1 — API com `node --test` + `tsx`; FRONT com Vitest):**
- `catalog`: catálogo carrega `mock-image`/`mock-video`; `plan` aplica defaults, gera seed, calcula tamanho/frames/ETA, faz clamp com avisos, deriva modo das mídias (`t2i`, `t2v`, `i2v`, `flf2v`), erros `MODEL_NOT_FOUND`, `MODALITY_NOT_SUPPORTED`, `UNSUPPORTED_MEDIA`, `missingMedia`/`ready`.
- `jsonDb`: gravação/recarga em arquivo, update/remove, recuperação de arquivo corrompido (backup).
- `mockProvider`: SVG com “IMAGEM SIMULADA” e progresso crescente; cancelamento (`RunCancelledError`); MP4 via ffmpeg (skip se ausente no CI) com duração/resolução corretas.
- **Integração HTTP (servidor real em porta efêmera, `DATA_FILE=:memory:`, storage temporário):**
  - Gerador guiado mock: imagem `POST /generations` → `drainQueue` → `done`/`progress=100`/SVG servido em `/files`; idempotência; paginação por cursor; take i2v com upload PNG + MP4 servido com `Range` (206); cancelar em `queued` e em `running` → `cancelled` sem asset; excluir bloqueado enquanto ativo e soft delete depois; validações (`MEDIA_REQUIRED`, `VALIDATION_ERROR`, `MODEL_NOT_FOUND`, `MODALITY_NOT_SUPPORTED`, `UNSUPPORTED_MEDIA`, `NOT_FOUND`).
  - Uploads: PNG válido, MIME forjado (`UPLOAD_INVALID`), sem arquivo, listagem por tipo, exclusão remove arquivo; cota → `429 QUEUE_LIMIT_REACHED`; `/engine/status`; `/jobs` + cancelamento sincronizado com o take; 404 JSON e bloqueio de path traversal em `/files`.
- FRONT: `format` (tempo/ETA/bytes/relativo), `pickMode`/`allowedRoles` e `utils/project` (gates efetivos/bloqueios/stepper).
- **Fase 2 (implementada):** unitários de hash/gates (`projectHash.test.ts`), validação de workflow (ciclo, múltiplas entradas, gate sem chave), mock de projeto (roteiro determinístico, SVG de keyframe com escape XML, QA) e integração `projects.test.ts` cobrindo CRUD/escopo por `userId`, cenas/reorder/exclusão, invalidação por hash, workflow salvar/restaurar, lock 409 + cancelamento na fila, gate pendente/rejeição, fluxo completo até `completed` (idempotente, edição parcial, rerun keyframe/render) e salvar take no projeto (keyframe/clipe/referência, `CONFLICT` sem `replace`, tipo inválido, vínculo no take, exclusão bloqueada com job ativo).

- **Fase 3A (implementada):** `hubRuntime.test.ts` — Hub com servidor HTTP local fake (lista, instalação real com progresso, arquivos e conteúdo no destino, `CONFLICT` duplicado/instalado, `MODEL_FILE_HASH_MISMATCH`, `MODEL_NOT_FOUND`, remoção com `freedBytes`, `MISSING_WEIGHTS`/`PROVIDER_MISMATCH`, fallback mock no modo local) e **LocalProvider** com processo Python filho fake (`tests/fixtures/fake_runtime.py`: sucesso com PNG e `meta.mock=false`/`provider=local`, falha do runtime, cancelamento com kill, `NOMEM` → `VRAM_INSUFFICIENT`, quantização/contexto no job) + `runtimeMemoryPlan.test.ts` (plano de memória GPU → GPU parcial → RAM, 16/8/4/2/1 bits, quantização fixa, sem memória → mensagem) + `contextStore.test.ts` (contexto JSONL de take/projeto, idempotência em retry, snapshot canônico, traversal) + `workerRecovery.test.ts` (órfãos no boot). Validado também ponta a ponta na RX 580 com DreamShaper 8 real (t2i e i2i no DirectML).
- **Fase 3C/3D (implementadas):** `runtimePool.test.ts` — runtime fake em modo `--serve` (`tests/fixtures/fake_pool_runtime.py`) cobrindo status, carregar com quantização/contexto, reaproveitar (mesmo `loadedAt`), dois modelos carregados com reserva de memória, `RUNTIME_MEMORY_FULL` quando não cabe, validação de opções, ejetar/ejetar todos, geração reutilizando o modelo carregado (`meta.reusedLoadedModel`, `modelLoadedAt`), recarga ao trocar bits, falha que mantém o modelo, cancelamento que mata o processo/descarrega; `audio.test.ts` — catálogo/plan de áudio (`t2a`, voz/emoção/prosódia, `eta` por `textChars`, prompt obrigatório), narração simulada (WAV de bipes, `take_audio`, filtro `type=audio`), narração local via `tests/fixtures/fake_audio_runtime.py` (params no meta, WAV real, erro `ENGINE_UNAVAILABLE`), modelo de áudio rejeitado no pool. FRONT: `utils/audio.test.ts` (specs de narração, defaults, conversão tipada, rótulos). Validado ponta a ponta na RX 580: DreamShaper no pool (load 8 bits, take reutilizando, unload) e Piper real (3 narrações com vozes/emoções diferentes, Hub instalando `piper-pt-br` com `dest`).

**Ainda planejado (Fase 3B):** pipeline de vídeo real no runtime (ex.: AnimateDiff/SD 1.5 de poucos passos em 8 GB), LLM/QA locais no mesmo runtime, prévias durante a geração, testes com o runtime real em CI (skip se Python/torch ausentes).

- **Critério de merge:** `npm run typecheck`, `npm run build`, `npm test` verdes em API e FRONT; `npm run catalog:lint` verde na API.

---

## 16. Fases de entrega

| Fase | Escopo | Critério de pronto |
|---|---|---|
| **0 — Fundação** | `API/` + `FRONT/`, configs, env validado (Zod), persistência JSON local, app sem login, layout, design tokens, `/health`, `/engine/status`. | API sobe sem banco instalado; FRONT abre em `/generate`; builds/typecheck/testes verdes. |
| **1 — Gerador Guiado (mock)** | Catálogo como dados (YAML + schema + loader + plan), `tb_generations`, uploads, takes, MockProvider (SVG/ffmpeg), worker `generation`, tela `/generate` (5 passos + takes ao vivo), Biblioteca. | Imagem e vídeo mock de 5 s gerados pelos 5 passos com progresso/etapa/ETA, cancelamento, repetir/variar seed, referência e Biblioteca — tudo marcado “Simulado”. |
| **2 — Cofre, projetos e fluxo mock** *(implementada em `dev`)* | CRUD de projetos, contexto, cenas, workflow padrão, aprovações por hash, EngineService (projectRunner), providers mock de projeto (roteiro determinístico, keyframes SVG, movimento/redesenho/QA/pós/montagem ffmpeg), abas Contexto/Cenas/Aprovações/Jobs + stepper, “Salvar no projeto” a partir do take; sem canvas. | Projeto mock completo até `completed` com MP4 final; todas as abas funcionais; aceite do MVP (`REGRAS_DE_NEGOCIO.md` §12). Testes: `tests/integration/projects.test.ts` + unitários `projectHash`/`projectWorkflow`/`projectMock`. |
| **3 — Motor próprio: Hub de Modelos + runtime local** *(3A implementada em `dev`)* | **3A:** Hub de downloads (repo público, `.part`+Range, tamanho/sha256, retomada, cancelamento, remoção), `installRunner`/job `model_install`, runtime Python filho (`estudio_runtime.py`) com torch/diffusers + DirectML/CPU, `LocalProvider` (protocolo JSON por linha, progresso por passo, kill no cancelamento), modelo real `dreamshaper-8` (SD 1.5 fp16) t2i/i2i, UI Motor/Hub. **3B:** pipeline de vídeo real em 8 GB, LLM/QA locais no runtime, prévias. | **3A:** DreamShaper 8 instalado pelo Hub e gerando imagens reais (t2i e i2i) na RX 580 8 GB com barra real por passo; benchmark registrado (`eta`). **3B:** clipe curto real + roteiro/QA locais. |
| **4 — Licença, instalador e canvas opcional** | Licença Ed25519 + fingerprint + tolerância offline, tela de licença, checkout Pix, instalador Windows (API + FRONT + ffmpeg + pasta de dados; sem banco para instalar), canvas `@xyflow/react` atrás de `VITE_ADVANCED_WORKFLOW` (lazy). | Ativação, expiração e bloqueio offline testados; instalador gera build em máquina limpa; flag desligada mantém canvas fora do bundle. |
| **5 — Canais, polimento e expansão** | Exportação/entrega, biblioteca de personagens/produtos com referências, templates de nicho, TTS/legendas, integração YouTube (OAuth do cliente), auto-setup de modelos, backup/restore local. | Piloto com 1 cliente real (canal) e feedback registrado. |

---

## 17. Riscos técnicos e mitigações

| Risco | Mitigação |
|---|---|
| Compatibilidade diffusers/transformers com torch 2.4 + DirectML | Stack isolada em `runtime/pylibs` (diffusers 0.31.0 + transformers 4.46.3 + huggingface_hub 0.26.2 + tokenizers 0.20.3 + accelerate 1.1.1 + safetensors 0.4.5), preparada por `scripts/setup_runtime.ps1`; remover `torch` baixado por engano no target para preservar o torch+directml do interpretador; `LocalProvider` isola o protocolo. |
| Modelo real não fechar em **8 GB (RX 580 2048SP)** | DreamShaper 8 SD 1.5 fp16 validado (512×512, 8 passos ≈ 35 s). Próximos modelos só entram com benchmark real; `minVramGb` no catálogo; OOM do runtime vira `VRAM_INSUFFICIENT`; fallback fp32/CPU. |
| Modelo indisponível confundir o usuário | `unavailableReason` + `unavailableMessage` em linguagem clara (ex.: “ainda não foi instalado — abra Motor → Hub de modelos”) + cartão desabilitado com “Abrir Motor”. |
| Download de 2 GB interrompido / lento / rate-limited | Stream em `.part` com `Range` (retomada), progresso por bytes, HEAD prévio para tamanho, timeout de conexão/idle, espelho opcional (`MODEL_HUB_MIRROR_URL`), sem depender da API de metadados do HF; retry transitório (`HUB_UNREACHABLE`). |
| Catálogo crescer sem controle | Cada modelo real exige YAML (`install` + `runtime`) + licença revisada (`licenseTier`) + benchmark; MVP real com 1 imagem + 1 vídeo. |
| Progresso parecer travado em prompts longos | Progresso real por passo emitido pelo runtime (stdout JSON), ETA sempre visível, mensagens de etapa, polling 1 s na UI. |
| VRAM insuficiente na RX 6800 16 GB | Execução em série; resoluções reduzidas no motion base; upscale depois; limites por placa em `docs/DESIGN.md`/`REGRAS`. |
| ffmpeg ausente/codec diferente | Detecta no boot e em `/engine/status`; erro acionável `FFMPEG_UNAVAILABLE`; usar `-pix_fmt yuv420p`, `-c:v libx264`. |
| Worker órfão após fechar o app | Heartbeat + recovery no boot + retry limitado. |
| Conteúdo muda depois de aprovado | Hash de snapshot em cada gate; invalidação automática; aviso na UI. |
| `db.json` corrompido ou gravação interrompida | Escrita atômica (tmp + rename) e fila de escrita serializada; no boot, arquivo inválido gera backup `.corrupt-<ts>` e inicia vazio; `flush()` no shutdown; backup/restore local na Fase 5. |
| Windows + AMD sem ROCm oficial na RX 580 | Runtime local usa **torch-directml** (DirectML no Windows) com fallback para CPU; o backend não depende de CUDA/ROCm. `runtime/estudio_runtime.py` escolhe o dispositivo (`torch_directml.device()` → CPU). |
| Licenças de modelos abertos | Checklist em `REGRAS_DE_NEGOCIO.md` §10; `licenseTier` obrigatório no YAML; revisar antes de distribuir templates. |
| Licenças de runtime/pesos (diffusers Apache-2.0, torch BSD, DreamShaper OpenRAIL-M) | Stack fixada no `setup_runtime.ps1`; `licenseTier` obrigatório no catálogo; pesos baixados pelo cliente direto do repositório de origem, nunca redistribuídos pelo instalador. Opsis/SwarmUI/InvokeAI: ideias/formatos reimplementados (atribuição quando houver código adaptado — `COMPARATIVO_OPEN_SOURCE.md` §5). |

---

## 18. Referências

**Internas:**
- `docs/PLANO_DE_IMPLEMENTACAO.md` — plano mestre, tarefas por fase e aceite do Gerador Guiado.
- `docs/COMPARATIVO_OPEN_SOURCE.md` — ComfyUI, Opsis, SwarmUI, InvokeAI, Fooocus, WanGP, Wan, LTX: o que adotamos, licenças.
- `docs/DESIGN.md` — telas, tokens e componentes.
- `docs/REGRAS_DE_NEGOCIO.md` — licenças, preços, aprovações, regras do gerador/takes, limites, LGPD e aceite.
- `../DOCUMENTACAO_VIDEOAPI.md` — estudo do concorrente (o que **não** copiar e o que reutilizar como mecânica de produto).
- `../AUTOMATIZE/API/src` e `../AUTOMATIZE/FRONT/src` — implementação de referência dos padrões citados.

**Externas:**
- **Runtime/Hub (adotado):** `https://huggingface.co/Lykon/dreamshaper-8` · `https://huggingface.co/docs/diffusers` · `https://github.com/microsoft/DirectML` (torch-directml) · `https://github.com/huggingface/diffusers`.
- ComfyUI (pesquisa — **não usado**): `https://docs.comfy.org/development/comfyui-server/comms_routes` e `https://github.com/Comfy-Org/ComfyUI`.
- Opsis (Apache-2.0, referência de formato): `https://github.com/sanchezrobertodev/opsis`.
- SwarmUI (MIT): `https://github.com/mcmonkeyprojects/SwarmUI` · InvokeAI (Apache-2.0): `https://github.com/invoke-ai/InvokeAI` · Fooocus (GPL-3.0): `https://github.com/lllyasviel/Fooocus`.
- Modelos: `https://github.com/Wan-Video/Wan2.1` · `https://github.com/Lightricks/LTX-Video`.
