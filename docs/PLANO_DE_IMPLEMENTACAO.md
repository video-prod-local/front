# Plano de Implementação — Estúdio Local

> Plano mestre para construir o produto do zero até a primeira versão vendável.
> Complementa [`ARQUITETURA.md`](./ARQUITETURA.md), [`DESIGN.md`](./DESIGN.md), [`REGRAS_DE_NEGOCIO.md`](./REGRAS_DE_NEGOCIO.md) e [`COMPARATIVO_OPEN_SOURCE.md`](./COMPARATIVO_OPEN_SOURCE.md).
>
> **Mudança de direção registrada aqui:** a interface principal **não** é um canvas de nós como o ComfyUI. O usuário passa por um **Gerador Guiado** em 5 passos (tipo → tamanho/tempo → modelo → referências → prompt) e acompanha a geração por uma barra de progresso. O grafo de nós existe só por baixo (motor) e, se um dia for exposto, será um “modo avançado” opcional e desligado por padrão.
>
> **Revisão do motor (Fase 3A):** **não usamos ComfyUI** nem nenhum serviço externo em tempo de geração. A própria API baixa os pesos de repositórios públicos gratuitos (ex.: Hugging Face) pelo **Hub de Modelos** e executa a inferência no **runtime local próprio** (`API/runtime/estudio_runtime.py` — processo Python filho com torch/diffusers + DirectML ou CPU), com controle total do nosso serviço. Onde este plano citar ComfyUI, vale esta revisão: o material de ComfyUI/Opsis no comparativo foi pesquisa de ideias, não dependência.

---

## 1. Resumo executivo

| Item | Decisão |
|---|---|
| **Produto** | Estúdio local de vídeo/imagem na GPU do cliente, com garantia de contexto por aprovação (Cofre + gates por hash) e gerador guiado simples. |
| **Experiência padrão** | `/generate`: Gerador Guiado. Sem nós, sem termos técnicos obrigatórios. Takes aparecem ao lado com progresso ao vivo. |
| **Modo projeto** | `/projects/:id`: Cofre de Contexto, Cenas, Aprovações (Roteiro → Keyframes → Corte final), Jobs. Reutiliza o mesmo mini-formulário do gerador para keyframes/cenas. |
| **Avançado (opcional)** | Canvas de fluxo (`@xyflow/react`) fora da navegação padrão; só na Fase 4, atrás de flag `VITE_ADVANCED_WORKFLOW=true`. |
| **Motor** | `ENGINE_MODE=mock` (sem GPU, tudo “Simulado”) ou `local` (**runtime próprio**: processo Python filho com torch/diffusers + DirectML/CPU). Pesos baixados pelo **Hub de Modelos** direto de repositórios públicos (Hugging Face) para `MODELS_DIR/<modelId>/`. Catálogo como dados (`catalog/models/<id>.yaml` com `install` + `runtime`). **Sem ComfyUI.** |
| **Stack** | FRONT: React 19, Vite, TS, Tailwind v4, React Router 7, TanStack Query 5, Zustand, Axios, Sonner, Lucide. API: Node 20+, Express 5, TS ESM, Zod 4, `yaml`, `multer`, persistência em **arquivo JSON local** (`storage/db.json`, escrita atômica); `ws` na Fase 3. **Sem login/JWT/bcrypt e sem MongoDB/Mongoose.** |
| **Usuário** | Uso único local (`LOCAL_USER_ID = 'local'`): sem cadastro, login, sessão ou tela de autenticação. |
| **GPU de referência** | **AMD Radeon RX 580 2048SP (8 GB)**; catálogo filtra por `minVramGb` e só habilita modelos que caibam em 8 GB. |
| **MVP** | Fases 0–2: Gerador Guiado mock + Projetos/aprovações mock ponta a ponta (MP4 final via ffmpeg). |
| **Primeira versão vendável** | Fases 0–4: motor próprio (Hub + runtime local, imagem real validada; vídeo real na 3B), licença, instalador. |
| **Esforço estimado** | Fase 0: 2–3 dias · Fase 1: 4–6 · Fase 2: 4–6 · Fase 3: 6–10 · Fase 4: 5–8 · Fase 5: 4–8 (1 dev + agente de código; ~3–6 semanas até vendável). |

---

## 2. Princípios que guiam o plano

1. **Simples por fora, poderoso por dentro.** O usuário vê 5 passos; por baixo há catálogo, validação, fila, provider e progresso.
2. **Nenhum nó na jornada padrão.** Canvas é detalhe avançado (Fase 4). O “fluxo” do projeto aparece como uma linha de etapas (Roteiro → Keyframes → Render → Montagem → Aprovação).
3. **Modelo é dado.** Um modelo novo = `catalog/models/<id>.yaml` (com `install` — arquivos do repo público — e `runtime` — pipeline do nosso runtime). Nada de `if (modelo === ...)` no código.
4. **Formulário derivado do schema.** O front renderiza os campos a partir do YAML; `advanced` fica fechado.
5. **Progresso honesto.** % real quando o nosso runtime reporta os passos; senão ETA rotulado como estimativa; mock sempre marcado “Simulado”.
6. **Take é cidadão de primeira classe.** Gerar não exige projeto. O take pode virar referência, ser repetido ou levado para um projeto.
7. **Garantia de contexto é opt-in e explícita.** Só vale dentro de projeto com gates aprovados por hash (RN-001…RN-005).
8. **Mock first.** Todo o fluxo funciona sem GPU; testes de integração rodam em mock; motor real é plugado depois sem mudar UI/API.
9. **Privacidade por padrão.** Nada sai da máquina; nenhuma conta de terceiros; nenhuma chave embutida.

---

## 3. De onde vem cada ideia (resumo do comparativo)

| Origem | Ideia adotada | Onde entra no projeto |
|---|---|---|
| ComfyUI (pesquisa — **não usado**) | Protocolo HTTP/WS e formato de workflow estudados; **descartado** como dependência pela decisão do produto (runtime próprio + Hub) | — (ver `COMPARATIVO_OPEN_SOURCE.md`) |
| Opsis (Apache-2.0) | Modelo como YAML com schema de params (`group: advanced`, `ui`), “takes” com histórico, mock first, picker de modelos; a ideia de `.map.yaml` de workflow foi substituída por `install` + `runtime` do nosso runtime | `API/src/catalog/`, `FRONT/src/features/generate/` |
| Hugging Face (pesos) | Repositórios públicos de pesos (ex.: `Lykon/dreamshaper-8`, formato diffusers fp16) baixados direto pelo Hub para a máquina do cliente | `API/catalog/models/dreamshaper-8.yaml`, `API/src/modules/hub/` |
| diffusers + torch-directml | Inferência local no processo Python filho (SD 1.5 t2i/i2i na GPU AMD via DirectML; fallback CPU) | `API/runtime/estudio_runtime.py`, `API/scripts/setup_runtime.ps1` |
| SwarmUI (MIT) | Aba simples por padrão, grafo só como aba separada para avançados; API única de geração | Navegação e `POST /generations` |
| InvokeAI (Apache-2.0) | Dois níveis (simples / workflow editor); fila e biblioteca de primeira classe | `FRONT/src/features/library`, `/jobs` |
| Fooocus (GPL-3.0 — só conceito) | Prompt único; proporção por botões; presets de qualidade; tudo técnico atrás de “Avançado” | `GenerateWizard` |
| WanGP (só conceito) | “Cabe na sua GPU?” + tempo estimado visíveis antes de gerar | Cartões de modelo + `eta` |
| Wan 2.1/2.2 (Apache-2.0) | Vídeo = clipe curto (2–5 s) em 480p/720p; T2V/I2V/FLF2V; tempos de referência (12 GB: 3 s ~70 s; 5 s 720p ~430 s) | Catálogo inicial de vídeo |

Licenças e atribuição: ver [`COMPARATIVO_OPEN_SOURCE.md`](./COMPARATIVO_OPEN_SOURCE.md) §5. O código do Estúdio é próprio; ComfyUI/Fooocus não são usados nem copiados; Opsis/SwarmUI/InvokeAI inspiraram padrões reimplementados em TypeScript; o runtime usa diffusers (Apache-2.0) e torch (BSD) e os pesos são baixados pelo cliente do repositório de origem (com `licenseTier` no catálogo).

---

## 4. Especificação do Gerador Guiado (`/generate`)

### 4.1 Fluxo passo a passo (ordem fixa)

```
┌─ Passo 1 ─────────────┐   ┌─ Passo 2 ─────────────────┐   ┌─ Passo 3 ────────────────┐
│  O que você quer criar│   │  Tamanho e tempo          │   │  Modelo                  │
│  ( ) Vídeo            │ → │  Proporção: [16:9][9:16]  │ → │  • Wan 2.2 5B  [Rápido]  │
│  ( ) Imagem           │   │  Qualidade: Rascunho/…    │   │  • Wan 2.1 1.3B          │
│                       │   │  Duração: ──●── 5 s       │   │  • (indisponível: …)     │
└───────────────────────┘   └───────────────────────────┘   └──────────────────────────┘
┌─ Passo 4 ─────────────┐   ┌─ Passo 5 ─────────────────┐   ┌─ Resultado ──────────────┐
│  Referências (opcional)│   │  Descreva a cena          │   │  Take ao vivo:           │
│  [Imagem inicial] [+] │ → │  ┌──────────────────────┐ │ → │  ▓▓▓▓▓▓▓░░░ 68%         │
│  (ou pular)           │   │  │ prompt…              │ │   │  Gerando frame 14/20     │
│                       │   │  └──────────────────────┘ │   │  prévia · ETA 1m20       │
│                       │   │  ▸ Avançado (fechado)    │   │  [Cancelar]              │
│                       │   │  [       Gerar       ]   │   │  → player · baixar · …   │
└───────────────────────┘   └───────────────────────────┘   └──────────────────────────┘
```

Passo 1 — **Tipo de geração**
- Dois cartões grandes: **Vídeo** e **Imagem** (ícone + frase curta: “Um clipe curto a partir de texto e/ou imagens” / “Uma imagem a partir de texto e/ou referências”).
- A escolha define os modelos elegíveis e quais campos do passo 2 aparecem.
- Persistir a última escolha em `localStorage` para retornar ao mesmo tipo.

Passo 2 — **Tamanho e tempo**
- **Vídeo:** proporção (16:9, 9:16, 1:1; outras se o catálogo oferecer), qualidade (Rascunho 480p / Padrão 720p / Alta 1080p — só as suportadas), duração (slider 2–10 s; o teto real vem do modelo escolhido) e nº de clipes (1 por padrão; fase futura).
- **Imagem:** proporção, qualidade/resolução (Rascunho 768 / Padrão 1024 / Alta 1344 — conforme modelo) e nº de imagens (1–4; default 1).
- Defaults inteligentes por tipo: Vídeo = 16:9 · Padrão · 5 s; Imagem = 16:9 · Padrão · 1.
- Cada opção tem desenho da proporção (retângulo) e rótulo em português; nada de largura/altura em pixels na visão básica.

Passo 3 — **Modelo**
- Lista/cartões (não um `<select>` escondido): nome, frase curta, badges (“Rápido”, “Recomendado”, “Simulado”), VRAM mínima, tempo estimado para o formato atual e disponibilidade.
- Ordenação: disponíveis primeiro; no modo local, modelos reais antes dos “Simulado”; indisponíveis depois com motivo (“ainda não foi instalado — abrir Motor → Hub de modelos”, “não funciona no motor atual (simulado)”, falta de VRAM).
- Modelo escolhido: se o formato atual não for suportado, o servidor devolve o ajuste mais próximo (`POST /catalog/plan`) e a UI aplica com aviso inline (“Duração ajustada para 5 s — máximo deste modelo”). O usuário pode voltar ao passo 2.
- Botão “Ver detalhes” abre um resumo (licença, o que o modelo faz bem, limites, seed/avançados).

Passo 4 — **Referências (opcional; só quando o modelo aceita)**
- Slots dinâmicos conforme o **modo** do modelo: “Só texto” (modo padrão, sem mídia), “Imagem inicial” (`start_image`), “Primeira e última imagem” (`start_image` + `end_image`), “Imagem de referência” (`reference_image`), “Editar imagem” (`input_image` + prompt).
- Cada slot aceita: arrastar e soltar, clicar para escolher, **Ctrl+V** (colar da área de transferência) ou escolher da Biblioteca.
- Miniatura com remover e “trocar”; formatos: PNG/JPG/WEBP até 10 MB (imagem); vídeo de referência só na Fase 3+ (ex.: 50 MB, conforme modelo).
- Se o modo exigir mídia e faltar, o botão “Gerar” fica desabilitado com texto “Adicione a imagem inicial”.
- Upload imediato ao soltar (`POST /assets`) mostrando progresso; o asset fica vinculado ao usuário.

Passo 5 — **Prompt**
- Textarea grande com placeholder de exemplo e contador de caracteres (limite vem do modelo, ex.: 2000).
- Botão “Exemplo” (sorteia uma descrição de cena) opcional.
- Acordeão **“Avançado”** fechado por padrão: prompt negativo (se o modelo suportar), seed (vazio = aleatória; “fixar” para reproduzir), passos, guidance/CFG e força i2i (conforme os parâmetros `group: advanced` do modelo). Nada disso é obrigatório.
- Rodapé fixo (sticky no mobile): resumo em uma linha (“Wan 2.2 5B · 16:9 · 5 s · 480p · ~1 min 10 s”) + botão primário **Gerar**.

Pós-clique — **Take ao vivo**
- `POST /generations` cria o take e volta `201`; o take aparece imediatamente no painel direito (“Takes”) com estado `Na fila` e posição.
- Quando o worker assume: barra de progresso com **% + etapa + mensagem**, ETA (“faltam ~1 min”), tempo decorrido, prévia (quando disponível) e botão **Cancelar**.
- Ao concluir: player de vídeo (com controles) ou imagem, seed exibida e copiável, botões: **Baixar**, **Repetir** (mesmos parâmetros e seed), **Variar seed**, **Usar como referência** (volta ao passo 4 com o asset), **Salvar no projeto…** (modal escolhe projeto/cena), **Excluir**.
- Em erro: mensagem acionável (ex.: “O modelo ainda não foi instalado. Abra Motor → Hub de modelos e baixe os arquivos.” ou “O runtime local falhou (código 1). Detalhe: …”) + “Tentar novamente” + “Ver no Motor”.
- Em mock: faixa âmbar “Simulado — não use como entrega final” no take e marca d’água no asset.

### 4.2 Wireframe desktop (≥1280 px)

```
┌──────────┬──────────────────────────────────────────────────┬─────────────────────────────┐
│ SIDEBAR  │ Topbar: Gerar              [Motor: mock ●] [User] │                             │
│          ├──────────────────────────────────────────────────┤                             │
│ CRIAR    │ ┌── GERADOR ────────────────────┐ ┌─────────────┐│  Takes                      │
│  Gerar   │ │ 1  Tipo                       │ │ 2  Formato  ││  ┌────────────────────────┐ │
│  Biblioteca│ │  [Vídeo]  [Imagem]           │ │ • 16:9      ││  │ ▓▓▓▓▓▓▓░░░ 68%         │ │
│          │ │                               │ │ • 480p/720p ││  │ Gerando frame 14/20    │ │
│ ESTÚDIO  │ │ 3  Modelo                     │ │ • 5 s       ││  │ ETA 1m20 · 00:42       │ │
│  Dashboard│ │  ● Wan 2.2 5B  Rápido · 8 GB  │ └─────────────┘│  │ [prévia]    [Cancelar] │ │
│  Projetos│ │  ○ Wan 2.1 1.3B               │                │  └────────────────────────┘ │
│          │ │  ─────────────────────────────│                │  ┌────────────────────────┐ │
│ MOTOR    │ │ 4  Referências  [Inicial] [+] │                │  │ ▶ clipe concluído      │ │
│  Fila    │ │ 5  Prompt  ┌─────────────────┐ │                │  │ [Baixar][Repetir][…]   │ │
│  Motor   │ │            │ descreva a cena │ │                │  └────────────────────────┘ │
│          │ │            └─────────────────┘ │                │                             │
│          │ │ ▸ Avançado                    │                │                             │
│          │ │ Resumo: 16:9 · 5s · ~1m10     │                │                             │
│          │ │ [           Gerar           ] │                │                             │
│          │ └───────────────────────────────┘                │                             │
└──────────┴──────────────────────────────────────────────────┴─────────────────────────────┘
```

- Coluna do formulário: largura ~560–620 px, seções empilhadas com espaçamento generoso; cada passo tem número em círculo, título e resumo quando recolhido.
- Coluna de takes: 360–420 px em ≥1440 px; vira seção abaixo do formulário em <1024 px.
- Em telas pequenas os passos viram um assistente de uma etapa por vez com “Continuar” (mesma máquina de estados).

### 4.3 Regras de campos e validação (API é a fonte da verdade)

| Campo | Fonte | Regra |
|---|---|---|
| `kind` | passo 1 | `'video' \| 'image'`; modelos filtrados por `kind` |
| `modelId` | passo 3 | precisa existir no catálogo, estar `active`/`preview` e rota disponível no provider atual |
| `mode` | automático/avançado | derivado das mídias: sem mídia → `t2v`/`t2i`; com `start_image` → `i2v`/`i2i`; com início+fim → `flf2v`; se ambíguo, o modelo define `defaultMode` |
| `params.aspectRatio` | passo 2 | uma das `options` do modelo |
| `params.resolution` / `quality` | passo 2 | uma das `options`; `resolveSize` do catálogo converte em `width/height` (lado maior, proporção e arredondamento par) |
| `params.durationSec` | passo 2 (vídeo) | inteiro dentro de `[min,max]` do modelo |
| `params.seed` | avançado ou aleatório | inteiro 0..2^32−1; gerado no servidor se ausente e devolvido no take |
| `params.steps/guidance/lora` | avançado | validados contra o schema; só enviados se o modelo declarar |
| `media[]` | passo 4 | cada item `{role, assetId}`; `assetId` do próprio usuário; roles do modo; `kind` compatível; obrigatórios presentes |
| `prompt` | passo 5 | obrigatório se o modo exigir (t2v/t2i/edição); limite `maxChars` do modelo; trim; nunca vazio para texto-para-X |
| `negativePrompt` | avançado | só se `supportsNegative`; limite do modelo |

Erros retornados: `VALIDATION_ERROR` (400), `MODEL_NOT_FOUND` / `MODALITY_NOT_SUPPORTED` (404/400), `MEDIA_REQUIRED` / `UNSUPPORTED_MEDIA` (400/422), `MODEL_UNAVAILABLE` (409 com motivo), `QUEUE_LIMIT_REACHED` (429), `PROJECT_LOCKED` (409, só em projetos), `LICENSE_INVALID` (403, Fase 4).

### 4.4 Estados do take

```mermaid
stateDiagram-v2
  [*] --> queued: POST /generations
  queued --> running: worker faz claim
  queued --> cancelled: cancelar na fila
  queued --> failed: erro imediato de validação de provider
  running --> done: asset(s) salvos
  running --> failed: erro esgotou tentativas
  running --> cancelled: cancelRequested respeitado
  done --> [*]
  failed --> [*]
  cancelled --> [*]
```

| Estado | UI no take |
|---|---|
| `queued` | Chip “Na fila · posição 2”; botão Cancelar ativo; sem barra (ou barra indeterminada). |
| `running` | Barra com % + etapa (“Carregando modelo…”, “Gerando…”, “Decodificando vídeo…”, “Salvando…”) + ETA + prévia; Cancelar ativo. |
| `done` | Player/imagem + ações; `meta.mock=true` mostra faixa e selo “Simulado”. |
| `failed` | Bloco de erro com `message` amigável + código curto em mono + “Tentar novamente”. |
| `cancelled` | Chip neutro “Cancelado”; nenhum asset é publicado. |

### 4.5 Progresso: como calcular e exibir (sem mentir)

1. **Fila:** progresso do take = 0–4% quando há worker livre? Não — mostrar “Na fila”, e ao começar `preparing` 2%.
2. **Estimativa (fallback):** `etaSec` vem da rota do catálogo (fórmula sobre parâmetros, ex.: `(70/3) * durationSec * steps/20`). Enquanto nenhum sampler reportar, o % é uma **estimativa** baseada em `elapsed / etaSec`, limitada a 88%, com rótulo “estimativa”. Nunca chega a 100% por tempo.
3. **Real (runtime local):** o processo Python emite `{"type":"progress","percent":0..100}` a cada passo (`callback_on_step_end`); o `LocalProvider` mapeia para 3–94% (etapa `loading` até 10%, depois `sampling`) e 96% “Salvando…” no evento `result`; o servidor persiste `progress`, `stage`, `message` (e `previewAssetId` quando houver prévia).
4. **Concluído:** 100% só depois de salvar o asset e atualizar o take para `done`.
5. **Mock:** `MockProvider` emite etapas com atraso configurável (`MOCK_STEP_MS`, default 600 ms) e progresso crescente; tudo rotulado “Simulado”.

### 4.6 Modelos disponíveis e regra de “cabe na minha GPU?”

- O catálogo mescla: modelos do provider ativo + checagem **local no disco** de que todos os arquivos de `install.files` existem em `MODELS_DIR/<modelId>/` (sem rede).
- `available=false` + `unavailableReason` em linguagem clara: `MISSING_WEIGHTS` (não instalado → “abra Motor → Hub de modelos”), `PROVIDER_MISMATCH` (modelo real no modo simulado), `VRAM_INSUFFICIENT`, `DISABLED`.
- No modo `mock`, só os modelos mock ficam disponíveis (selo “Simulado”); no modo `local`, modelos com `install` ficam disponíveis depois de instalados e os modelos só-mock continuam com selo “Simulado” como rascunho.
- O catálogo real inicial (detalhado em §5.5): imagem SDXL (t2i/i2i) e vídeo Wan 2.2 5B TI2V (t2v/i2v; flf2v se o grafo permitir); opcionais Wan 2.1 1.3B e LTX-Video após checklist de licença. Cada modelo tem seu próprio `minVramGb`.

---

## 5. Especificação técnica do que muda na arquitetura

### 5.1 Backend — novos módulos e peças

```
API/src/
├─ catalog/
│  ├─ schema.ts              # Zod: ModelSpec, ParamSpec, ModeSpec, RouteSpec, WorkflowMap
│  ├─ loader.ts              # carrega catalog/models/*.yaml, valida, cache, hot-reload por mtime (1s)
│  ├─ plan.ts                # normaliza params p/ modelo (clamp/avisos), estima ETA, escolhe rota
│  ├─ transforms.ts          # secondsToFrames, int, float, enumMap, scale, snapUp, suffix…
│  └─ models/                # arquivos YAML (mock-image.yaml, mock-video.yaml, wan-2.2-5b.yaml…)
├─ runtime/                  # estudio_runtime.py (runtime local) + pylibs/ (gitignored)
├─ models/                   # pesos baixados pelo Hub (gitignored)
├─ modules/
│  ├─ catalog/               # router, controller, service (lista, detalhe, plan)
│  ├─ generations/           # router, controller, service, repository
│  ├─ assets/                # upload/list/delete de referências e takes (multer/busboy)
│  └─ engine/                # EngineService (projetos) + GenerationRunner (take)
├─ providers/engine/
│  ├─ index.ts               # getEngineProvider() por ENGINE_MODE
│  ├─ mock.ts                # MockProvider (imagem SVG, vídeo ffmpeg lavfi, progresso fake rotulado)
│  ├─ local.ts / projectMock.ts  # runtime local (spawn) e pipeline de projeto mock
│  │  ├─ client.ts           # HTTP: /prompt, /history, /view, /upload/image, /object_info, /system_stats, cancel
│  │  ├─ workflows.ts        # render(template, values) com inputs/optional/unlink/bypass/outputs
│  │  ├─ events.ts           # WS /ws: progress, progress_state, executing…; samplers 0–90%; prévias
│  │  └─ provider.ts         # implementa EngineProvider/Runner sobre client+events+workflows
│  └─ types.ts               # EngineRunRequest, EngineOutput, ProgressUpdate, EngineProvider
├─ domain/schemas/tb_generations.ts
└─ modules/jobs/             # worker: claim de jobs 'generation' | 'workflow' | 'scene'
```

**Fluxo de criação de take (`GenerationService.create`):**

1. Valida payload com Zod.
2. `catalog.getModel(modelId)` → 404/409 se ausente/indisponível.
3. Detecta `mode` (ou usa o enviado) e valida `media[]` (roles, obrigatórios, assets do usuário, kind).
4. `plan.normalize(model, params)` → aplica defaults, valida faixas, gera `seed` se ausente, resolve rota/transform para `width/height/length/fps`, calcula `etaSec` e warnings.
5. Verifica cota do usuário: máx. 10 jobs ativos (`queued`+`running`) por usuário → `429 QUEUE_LIMIT_REACHED`.
6. Cria `tb_generations` (`status: queued`, `generationId`, `lockKey: generation:<generationId>`) e `tb_jobs` (`type: 'generation'`, `lockKey: generation:<generationId>`, `generationId`, `projectId: null`). Não tem lock por projeto (takes não pertencem a projeto).
7. Retorna 201 com o take (a UI já mostra “Na fila”).

**Worker — `runGenerationJob`:**

1. Claim atômico em `tb_jobs` (`findOneAndUpdate`, FIFO por `queuedAt`), respeitando `MAX_CONCURRENT_JOBS`.
2. Marca generation `running`, `startedAt`, `stage='preparing'`.
3. Chama `EngineProvider.run(input, ctx)`, onde `input = { modelSpec, mode, prompt, negativePrompt, params, resolved: {width,height,frames,fps}, media: [{role, localPath, mime}] }` e `ctx = { onProgress({percent, stage, message, preview?}), shouldCancel(), jobId, generationId }`.
4. Mock: gera imagem SVG (paleta + título + “SIMULADO”) ou vídeo via ffmpeg (`lavfi` cor + `drawtext` se disponível; fallback simples) na resolução/duração/fps pedidos; se ffmpeg faltar → `FFMPEG_UNAVAILABLE` (sem fingir vídeo). `onProgress` a cada ~600 ms.
5. Local: grava `runtime-job.json` no `workDir` e roda `RUNTIME_PYTHON -u runtime/estudio_runtime.py job.json` (libs em `runtime/pylibs`, `local_files_only=True`) → lê linhas JSON do stdout (progresso por passo, log, result, error) → valida arquivos em `workDir` → salva assets em `storage/` (`meta.mock=false`, `provider=local`). Em `mock`, gera SVG/MP4 simulados.
6. Persiste `tb_assets` (`kind: 'take_image' | 'take_video'`, `generationId`, `meta: { provider, modelId, mode, seed, width, height, durationSec, fps, steps, mock, params, etaSec, elapsedSec }`).
7. Atualiza generation → `done` com `outputAssetIds`; ou `failed` (`error.code`, `error.message` amigável) / `cancelled`.
8. Heartbeat a cada 15 s; `cancelRequested` é checado a cada 250 ms no `LocalProvider` → o processo Python filho é morto e o take termina `cancelled` sem publicar asset.

**Retries:** `PROVIDER_UNAVAILABLE`, `PROVIDER_TIMEOUT`, `WORKER_LOST`, `HUB_UNREACHABLE` → até `maxAttempts=2`; erros de negócio (`MODEL_UNAVAILABLE`, `VRAM_INSUFFICIENT`, `FFMPEG_UNAVAILABLE`, `VALIDATION_ERROR`, `MODEL_FILE_HASH_MISMATCH`) → falha direta.

### 5.2 Endpoints de takes/catálogo (consolidados em `ARQUITETURA.md` §10.2)

A tabela abaixo é o contrato de referência para a Fase 1/2; o `ARQUITETURA.md` §10.2 é a fonte de verdade e deve ser mantido igual.

| Método | Rota | Descrição |
|---|---|---|
| GET | `/catalog/models?kind=video\|image` | Lista modelos com `available`, `unavailableReason`, `isMock`, `modes`, `params` (schema para o formulário), `etaHint`, `minVramGb`, `licenseTier` |
| GET | `/catalog/models/:modelId` | Detalhe do modelo (inclui dicas de uso e limites) |
| POST | `/catalog/plan` | `{ kind, modelId, mode?, params, media: Array<{ role: string }> }` → `{ mode, params (normalizados), warnings, etaSec, missingMedia, ready }`; usado ao trocar modelo/parâmetro |
| POST | `/generations` | cria take (idempotency opcional via header `Idempotency-Key`) |
| GET | `/generations?status=&kind=&limit=&cursor=` | lista takes do usuário (mais recentes primeiro) |
| GET | `/generations/:generationId` | take com `progress`, `progressEstimated`, `stage`, `message`, `etaSec`, `previewUrl`, `outputAssets`, `error` |
| POST | `/generations/:generationId/cancel` | cancela se `queued`; senão marca `cancelRequested` |
| POST | `/generations/:generationId/save-to-project` | `{ projectId, sceneId?, target: 'keyframe' \| 'clip' \| 'reference', role?, replace?: boolean }` → vincula o asset do take ao projeto (cria asset de projeto apontando para o mesmo arquivo, preenche cena/referência, marca `generation.projectId`; exige take `done`; `CONFLICT` se o destino já tem asset sem `replace`); ver F2-09 |
| DELETE | `/generations/:generationId` | soft delete do take (mantém asset se usado em projeto) |
| POST | `/assets` | multipart `file` + `kind=reference` → asset de upload (PNG/JPG/WEBP; limite 10 MB; retorna `assetId`, `url`) |
| GET | `/assets?kind=&limit=` | biblioteca de assets do usuário (referências + takes) |
| DELETE | `/assets/:assetId` | soft delete + remove arquivo se não referenciado |
| GET | `/engine/status` | ampliar: `engine.mode`, `engine.ok`, `runtime.{python,script,libsDir,device,modelsDir,installedModels}`, `hub.{baseUrl,mirror,total,installed}`, `catalog.{models,available,issues}`, `llm`, `qa`, `ffmpeg` |
| GET | `/hub/models` | modelos instaláveis com estado (`installed`, `missingFiles`, `sizeBytes`, `activeJob`, `lastJob`) |
| POST | `/hub/models/:modelId/install` | enfileira job `model_install` (download direto do repositório público, progresso/retomada/hash); `409` se já instalado ou baixando |
| DELETE | `/hub/models/:modelId` | remove os pesos do modelo (`freedBytes`); `409` se houver download ativo |

Todos os endpoints usam o usuário local (`userId = LOCAL_USER_ID = 'local'`; sem login). `GET /jobs` aceita `type=generation` e retorna `generationId`. O contrato efetivamente implementado inclui ainda `GET /assets/:assetId` e a rota de arquivos `GET /files/assets/local/{uploads|takes/…}/<arquivo>` (com `Range`).

### 5.3 Coleções e campos novos

**`tb_generations`** (take):

| Campo | Tipo | Observação |
|---|---|---|
| `generationId` | string UUID | público, único |
| `userId` | string | dono |
| `kind` | `'video' \| 'image'` | tipo |
| `mode` | string | `t2v`, `i2v`, `flf2v`, `t2i`, `i2i`, … |
| `modelId`, `modelName` | string | snapshot do catálogo no momento da criação |
| `provider` | `'mock' \| 'local'` | provider efetivo da rota escolhida (no modo local, modelo só-mock grava `mock`) |
| `prompt`, `negativePrompt` | string | |
| `params` | objeto | normalizados + `seed`; inclui `width,height,durationSec,fps,steps…` |
| `media` | `Array<{ role, assetId }>` | referências |
| `status` | `'queued' \| 'running' \| 'done' \| 'failed' \| 'cancelled'` | |
| `progress` | number 0..100 | nunca 100 antes de salvar o asset |
| `progressEstimated` | boolean | `true` quando o % vem do ETA (sem sampler reportando) |
| `stage` | `'queued' \| 'preparing' \| 'loading' \| 'sampling' \| 'decoding' \| 'saving' \| null` | igual ao enum `GENERATION_STAGE` (ARQUITETURA.md §6.1) |
| `message` | string | texto amigável da etapa |
| `etaSec` | number \| null | estimativa |
| `previewAssetId` | string \| null | última prévia (reservado; runtime local ainda não envia) |
| `outputAssetIds` | string[] | 1+ assets finais |
| `generationTimeMs` | number \| null | |
| `error` | `{ code, message } \| null` | |
| `isMock` | boolean | |
| `projectId?` | string \| null | preenchido só se “Salvar no projeto” vincular depois |
| `lockKey` | string \| null | `generation:<generationId>` enquanto ativo |
| `version`, timestamps, `deletedAt` | | |

Persistência: coleção `generations` em `storage/db.json` (não há índices de banco — unicidade de `generationId`/`idempotencyKey` e o lock `generation:<id>` são garantidos pela lógica dos repositories no único processo).

**`tb_assets`** — estender:
- `kind`: acrescentar `'upload' | 'take_image' | 'take_video'` aos existentes;
- `projectId` passa a aceitar `null` (take avulso);
- `generationId?: string | null`;
- `originalName?`, `bytes`; `mediaKind` é derivado na API (não persistido).

**`tb_jobs`** — estender:
- `projectId?: string | null` (nulo em job de geração avulsa);
- `generationId?: string | null`;
- `type`: `'workflow' | 'scene' | 'generation'`;
- `params` do job de geração: `{ modelId, mode, generationId }`;
- `result` pode trazer `{ outputAssetIds }`.

**`tb_projects`** — sem mudança estrutural obrigatória (o campo `workflow` continua existindo internamente; a UI só o expõe no modo avançado).

### 5.4 Enums novos

```ts
GENERATION_KIND   = { VIDEO:'video', IMAGE:'image' }
GENERATION_STATUS = { QUEUED:'queued', RUNNING:'running', DONE:'done', FAILED:'failed', CANCELLED:'cancelled' }
GENERATION_STAGE  = { QUEUED:'queued', PREPARING:'preparing', LOADING:'loading', SAMPLING:'sampling', DECODING:'decoding', SAVING:'saving' }
JOB_TYPES         = { WORKFLOW:'workflow', SCENE:'scene', GENERATION:'generation' }  // adiciona generation
ASSET_KINDS       += 'upload' | 'take_image' | 'take_video'
```

### 5.5 Catálogo inicial (dados)

**Modelos mock (Fase 1, sempre disponíveis em `ENGINE_MODE=mock`):**

| id | kind | modos | params básicos | saída | observações |
|---|---|---|---|---|---|
| `mock-image` | image | t2i; i2i (com `start_image`) | aspectRatio 16:9/9:16/1:1/4:3/3:4, resolution 768/1024, seed (avançado) | SVG “IMAGEM SIMULADA” (embute a referência quando i2i) | Gera em <1 s (ticks de progresso simulados via `MOCK_STEP_MS`) |
| `mock-video` | video | t2v; i2v e flf2v exigindo `start_image` (e `end_image` no flf2v) | aspectRatio, resolution 480p/720p, durationSec 2–10, steps (avançado, 4–20), seed (avançado) | MP4 real via ffmpeg (cor ou imagem inicial + texto “VÍDEO SIMULADO”, duração/resolução reais) | Sem ffmpeg → `FFMPEG_UNAVAILABLE` (não finge vídeo) |

> Estes dois modelos já estão em `API/catalog/models/`. Não multiplicar mocks: 2 bastam para exercitar o fluxo.

**Modelos reais — Hub de Modelos + runtime próprio local (Fase 3A/3C implementadas; alvo RX 580 2048SP 8 GB):**

| id | kind | status | modos | VRAM mín. | Resolução/duração | benchmark / `eta` | licença |
|---|---|---|---|---|---|---|---|
| `dreamshaper-8` | image | **implementado e validado** (t2i, i2i, pool, 16/8/4/2/1 bits) | t2i, i2i (`strength` no avançado) | 6 GB | 512/640 no lado maior (1:1 512 → 512×512) | RX 580 DirectML fp16: carga ~9–12 s; 512×512, 8 passos: t2i ~35 s, i2i ~28 s; `eta = 15 + steps * 2.8 * (w*h)/262144`; pool: load 8 bits 18,1 s, mesmo load 0,01 s | CreativeML OpenRAIL-M (`open_restricted`) |
| `sd15-base` | image | instalável (pipeline `sd15`, mesmo caminho validado) | t2i, i2i | 6 GB | 512/640 | `eta = 15 + steps * 2.8 * (w*h)/262144` (20 passos default) | CreativeML OpenRAIL-M |
| `dreamshaper-8-lcm` | image | instalável (pipeline `sd15-lcm`, LCMScheduler) | t2i, i2i | 6 GB | 512/640 | LCM 4–8 passos (6 default, CFG 1,5); fp32 ~4 GiB no repo; `eta` igual (medir após instalar) | CreativeML OpenRAIL-M |
| `sd-turbo` | image | instalável (pipeline `sd-turbo`, Euler Ancestral, 1–4 passos, CFG 0) | t2i, i2i | 6 GB | 512 nativo | fp16 ~2,4 GiB; 2 passos default; `eta = 15 + steps * 3.0 * (w*h)/262144` | Stability AI Community License (`open_restricted`) |
| `realistic-vision-51` | image | instalável (pipeline `sd15`) | t2i, i2i | 6 GB | 512/640 | fotorrealismo, 20 passos default; fp32 ~4 GiB no repo | CreativeML OpenRAIL-M |
| `piper-pt-br` | audio | **implementado e validado** (5 vozes, 8 emoções, prosódia; CPU) | t2a (texto → narração) | 0 (CPU) | WAV 22 kHz mono, duração pelo texto | RX 580/CPU Ryzen 5 4600G: 13,65 s de áudio em 3,3 s (carga 1,1 s); `eta = 6 + 0.045 * textChars`; 10 arquivos ~316 MB | Piper MIT; vozes CC0/CC-BY |
| `mock-audio` | audio | simulado | t2a | 0 | WAV de bipes | `eta = 2 + 0.02 * textChars` | — |
| `animatediff-lightning` | video | **implementado e validado** (`preview`) | t2v (2–10 s, 8 fps) | 6 GB | 480p (nativo 512 px ampliado) | AnimateDiff-Lightning 4 passos sobre DreamShaper 8 + cross-dissolve entre trechos de 2 s; RX 580: 2 s ≈ 45 s (carregado; 96 s 1º take), 5 s (40 quadros/3 trechos) = 177 s; `eta = 38 + ceil(frames/16)*(steps*8+15)` | OpenRAIL-M (DreamShaper + AnimateDiff-Lightning) |
| `kokoro-pt-br` | audio | **implementado e validado** | t2a | 0 (CPU) | WAV 24 kHz mono | Kokoro-82M ONNX, vozes `pf_dora` (feminina), `pm_alex`, `pm_santa`; `pf_dora`/alegre 6,68 s de áudio em 8,1 s; `eta = 5 + 0.035 * textChars` | Apache-2.0 |
| `qwen2.5-0.5b-instruct` | text | **implementado e validado** | roteiro e QA dos projetos (LLM local) | 0 (CPU) | texto JSON | ~6,3 tok/s na CPU: roteiro 153 tokens em 24 s; QA 48 tokens em 8,7 s; fluxo completo do projeto até `completed` | Apache-2.0 |
| `sdxl-base` / `flux2-klein-4b` (opcional) | image | a validar | t2i, i2i | 8–12 GB | 1024² | só habilitar se couber e após benchmark | OpenRAIL++-M / Apache-2.0 (confirmar) |

> Regra: nenhum modelo real entra em `catalog/models/` sem `licenseTier` preenchido (RN-070), sem `install` + `runtime` declarados, sem revisão de licença e sem benchmark na GPU de referência. Sem ComfyUI: os pesos são baixados pelo **Hub** direto do repositório público (ex.: Hugging Face) e executados pelo **nosso runtime** (`runtime/estudio_runtime.py`).

**Exemplo real — `catalog/models/dreamshaper-8.yaml` (resumo):**

```yaml
id: dreamshaper-8
name: DreamShaper 8 (SD 1.5)
kind: image
status: active
licenseTier: open_restricted        # CreativeML OpenRAIL-M
minVramGb: 6
tags: [real, sd15, rapido]
prompt: { maxChars: 2000, supportsNegative: true }
defaultMode: t2i

install:                            # o que o Hub baixa para MODELS_DIR/dreamshaper-8/
  source: huggingface
  repo: Lykon/dreamshaper-8
  revision: main
  files:
    - { path: model_index.json }
    - { path: feature_extractor/preprocessor_config.json }
    - { path: scheduler/scheduler_config.json }
    - { path: text_encoder/config.json }
    - { path: text_encoder/model.fp16.safetensors, sizeBytes: 246144152 }
    - { path: tokenizer/merges.txt }
    - { path: tokenizer/special_tokens_map.json }
    - { path: tokenizer/tokenizer_config.json }
    - { path: tokenizer/vocab.json }
    - { path: unet/config.json }
    - { path: unet/diffusion_pytorch_model.fp16.safetensors, sizeBytes: 1719125304 }
    - { path: vae/config.json }
    - { path: vae/diffusion_pytorch_model.fp16.safetensors, sizeBytes: 167335342 }

runtime:                            # pipeline do NOSSO runtime local
  pipeline: sd15
  precision: fp16

params:
  - { name: aspectRatio, label: Proporção, type: enum, options: ["16:9","9:16","1:1","4:3","3:4"], default: "16:9", ui: aspect }
  - { name: resolution,  label: Qualidade, type: enum, options: ["512","640"], default: "512", ui: segmented }
  - { name: steps,       label: Passos,    type: int, min: 6, max: 30, default: 16, ui: slider, group: advanced }
  - { name: guidance,    label: Aderência ao prompt (CFG), type: float, min: 1, max: 12, step: 0.5, default: 6.5, ui: slider, group: advanced }
  - { name: strength,    label: Força da edição (i2i), type: float, min: 0.1, max: 1, step: 0.05, default: 0.65, ui: slider, group: advanced, visibleIf: "mode == 'i2i'" }
  - { name: seed,        label: Seed,      type: seed, group: advanced }

modes:
  - { id: t2i, label: Texto para imagem, media: [] }
  - id: i2i
    label: Imagem para imagem
    media: [{ role: start_image, kinds: [image], label: Imagem inicial, required: true, max: 1 }]

routes:
  - provider: local
    modes:
      t2i: { task: txt2img }
      i2i: { task: img2img }
    eta: "15 + steps * 2.8 * (width * height) / 262144"
    timeoutSec: 1200
```

**Como o runtime executa (`runtime/estudio_runtime.py`):** a API grava `runtime-job.json` (`task`, `pipeline`, `precision`, `modelDir`, `outputDir`, `prompt`, `negativePrompt`, `width`, `height`, `steps`, `guidance`, `seed`, `strength`, `initImagePath`) e roda `RUNTIME_PYTHON -u estudio_runtime.py job.json` com `PYTHONPATH=API/runtime/pylibs`. O script carrega `StableDiffusionPipeline`/`StableDiffusionImg2ImgPipeline` de `modelDir` com `local_files_only=True` (sem internet), escolhe `torch_directml.device()` ou CPU, usa `DPMSolverMultistepScheduler` (karras/dpmsolver++) e emite `{"type":"progress"|"log"|"result"|"error"}` por linha no stdout. O `LocalProvider` (Node) lê essas linhas, atualiza `progress/stage/message`, valida os arquivos em `workDir` e devolve `EngineOutput` (`meta.mock=false`, `provider=local`). Cancelar = matar o processo filho.

### 5.6 Front-end — novas rotas, páginas e componentes

| Rota | Página | Conteúdo |
|---|---|---|
| `/` | redirect | → `/generate` (sem login) |
| `/generate` | `GeneratePage` | Gerador Guiado + painel de Takes (tela padrão ao abrir o app) |
| `/library` | `LibraryPage` | Grid de takes/assets com filtro (Vídeo/Imagem/Referências), preview, ações |
| `/dashboard` | `DashboardPage` | Métricas + “Continuar de onde parou” + atalho “Novo vídeo/imagem” |
| `/projects`, `/projects/:id` | Projetos + Workspace | Abas Contexto, Cenas, Aprovações, Jobs (Fluxo só com flag avançada) |
| `/jobs`, `/engine` | Fila e Motor | Como em `DESIGN.md` (motor inclui catálogo e doctor) |

Novos componentes em `FRONT/src/features/generate/`:
- `GeneratePage.tsx` (layout 2 colunas), `GenerateWizard.tsx` (máquina de passos), `TypeCards.tsx`, `FormatStep.tsx` (`AspectRatioPicker`, presets de qualidade, slider de duração), `ModelStep.tsx` (`ModelCard`, busca, ordenação, aviso de ajuste), `ReferenceStep.tsx` (`MediaSlot`, `Dropzone`, colar Ctrl+V, escolher da biblioteca), `PromptStep.tsx` (`PromptBox`, `AdvancedAccordion`, contador), `GenerateSummary.tsx` (resumo sticky + botão Gerar), `TakesPanel.tsx`, `TakeCard.tsx` (`ProgressPanel`, player, ações), `SaveToProjectDialog.tsx`.
- Hooks/queries: `useCatalogModels(kind)`, `usePlanPreview(...)`, `useCreateGeneration()`, `useGenerations()`, `useActiveGenerations()` (polling 1 s enquanto houver `queued/running`; sem take ativo, cache normal de 30 s), `useCancelGeneration()`, `useUploadAsset()`, `useDeleteGeneration()`, `useAssets()`, `useSaveTakeToProject()` (Fase 2).
- Stores: `generationDraftStore` (Zustand + persist: tipo, formato, modelo, prompts, parâmetros avançados; **não** persiste mídias — só ids de assets).
- Serviços: `catalogApi`, `generationApi`, `assetApi`.

Estados/UX obrigatórios: skeletons; botão Gerar com loading; desabilitado com motivo claro; toasts de erro; polling só com take ativo; ao terminar invalida `generations`, `assets`, `jobs`; nada bloqueia a navegação durante a geração.

### 5.7 Config/env adicionais

```ini
# Catálogo + pesos baixados pelo Hub
CATALOG_DIR=catalog
MODELS_DIR=models
# Hub (único acesso à internet, só ao instalar)
MODEL_HUB_BASE_URL=https://huggingface.co
MODEL_HUB_MIRROR_URL=
MODEL_HUB_CONNECT_TIMEOUT_MS=20000
MODEL_HUB_IDLE_TIMEOUT_MS=60000
# Motor próprio (sem ComfyUI)
ENGINE_MODE=mock                    # mock | local
RUNTIME_PYTHON=python               # nesta máquina: D:/Krita_AI_Server/python/python.exe (torch 2.4.1 + torch-directml 0.2.5)
RUNTIME_SCRIPT=runtime/estudio_runtime.py
RUNTIME_LIBS_DIR=runtime/pylibs     # diffusers 0.31.0 + transformers 4.46.3 + hf_hub 0.26.2 + tokenizers 0.20.3
RUNTIME_DEVICE=auto                 # auto | dml | cpu
RUNTIME_TIMEOUT_MS=1800000
# Mock
MOCK_STEP_MS=600
# Uploads / fila
UPLOAD_MAX_IMAGE_MB=10
QUEUE_MAX_ACTIVE_PER_USER=10
```

### 5.8 Dependências novas

- API: `yaml` (catálogo), `multer` (upload). O download usa `fetch` nativo + `node:fs` (sem libs novas). O runtime é um script Python padrão (`runtime/estudio_runtime.py`) com libs isoladas em `runtime/pylibs` (preparadas por `scripts/setup_runtime.ps1`, gitignored). Nada de ComfyUI/`ws`.
- FRONT: nenhuma nova (o `@xyflow/react` só entra na Fase 4, atrás de flag).

---

## 6. Fases, tarefas e critérios de aceite

Legenda: `[ ]` a fazer · prioridades P0 (bloqueia), P1 (importante), P2 (desejável). Estimativas em dias de dev.

### Fase 0 — Fundação (2–3 dias)

**Objetivo:** API e FRONT de pé, sem login e sem banco instalado, com esqueleto visual e builds verdes. **(Implementado.)**

| ID | Tarefa | Arquivos principais | Aceite |
|---|---|---|---|
| F0-01 | Scaffold `API/`: `package.json` (dev/build/start/typecheck/test/catalog:lint), `tsconfig.json` (strict, NodeNext, `.ts` nos imports), `tsconfig.test.json`, `.env.example`, `.gitignore`, `scripts/run-tests.mjs` | `API/` | `npm run typecheck` verde |
| F0-02 | Env validado com Zod (`PORT`, `DATA_FILE`, `STORAGE_DIR`, `CATALOG_DIR`, `ENGINE_MODE`, `MOCK_STEP_MS`, `WORKER_*`, `FFMPEG_PATH`, limites; sem `JWT_KEY`/`MONGO_*`) | `src/config/env.ts` | Boot falha com mensagem clara se um valor for inválido |
| F0-03 | Persistência local em arquivo JSON: `JsonDatabase` (load, insert/update/remove, escrita atômica `.tmp`→rename, `flush`, recuperação de corrupção, `:memory:` em testes) | `src/providers/jsonDb.ts`, `src/helpers/paths.ts` | Testes de persistência e corrupção verdes |
| F0-04 | Base do app: `createApp()`, `server.ts`, `defaultRouter.ts`, `ApiError`, `apiResponse`, `errorMiddleware` (ApiError/Multer/body-parser), `LOCAL_USER_ID`, rate-limit global, `/health` | `src/app.ts`, `src/server.ts`, `src/defaultRouter.ts`, `src/exceptions/*`, `src/helpers/*`, `src/middleware/*`, `src/constants/localUser.ts` | Respostas no padrão `{success,data}` / `{success:false,code,message}` |
| F0-05 | `GET /engine/status` inicial (modo do motor, catálogo, ffmpeg, fila, storage; sem segredos) | `src/modules/engine/*` | Resposta no padrão |
| F0-06 | Scaffold `FRONT/` Vite React TS + Tailwind v4 com tokens de `DESIGN.md` + fontes + `apiClient` (sem auth, `toApiError` PT-BR) + `DashboardLayout` (sidebar/topbar/drawer) + `NotFoundPage` + rotas `/` → `/generate` | `FRONT/src/**` | App abre em `/generate` sem login |
| F0-07 | `EngineBadge` + `useEngineStatus` + proxy Vite `/api` e `/files` → `:3333` | idem | Navegação básica sem erros de console |
| F0-08 | Testes smoke (API: health/catálogo/erros base; FRONT: build + typecheck + Vitest) | `API/tests/*`, `FRONT/src/**/*.test.ts` | `npm run typecheck && npm run build && npm test` verdes nos dois |

**Critério de pronto da fase:** a API sobe sem banco instalado e grava `storage/db.json`; o FRONT abre direto no `DashboardLayout` em `/generate`, sem tela de login; nenhum segredo no repositório.

---

### Fase 1 — Gerador Guiado em modo mock (4–6 dias) — **coração do novo UX**

**Objetivo:** gerar imagem e vídeo pelo fluxo de 5 passos, com takes ao vivo, progresso, cancelamento e biblioteca — sem GPU.

| ID | Tarefa | Arquivos principais | Aceite |
|---|---|---|---|
| F1-01 | Catálogo como dados: schema Zod (`ModelSpec`, `ParamSpec`, `ModeSpec`, `RouteSpec`, `InstallSpec`, `RuntimeSpec`), loader com hot-reload e tolerância a erro (arquivo ruim não derruba o app; lista em `/engine/status`), `plan.ts` (normalização, clamp com warnings, ETA, tamanho), `mock-image.yaml`, `mock-video.yaml` | `API/src/catalog/*` | `GET /catalog/models` lista mock-image/mock-video com params; YAML inválido gera aviso, não crash |
| F1-02 | Rotas de catálogo: `GET /catalog/models`, `GET /catalog/models/:id`, `POST /catalog/plan` | `src/modules/catalog/*` | `plan` ajusta parâmetros fora de faixa e retorna `warnings`, `etaSec`, `ready` |
| F1-03 | Tipos e repositories JSON: `generations` (`GenerationRecord`), `assets` (upload/take, `projectId` nullable, `generationId`, `mediaKind` derivado) e `jobs` (`type: 'generation'`, lock `generation:<id>`, `projectId` nullable) | `src/types/*`, `src/modules/*/*Repository.ts` | Unicidade de lock/claim validada nos testes de integração |
| F1-04 | Módulo `assets`: `POST /assets` (multipart; PNG/JPG/WEBP até 10 MB; nome UUID; salva em `storage/assets/<userId>/...`), `GET /assets`, `DELETE /assets/:id`; rota estática `/files` com checagem de dono (ou token curto) | `src/modules/assets/*`, `src/providers/storage/*` | Upload inválido → 400; asset de outro usuário → 404 |
| F1-05 | Módulo `generations`: `create` (validação completa contra o plano, mídia existente/no storage/tipo do slot, cota `QUEUE_MAX_ACTIVE_PER_USER`, cria generation + job), `list` (cursor), `get` (com `outputs` e `previewUrl`), `cancel` (fila e execução), `delete` (soft delete + remove assets de saída não referenciados); `Idempotency-Key` opcional | `src/modules/generations/*` | `POST` cria take `queued`; mídia obrigatória faltando → 400 `MEDIA_REQUIRED`; cota → 429 `QUEUE_LIMIT_REACHED`; idempotência devolve o mesmo take (200) |
| F1-06 | Worker: claim de jobs `generation`; `runGenerationJob` com `MockProvider` (SVG para imagem; MP4 ffmpeg lavfi + texto SIMULADO para vídeo), progresso em ticks (`MOCK_STEP_MS`), cancelamento entre ticks, gravação de assets e `meta.mock=true`; falha com `FFMPEG_UNAVAILABLE` se ffmpeg ausente | `src/modules/jobs/worker.ts`, `src/modules/engine/generationRunner.ts`, `src/providers/engine/mock.ts` | Take mock de imagem e de vídeo chega a `done` com asset e `progress=100`; cancelar durante execução → `cancelled`; sem ffmpeg, vídeo falha com código correto |
| F1-07 | FRONT: rota padrão `/generate` + `GeneratePage` 2 colunas; `GenerateWizard` com os 5 passos (tipo → formato → modelo → referências → prompt) + resumo sticky + Avançado fechado; ajuste automático de formato ao trocar modelo via `/catalog/plan` | `FRONT/src/features/generate/*` | Usuário completa os 5 passos sem jargão; opções vêm do catálogo; indisponível aparece desabilitado com motivo |
| F1-08 | FRONT: `TakesPanel` + `TakeCard` com polling (1 s com take ativo; sem take ativo, cache normal de 30 s), barra %, etapa, mensagem, ETA/estimativa rotulada, prévia opcional, player de vídeo/imagem, ações Baixar/Repetir/Variar seed/Usar como referência/Excluir/Cancelar; selo “Simulado”. O botão “Salvar no projeto…” fica oculto até a Fase 2 (F2-09) | idem | Take aparece na fila, progride ao vivo e termina em player inline; cancelar funciona; erro mostra mensagem acionável |
| F1-09 | FRONT: `/library` (grid de takes/assets, filtro por tipo, preview modal, baixar, excluir) e entrada “Biblioteca” na sidebar | `FRONT/src/features/library/*` | Itens aparecem após gerar; exclusão remove da lista |
| F1-10 | Componentes UI novos + ajustes de tokens: `SegmentedControl`, `AspectRatioPicker`, `ModelCard`, `MediaSlot` (drop/click/colar), `PromptBox`, `ProgressPanel`, `TakeCard`, `EmptyState` | `FRONT/src/components/ui/*` | Componentes reutilizáveis, acessíveis (teclado/foco/labels) |
| F1-11 | Testes: catálogo (YAML, plan, modos, clamp), JsonDatabase, MockProvider (SVG/MP4/cancelamento), integração HTTP (geração imagem/vídeo, i2v com upload + Range, validação de mídia, cota, cancelamento na fila e em execução, idempotência, exclusão, `/files` traversal, jobs/engine); smoke manual da UI | `API/tests/**` | `npm test` verde; roteiro manual do gerador aprovado |

**Critério de pronto da fase:** em `ENGINE_MODE=mock`, um usuário logado gera uma imagem e um vídeo de 5 s passando pelos 5 passos, com referência opcional, vê progresso/etapa/ETA ao vivo, cancela outro take no meio, baixa o resultado, repete com a mesma seed e encontra tudo na Biblioteca — tudo marcado “Simulado”.

**Demo script (para validar a fase):** abrir o app (cai em `/generate`, sem login) → Imagem (16:9, mock-image, prompt) → gerar → ver progresso → player → “Usar como referência” → Vídeo (i2v, mock-video, 16:9, 5 s, imagem de referência, prompt) → gerar → progresso com etapas → baixar → Biblioteca.

---

### Fase 2 — Projetos com garantia de contexto em mock (4–6 dias) — **Implementada em `dev`**

**Objetivo:** o fluxo de aprovação por hash (o diferencial) funcionando ponta a ponta em mock, **sem canvas na jornada**.

> **Entrega:** `API/src/modules/projects/*` (`projectRepo/Service/Controller/Router`, `projectGates`, `projectWorkflow`, `projectRunner`), `API/src/providers/engine/projectMock.ts`, endpoints em `ARQUITETURA.md` §10.2 + `POST /generations/:generationId/save-to-project` + `GET /engine/default-workflow`; `FRONT/src/features/projects/*` (`ProjectsPage`, `ProjectWorkspacePage`, `ContextVaultTab`, `ScenesTab`, `ApprovalsTab`, `ProjectJobsTab`) e `SaveToProjectDialog` no `TakeCard`. Testes: `API/tests/unit/{projectHash,projectWorkflow,projectMock}.test.ts`, `API/tests/integration/projects.test.ts`; FRONT `utils/project.test.ts`. 45 testes API + 17 FRONT verdes; smoke real na API (projeto até `completed` com `final.mp4` e `Range` 206).

| ID | Tarefa | Aceite |
|---|---|---|
| F2-01 | CRUD de projetos, contexto, formato; cenas (adicionar/editar/excluir/reordenar); hashes de gates e validação de pré-condições (`ARQUITETURA.md` §7, §10.4) | Editar cena após aprovação invalida gates a jusante (teste) |
| F2-02 | `EngineService` percorrendo o grafo padrão (input → llm → gate → image → gate → video → redraw → qa → post → compose → gate → output), idempotente, para em gate com `waitingApproval`; rerun de cena (`keyframe`/`render`) | Rodar 3× com aprovações no meio chega a `completed`; rodar de novo não refaz o que está satisfeito |
| F2-03 | Providers mock de projeto: LLM mock (storyboard determinístico), keyframe SVG, movimento/redesenho/QA/pós, compose ffmpeg; `FFMPEG_UNAVAILABLE` correto | Pipeline mock gera `final.mp4` com duração/resolução/fps do projeto |
| F2-04 | FRONT: `/projects` (grid de cards), `/projects/:id` com abas **Contexto · Cenas · Aprovações · Jobs** e cabeçalho com status + botão contextual (“Executar fluxo” / “Aguardando aprovação”) + stepper de etapas | Nenhuma menção a canvas/nós na navegação padrão |
| F2-05 | Aba Cenas: cards com miniatura/player, edição inline, ações “Gerar keyframe”/“Renderizar cena” abrindo um **mini-formulário reutilizado** do gerador (modelo do catálogo, prompt pré-preenchido pelo contexto), chips de status e QA | Usuário edita cena, gera keyframe e vê status mudar |
| F2-06 | Aba Aprovações: 3 cards (Roteiro, Keyframes, Corte final) com estados pendente/aprovado/invalidado/bloqueado/rejeitado, hash curto copiável, motivo de rejeição, confirmação explicando consequência | Aprovar/rejeitar/invalidar funcionam pela UI; hash visível |
| F2-07 | Aba Jobs + página `/jobs` global com filtros, logs em mono, cancelar; polling 2 s com job ativo | Job de geração e de projeto aparecem juntos na fila |
| F2-08 | Testes de integração mock e2e (hash, gates, lock 409, escopo por `userId`, fluxo completo até `completed`) | `npm test` verde; checklist de `REGRAS_DE_NEGOCIO.md` §12 atendido |
| F2-09 | “Salvar no projeto” a partir de um take (`POST /generations/:generationId/save-to-project`): `SaveToProjectDialog` no `TakeCard` (escolher projeto, cena e destino keyframe/clipe/referência; `replace` quando ocupado), cria asset de projeto apontando para o mesmo arquivo, preenche a cena/referência, marca `generation.projectId` e invalida gates a jusante por hash; valida projeto/cena existentes e `CONFLICT` (destino ocupado sem `replace`) | Take vira keyframe/clipe/referência de cena; aprovação é invalidada corretamente; asset inexistente → 404 |

**Critério de pronto da fase:** cumprir os critérios de aceite do MVP (atualizados em `REGRAS_DE_NEGOCIO.md` §12) usando mock + ffmpeg, com takes avulsos e projetos convivendo.

---

### Fase 3 — Motor próprio: Hub de Modelos + runtime local, LLM, QA e áudio (3A/3C/3D **Implementadas em `dev`**; 3B a seguir)

**Objetivo:** gerar de verdade na GPU do cliente com o **mesmo** fluxo e a mesma UI (`ENGINE_MODE=local`), **sem ComfyUI**: os pesos são baixados pela própria API (repositório público) e executados pelo nosso runtime Python filho.

**Fase 3A — Hub de Modelos + runtime local de imagem (implementada)**

| ID | Tarefa | Arquivos | Aceite |
|---|---|---|---|
| F3A-01 | Hub de modelos: `GET /hub/models`, `POST /hub/models/:id/install` (job `model_install` com lock `model:<id>`), `DELETE /hub/models/:id`; lista com `installed/missingFiles/sizeBytes/localPath/activeJob/lastJob` | `src/modules/hub/*`, `defaultRouter.ts` | UI lista modelos, instala e remove; duplicado → 409 |
| F3A-02 | Downloader: stream HTTPS direto de `<base>/<repo>/resolve/<rev>/<path>` (espelho opcional), `.part` + `Range` (retomada), `200`/`416`, HEAD prévio de tamanho, progresso por bytes, sha256/tamanho, rename atômico, cancelamento mantendo `.part`, erros `HUB_UNREACHABLE`/`MODEL_DOWNLOAD_FAILED`/`MODEL_FILE_HASH_MISMATCH` | `src/modules/hub/installRunner.ts` | Teste com hub HTTP fake cobre tudo; instalação real de 2,1 GB concluída |
| F3A-03 | Catálogo real: schema ganha `install` + `runtime`; `provider: mock|local`; `getModelAvailability` (local exige arquivos instalados → `MISSING_WEIGHTS`; só-mock vira fallback “Simulado” no modo local); `catalog:lint` valida rota local; modelo `dreamshaper-8` (SD 1.5 fp16, 13 arquivos, `eta` por benchmark) | `src/catalog/*`, `catalog/models/dreamshaper-8.yaml`, `scripts/lint-catalog.ts` | Modelo aparece indisponível sem pesos e disponível após instalar |
| F3A-04 | Runtime local (Python): `runtime/estudio_runtime.py` — diffusers 0.31/transformers 4.46 isolados em `runtime/pylibs` (`scripts/setup_runtime.ps1`), torch-directml → CPU, `from_pretrained(local_files_only=True, variant=fp16)`, DPMSolver++ karras, progresso por passo (`callback_on_step_end`), PNG em `outputDir`; t2i e i2i (`strength`) | `runtime/estudio_runtime.py`, `scripts/setup_runtime.ps1`, `.env(.example)` | Gera imagem real na RX 580 (DirectML fp16) sem internet |
| F3A-05 | `LocalProvider` (Node): monta `runtime-job.json`, `spawn(RUNTIME_PYTHON, ['-u', script, job])`, `PYTHONPATH` com `RUNTIME_LIBS_DIR`, lê stdout JSON por linha (progress/log/result/error), mapeia progresso/etapa, valida saída em `workDir`, timeout (`PROVIDER_TIMEOUT`), cancelamento por kill, erros (`ENGINE_UNAVAILABLE`, `VRAM_INSUFFICIENT`); worker escolhe provider pelo `generation.provider`; job `model_install` no worker; recuperação de órfãos no boot | `src/providers/engine/local.ts`, `index.ts`, `generationRunner.ts`, `modules/jobs/worker.ts` | Take real `done` com `meta.mock=false`/`provider=local`; falha e cancelamento cobertos por teste com runtime fake |
| F3A-06 | UI Motor: card “Runtime local” (Python, dispositivo, orçamento de VRAM, contexto, plano de memória), card “Hub e LLM/QA”, componente **Hub de modelos** (instalar/retomar/cancelar/remover com progresso, ETA, erros, retomada) e checklist “Como habilitar um modelo real (sem ComfyUI)”; `EngineBadge`/Dashboard refletem “Runtime local” | `FRONT/src/features/engine/*`, `types/hub.ts`, `services/hubApi.ts` | Usuário instala o modelo e vê o progresso pela UI |
| F3A-07 | **Memória estilo LM Studio + quantização + contexto em arquivo:** planejador no runtime (`build_plan`) com orçamento de VRAM (`RUNTIME_GPU_VRAM_GB`), RAM disponível e `contextTokens` (`RUNTIME_CONTEXT_TOKENS`); tiers `gpu_full` → `gpu_partial` (TE+UNet na GPU, VAE na CPU fp32, `override_execution_device`) → `ram` (CPU); `gpu_blocks` só forçado (experimental); quantização weight-only 16/8/4/2/1 bits (`runtime/estudio_quant.py`, grupo 64) escolhida pelo automático (16/8 primeiro, depois 4/2/1) ou pelo parâmetro `quantization` do catálogo; fallback automático entre planos em falha de memória; `error INSUFFICIENT_MEMORY` → `VRAM_INSUFFICIENT` só quando nada couber; **contexto em arquivo** JSONL (`storage/context/takes|projects`, `modules/context/contextStore.ts`) com snapshot do Cofre de Contexto + take, idempotente em retry | `runtime/estudio_runtime.py`, `runtime/estudio_quant.py`, `src/modules/context/contextStore.ts`, `src/providers/engine/local.ts`, `generationRunner.ts`, `catalog/models/dreamshaper-8.yaml`, `engineService.ts`, FRONT (`PromptStep`/`GenerateWizard`/`EnginePage`) | RX 580: 16 bits = 8 bits em qualidade (8 bits ~38 s vs 28 s, 4 passos); 4/2/1 bits funcionam e são rotulados experimentais (4 degrada; 2/1 = ruído); `gpu_partial` e `ram` validados; contexto JSONL lido pelo runtime e gravado por take/projeto; testes 61 API (`runtimeMemoryPlan`, `contextStore`, `hubRuntime`) e 17 FRONT |

**Fase 3C — Explorador de modelos compatíveis + modelos carregados estilo LM Studio (implementada)**

| ID | Tarefa | Arquivos | Aceite |
|---|---|---|---|
| F3C-01 | **Explorador**: schema ganha `recommended`, `specialties[]`, `recommendation`, `speed`; `/hub/models` devolve esses campos + `modes`, `pipeline`, `pipelineSupported`, `loaded`; curadoria de 5 modelos de imagem (DreamShaper 8, SD 1.5 base, DreamShaper 8 LCM, SD-Turbo, Realistic Vision 5.1) + narrador Piper; UI com filtros (Todos/Recomendados/Imagem/Áudio/Instalados), cartões com especialidades, peso, licença, VRAM ou “CPU — sem VRAM”, como roda, recomendação e origem; modelos de pipeline não suportado aparecem “Em breve” e não instalam | `src/catalog/*`, `catalog/models/*.yaml`, `modules/hub/hubService.ts`, `FRONT/src/features/engine/components/ModelHub.tsx` | Hub lista os modelos compatíveis com especialidades/peso/recomendação e instala só os suportados |
| F3C-02 | **Runtime servidor** (`estudio_runtime.py --serve`): comandos `load/generate/unload/unload_all/ping/shutdown` por linha JSON, pipelines residentes, scheduler por pipeline (`sd15` DPM++, `sd15-lcm` LCM, `sd-turbo` Euler Ancestral), fallback de planos no load com reserva de memória de outros modelos carregados | `runtime/estudio_runtime.py` | Servidor responde aos comandos e mantém modelos carregados entre gerações |
| F3C-03 | **RuntimePool** (Node): processo por modelo carregado, fila interna, reaproveitamento por `modelId+opções`, reserva de VRAM/RAM entre modelos, `RUNTIME_MEMORY_FULL`, recarga ao trocar bits/contexto, geração sob demanda com `meta.reusedLoadedModel`, cancelamento/timeout mata o processo e descarrega, descarregamento por ociosidade (`RUNTIME_IDLE_UNLOAD_MS`), `shutdownSync()` no shutdown da API | `src/providers/engine/runtimePool.ts`, `local.ts`, `env.ts`, `server.ts` | Testes com runtime fake `--serve` cobrindo load/reuso/multi-modelo/budget/recarga/unload/cancelamento; validado real com DreamShaper 8 (load 8 bits 18,1 s; take reutilizando; unload) |
| F3C-04 | **API/UI de modelos carregados**: `GET /runtime/models`, `POST /runtime/models/:id/load` (`quantization`, `contextTokens`), `POST /runtime/models/:id/unload`, `POST /runtime/models/unload-all`; card “Modelos carregados” no Motor (tier, bits, tokens, estimativas, Ejetar/Ejetar todos); modal “Carregar…” no Explorador com bits (auto/16/8/4/2/1 com avisos) e contexto (tokens) | `src/modules/runtime/*`, `defaultRouter.ts`, `FRONT/src/features/engine/components/ModelRuntimePanel.tsx`, `ModelHub.tsx`, `services/runtimeApi.ts`, `types/runtime.ts` | Usuário carrega com opções, vê modelos carregados, recarrega com outros bits e ejeta |

**Fase 3D — Geração de narração (áudio TTS local com Piper) (implementada)**

| ID | Tarefa | Arquivos | Aceite |
|---|---|---|---|
| F3D-01 | **Runtime de áudio** `runtime/estudio_audio.py`: Piper ONNX em CPU (`piper-tts 1.9.3` + `onnxruntime` do interpretador; `setup_runtime.ps1` instala piper/pathvalidate), 5 vozes (`voices/<voz>.onnx`), 8 emoções por prosódia com intensidade, velocidade, tom em semitons (reamostragem com compensação de duração), volume em dB, pausa entre frases/parágrafos, texto em trechos com progresso, WAV 22 kHz mono; erros `VALIDATION_ERROR`/`MODEL_UNAVAILABLE`/`ENGINE_UNAVAILABLE` | `runtime/estudio_audio.py`, `scripts/setup_runtime.ps1`, `catalog/models/piper-pt-br.yaml`, `catalog/models/mock-audio.yaml` | Piper instalado pelo Hub (`dest` voices/*.onnx), narração real na RX 580/CPU com voz/emoção/prosódia aplicadas e WAV válido |
| F3D-02 | **Plataforma áudio**: `GenerationKind`/`modelKind`/mídia `audio`, modo `t2a`, asset `take_audio` (`mediaKind: audio`), `LocalProvider` (kind audio → runtime de áudio via runner JSON-por-linha), `MockProvider` (WAV de bipes simulado), filtro `type=audio` na biblioteca, `eta` com `textChars` no plan, rota `/runtime/models/:id/load` rejeita áudio com mensagem clara | `enums/*`, `catalog/plan.ts`, `providers/engine/local.ts`, `mock.ts`, `generationRunner.ts`, `generationService.ts`, `assets/*`, `catalogService.ts`, `catalogController.ts` | `POST /generations {kind:'audio'}` conclui com `take_audio` WAV (mock e local), prompt obrigatório com mensagem de narração, `audio.test.ts` e `fake_audio_runtime.py` |
| F3D-03 | **UI de narração**: passo 1 do Gerador com “Áudio (narração)”; passos 2/4 viram notas; passo 5 “Texto da narração” + controles “Voz e emoção” (voz, emoção, intensidade, velocidade) e “Avançado (tom, volume e pausas)”; rascunho persiste `audioParams` com migração; TakeCard com player `<audio>` e metadados (duração/voz/emoção/velocidade), sem seed/salvar em projeto; Biblioteca com filtro “Áudios” e player; Dashboard com card “Nova narração” | `FRONT/src/features/generate/components/{PromptStep,AudioControls,GenerateWizard,GenerateSummary,TakeCard,TakesPanel}.tsx`, `stores/generationDraftStore.ts`, `utils/audio.ts`, `features/library/pages/LibraryPage.tsx`, `features/dashboard/pages/DashboardPage.tsx` | Usuário escolhe voz/emoção/prosódia, gera narração real, ouve no take e na biblioteca; `audio.test.ts` (21 testes FRONT) |
| F3D-04 | **Docs e testes**: ARQUITETURA §9.2–9.3.3, REGRAS RN-080..RN-085, DESIGN (Gerador áudio + Motor explorador/carregados), plano, README; testes API 67 (pool `runtimePool.test.ts`, áudio `audio.test.ts`, catálogo/plan) e FRONT 21 | `docs/*`, `README.md`, `tests/*` | `npm test`, typecheck, build e `catalog:lint` verdes |

**Fase 3E — Vídeo real, segunda voz (Kokoro), LLM/QA local e duração ajustável (implementada em `dev`)**

| ID | Tarefa | Arquivos | Aceite |
|---|---|---|---|
| F3E-01 | **Vídeo real (AnimateDiff-Lightning):** `install` com `repo`/`revision` por arquivo (motion adapter do ByteDance), `runtime.pipeline: animatediff` + `nativeMaxSide: 512`, `kind video` habilitado no pool/runtime; `load_animatediff` (MotionAdapter + AnimateDiffPipeline + EulerDiscreteScheduler), `install_chunked_sdpa` (DirectML sem flash), tiers só `gpu_full`; geração MP4 via ffmpeg (`ESTUDIO_FFMPEG`), `video_segment_plan`/`merge_segment_frames` (2–10 s em trechos de 16 quadros com cross-dissolve), `durationSec` 2–10 (default 4), `eta` por trechos | `runtime/estudio_runtime.py`, `catalog/models/animatediff-lightning.yaml`, `src/catalog/{schema,plan}.ts`, `src/modules/hub/installRunner.ts`, `src/providers/engine/{local,runtimePool}.ts`, `src/modules/runtime/runtimeService.ts`, FRONT `ModelHub` | 2 s (16 quadros) e 5 s (40 quadros, 3 trechos, `overlaps [4,4]`) `done` na RX 580; ffprobe 854×480, 8 fps, 5,0 s; take reutilizando o modelo carregado; slider de duração 2–10 s funcional — testes 77 API |
| F3E-02 | **Kokoro-82M (voz feminina):** `catalog/models/kokoro-pt-br.yaml`, ramo `kokoro` em `runtime/estudio_audio.py` (npz de vozes, 24 kHz, prosódia com speed/reamostragem), `LocalProvider.runAudio` aceita piper/kokoro, `AUDIO_LOCAL_PIPELINES` += kokoro, `setup_runtime.ps1` instala kokoro-onnx + espeakng-loader + phonemizer | `runtime/estudio_audio.py`, `catalog/models/kokoro-pt-br.yaml`, `src/providers/engine/local.ts`, `src/catalog/plan.ts`, `scripts/setup_runtime.ps1` | Hub instala `kokoro-pt-br` (327 MB); narrações reais `pf_dora`/alegre e `pm_alex`/suspense `done` com `engine=kokoro` |
| F3E-03 | **LLM local (roteiro e QA):** `kind: text` + pipeline `llm`, `catalog/models/qwen2.5-0.5b-instruct.yaml`, `runtime/estudio_llm.py` (transformers CPU, progresso por tokens, contexto em arquivo), `providers/llm/{localLlm,structured}.ts`, `ensureProjectContextFile`, integração no `projectRunner` (storyboard/QA com 1 retry e QA objetivo + LLM), `LLM_MODEL` default `qwen2.5-0.5b-instruct` | `runtime/estudio_llm.py`, `providers/llm/*`, `modules/context/contextStore.ts`, `modules/projects/projectRunner.ts`, `config/env.ts`, `helpers/paths.ts`, `modules/engine/engineService.ts` | Projeto real (Qwen2.5 0.5B CPU): roteiro → aprovação → keyframes → aprovação → render/QA (passed 0.95) → `final` → `completed`; testes `llmLocal.test.ts` e `llmStructured.test.ts` |
| F3E-04 | **Duração de vídeo ajustável (correção):** `durationSec` 2–10 s (default 4) no modelo real; runtime divide em trechos e preserva a duração exata; progresso mostra “trecho i/n”; `eta` por trechos | `estudio_runtime.py`, `animatediff-lightning.yaml`, `tests/unit/runtimeMemoryPlan.test.ts` | 5 s gera exatamente 40 quadros/5,0 s (antes ficava travado em 2 s) |

**Fase 3F — Referências com visão local, Editor com timeline e recursos estilo Maestro (implementada em `dev`)**

| ID | Tarefa | Arquivos | Aceite |
|---|---|---|---|
| F3F-01 | **VLM local para referências:** `kind: vision` + pipeline `vlm`, `catalog/models/smolvlm-256m-instruct.yaml` (11 arquivos, ~513 MB, Apache-2.0), `runtime/estudio_vlm.py` (1 processo por análise, processador 512 px sem splitting, `repetition_penalty=1.1`, limpeza de repetições), `providers/vision/localVlm.ts` (`runLocalVlm`/`resolveLocalVlmModel`, `VLM_UNAVAILABLE` acionável), `modules/references` (`linkMeta.ts` com anti-SSRF + oEmbed YouTube + primeiro parágrafo; `referenceService.ts` com cache em `asset.meta.analysis`/`link_references`, quadros de vídeo via ffmpeg, links com fallback `metadata`), upload de imagem/vídeo/áudio por assinatura mágica com limite por tipo (`UPLOAD_MAX_VIDEO_MB=120`), `POST /references/analyze`, `GET /references`, `DELETE /references/:referenceId`, `references[]` no `POST /generations` (anexa “Reference details” respeitando `maxChars`, avisos, dedupe) | `runtime/estudio_vlm.py`, `catalog/models/smolvlm-256m-instruct.yaml`, `src/providers/vision/localVlm.ts`, `src/modules/references/*`, `src/helpers/upload.ts`, `src/modules/assets/*`, `src/modules/generations/generationService.ts`, `src/catalog/{schema,plan}.ts`, `src/config/env.ts`, `src/modules/engine/engineService.ts`, `src/modules/runtime/runtimeService.ts`, FRONT `ReferenceBag.tsx`, `ReferenceStep.tsx`, `GenerateWizard.tsx`, `ModelHub.tsx`, `stores/generationDraftStore.ts` | Instalar SmolVLM pelo Hub e analisar imagem/vídeo/link no Gerador; VLM ausente em link → metadados+aviso; link privado bloqueado; testes `references.test.ts` + `fake_vlm_runtime.py`; real: imagem ~9–16,6 s, vídeo 3 quadros ~15,6 s, YouTube 11,5 s, Wikipédia 11,9 s |
| F3F-02 | **Chaves de API opcionais:** cofre local mascarado (`storage/secrets.json`, 0o600, nunca devolve a chave), 9 provedores (Hugging Face, OpenRouter, OpenAI, Anthropic, Google, MiniMax, Stability, ElevenLabs, Replicate), `GET/PUT/DELETE /settings/api-keys`, token HF só em `*.huggingface.co` no Hub (HEAD/GET), página `/settings` no FRONT | `src/modules/settings/*`, `src/modules/hub/installRunner.ts`, FRONT `SettingsPage.tsx`, `settingsApi.ts`, `types/settings.ts`, rota/nav | Teste `settingsLlmPresets.test.ts` (mascarado, nunca em texto claro, header só HF, 400/404) + página de Configurações |
| F3F-03 | **Melhorar prompt + Receitas + Auto-Tune:** `POST /llm/enhance` (LLM local → nuvem só com chave → template), `modules/presets` (CRUD), `GET /engine/autotune` por VRAM/RAM/CPU; FRONT: botão “Melhorar prompt” no passo 5, `RecipeBar` no topo do Gerador, `AutotuneCard` no Motor com “Aplicar no Gerador” | `src/modules/llm/*`, `src/modules/presets/*`, `src/modules/engine/engineService.ts`, FRONT `PromptStep.tsx`, `GenerateWizard.tsx`, `RecipeBar.tsx`, `AutotuneCard.tsx`, `EnginePage.tsx`, serviços/tipos | Testes de template/validação, modo local (fake), presets e autotune; FRONT typecheck/build verdes |
| F3F-04 | **Editor com timeline multi-faixa:** `modules/editor` (`editorService` com validação trilha↔tipo↔asset, `editorComposer.ts` ffmpeg filter_complex com overlay + drawtext + atempo/volume/adelay/amix/alimiter, `editorRunner.ts` job `editor_export` → asset `export`), rotas `/editor`, FRONT `EditorPage` e `EditorWorkspacePage` (biblioteca lateral, timeline com 3 trilhas, inspetor, exportação/preview/download) | `src/types/editor.ts`, `src/modules/editor/*`, `src/modules/jobs/worker.ts`, `src/enums/asset.ts`, FRONT `features/editor/pages/*`, `editorApi.ts`, `types/editor.ts`, rotas/nav | Teste `editor.test.ts`: CRUD/validações + exportação real (854×480, 24 fps, 2 s, MP4 H.264/AAC com texto e áudio); validação real na RX 580: timeline 3,5 s (AnimateDiff + PNG + título + narração Kokoro) exportada em 0,4 s (h264 854×480 24 fps + aac 44,1 kHz) |
| F3F-05 | **Modo Diretor + biblioteca global de personagens:** `autoApprove` no `runSchema`/job de workflow e aprovação automática de gates prontos no `projectRunner` (`approvedBy: director`), botão “Modo Diretor” no workspace do projeto; `modules/characters` (CRUD, validação de `refAssetIds`) e importar/salvar personagens no Cofre de Contexto | `src/modules/projects/{projectService,projectRunner}.ts`, `src/modules/characters/*`, `src/defaultRouter.ts`, FRONT `ProjectWorkspacePage.tsx`, `ContextVaultTab.tsx`, `characterApi.ts`, `types/character.ts` | Testes `director.test.ts` (autoApprove → completed com 3 gates aprovados por director; sem flag pausa no roteiro) e `characters.test.ts` (CRUD/validação); API 91 testes, FRONT 21 testes, builds e `catalog:lint` verdes (13 modelos) |

**Fase 3G — Editor 2.0 e ferramentas de mídia (implementada em `dev`)**

| ID | Tarefa | Arquivos | Aceite |
|---|---|---|---|
| F3G-01 | **Transições + arrastar na timeline:** `EditorClip.transition` (`none`/`fade`, default `none`; texto/áudio forçam `none`), composer aplica `format=rgba` + `fade` alpha 0,3 s antes do offset de início (sobreposto = cross-dissolve); `TrackRow` com Pointer Events + `setPointerCapture`, `touchAction: none`, posição local durante o arraste e PATCH único no `pointerup` (encaixe 0,25 s); inspetor com select “Transição” e selo `fade` no bloco | `src/types/editor.ts`, `src/modules/editor/{editorService,editorComposer}.ts`, FRONT `types/editor.ts`, `EditorWorkspacePage.tsx` | Teste `editor.test.ts` valida `transition` normalizada e exporta clipe com `fade` sobreposto; validação real na API: timeline com imagem em fade sobre vídeo exportada 3,2 s (854×480, H.264+AAC) |
| F3G-02 | **Frame → Gerador:** `POST /editor/:id/frame { clipId, timeSec? }` (imagem devolve o asset; vídeo extrai PNG via ffmpeg em `assets/local/editors/<id>/` como asset `reference` com `mode: editor_frame`); FRONT: botão “Frame → Gerador” no inspetor define `start_image` no rascunho e navega para `/generate` | `src/modules/editor/{editorService,editorController,editorRouter}.ts`, FRONT `services/editorApi.ts`, `EditorWorkspacePage.tsx` | Teste `editor.test.ts`: texto → 400, imagem → mesmo asset, vídeo real → PNG servido; validação real: frame em 0,8 s vira `Validação real - frame.png` |
| F3G-03 | **Upload de trilha/música/SFX no Editor:** botão “Enviar trilha / música / SFX” na aba Áudios (input áudio, `assetApi.upload`, limite `UPLOAD_MAX_VIDEO_MB`), invalidando a biblioteca lateral | FRONT `EditorWorkspacePage.tsx` | Áudio enviado aparece na lista e pode ser adicionado à trilha (trim/velocidade/volume) |
| F3G-04 | **Upscale 2×/4× (ffmpeg/lanczos):** `POST /assets/:id/upscale { factor: 2\|4 }` (202), job `asset_upscale` + `runAssetUpscaleJob` (probe de dimensões pelo `ffmpeg -i`, `scale=iw*f:ih*f:flags=lanczos`; imagem → PNG; vídeo → H.264 CRF 20 com áudio copy/AAC; asset `upscaled` com `meta.params.upscaleFactor/sourceAssetId`; lock `upscale:<assetId>`); enum `upscaled`; FRONT: botões 2×/4× na Biblioteca | `src/enums/{asset,job}.ts`, `src/modules/assets/{assetService,assetController,assetRouter,upscaleRunner}.ts`, `src/modules/jobs/worker.ts`, FRONT `services/assetApi.ts`, `library/pages/LibraryPage.tsx`, `types/job.ts`, `JobsPage.tsx`, `ProjectJobsTab.tsx` | Teste `upscale.test.ts`: validações (áudio/SVG/fator/inexistente) + imagem 160×90 → 320×180 (2×) e vídeo com AAC 160×90 → 640×360 (4×), arquivos servidos; validação real: PNG 512×288 → 1024×576; API 93 testes, FRONT 21 testes, typecheck/build/lint verdes |

**Fase 3H — Projetos com mídia real e narração TTS (implementada em `dev`)**

| ID | Tarefa | Arquivos | Aceite |
|---|---|---|---|
| F3H-01 | **Mídia real nos Projetos:** `pickProjectModel` (preferido do nó → padrões curados; só `ENGINE_MODE=local`), `generateRealKeyframe` (image/t2i, 512, 4–8 passos, 8 bits, seed da cena), `generateRealMotion` (animatediff/t2v, 2–10 s, 8 fps, 8 bits), integração nos nós `image`/`video` do `projectRunner` (assets `mock:false`, `provider:'local'`, `params.real:true`), `redraw`/`post` preservando `mock`/`provider`/`modelId` reais | `src/modules/projects/projectMedia.ts`, `src/modules/projects/projectRunner.ts` | `projectsReal.test.ts` (`ENGINE_MODE=local` + fakes de runtime): keyframe PNG e motion MP4 `mock=false`/`provider=local`; em `mock` os testes existentes seguem iguais |
| F3H-02 | **Evict no pool + correção da quantização:** `runWithPoolEvict` (em `RUNTIME_MEMORY_FULL`, `runtimePool.unloadAll()` + 1 nova tentativa); `QuantLinear.forward`/`QuantConv2d.forward` com parâmetro `input` (aceita `layer(input=x)` do AnimateDiff 8 bits) | `src/modules/projects/projectMedia.ts`, `runtime/estudio_quant.py` | Projeto real validado na RX 580 com DreamShaper 8 8 bits + AnimateDiff 8 bits sem `RUNTIME_MEMORY_FULL` nem `QuantLinear input=` |
| F3H-03 | **Narração TTS no vídeo final:** `generateRealNarration` (LocalProvider kind audio, Piper → Kokoro), `muxNarrationIntoVideo` (`ffmpeg concat` dos WAVs + mux AAC `[1:a]apad[a]` + `-shortest` + faststart), integração no nó `compose` com aviso em falha de TTS e fallback silencioso em mock; `post` padrão com `tts: true`; `final` com `params.narration/narrationModel/real` e `mock:false`/`provider:'ffmpeg'` quando há cena real | `src/modules/projects/{projectMedia,projectRunner}.ts`, `src/modules/projects/projectWorkflow.ts` | Teste `projectsReal.test.ts` verifica narração mixada (`params.narration=true`, `narrationModel='piper-pt-br'`); validação real (1 cena, 2 s, Modo Diretor): final 854×480 H.264 + AAC 44,1 kHz 2,0 s em 106 s, projeto `completed`; API 94 testes, build/lint verdes |

**Fase 3I — Rerun real por cena, legendas SRT e dividir clipe (implementada em `dev`)**

| ID | Tarefa | Arquivos | Aceite |
|---|---|---|---|
| F3I-01 | **Rerun por cena com mídia real:** `runSceneRerun` usa `pickProjectModel('image'/'video')` + `generateRealKeyframe`/`generateRealMotion` (nodeParams `{}` → 8 passos/8 bits), grava keyframe/motion/clip reais (`mock:false`, `provider:'local'`) e preserva mídia real em redraw/pós; fallback simulado quando não há modelo real | `src/modules/projects/projectRunner.ts`, `tests/integration/projectsReal.test.ts` | Teste cobre rerun `render` e `keyframe` reais; validação real na RX 580: rerun `render` em 99 s gera clipe 854×480 2 s `mock=false` |
| F3I-02 | **Legendas SRT no Editor:** `EditorProjectRecord.subtitles` (20k chars), `parseSrt` tolerante + drawtext multi-linha na base central no composer (`ComposeEditorResult.subtitles`, `meta.params.subtitles`), card “Legendas (SRT)” no workspace (textarea + “Enviar .srt” + contador + Salvar) | `src/types/editor.ts`, `src/modules/editor/{editorService,editorComposer,editorRunner}.ts`, FRONT `types/editor.ts`, `EditorWorkspacePage.tsx`, `utils/editor.ts` | `editorComposer.test.ts` (`parseSrt`), `editor.test.ts` (validação de tamanho + exportação real com `params.subtitles=2`); validação real: export 854×480 H.264+AAC 3,2 s com 2 legendas |
| F3I-03 | **Dividir clipe (tesoura):** util `splitClipInTwo` (trim deslocado pela velocidade; transição `none` à direita; mínimo 0,25 s) + botão “Dividir” no inspetor | FRONT `utils/editor.ts`, `utils/editor.test.ts`, `EditorWorkspacePage.tsx` | FRONT 25 testes (4 novos em `utils/editor.test.ts`), typecheck/build verdes; API 96 testes |

**Fase 3J — Transcrição automática (Whisper local) para legendas SRT (implementada em `dev`)**

| ID | Tarefa | Arquivos | Aceite |
|---|---|---|---|
| F3J-01 | **STT local (Whisper Base):** `kind: 'speech'` + pipeline `stt`, `catalog/models/whisper-base.yaml` (11 arquivos, ~290 MB, Apache-2.0), `runtime/estudio_stt.py` (WAV via wave + reamostragem numpy 16 kHz; outros formatos via ffmpeg; pipeline ASR transformers com `return_timestamps=True`; `build_srt`/`fmt_srt_time`), `providers/speech/localStt.ts` (`runLocalStt`/`resolveLocalSttModel`, `STT_UNAVAILABLE` acionável), suporte a `speech` no catálogo/plan/hub/runtime (não entra no pool; `etaHint` null; `autotune.speechModel`; `/engine/status.stt`), envs `RUNTIME_STT_SCRIPT`/`RUNTIME_STT_TIMEOUT_MS`/`STT_MODEL`, `UPLOAD`/doc | `runtime/estudio_stt.py`, `catalog/models/whisper-base.yaml`, `src/providers/speech/localStt.ts`, `src/catalog/{schema,plan}.ts`, `src/config/env.ts`, `src/helpers/paths.ts`, `src/modules/{hub/hubService,runtime/runtimeService,catalog/catalogService,engine/engineService}.ts`, `src/providers/engine/runtimePool.ts`, `src/exceptions/ApiError.ts`, `.env.example` | Catálogo com 14 modelos; teste de catálogo confirma `whisper-base` (`speech`/`stt`); validação real: Whisper Base carrega em CPU (~1 s) e transcreve narração Kokoro de 5,76 s em 7,7 s com SRT de 2 trechos em pt-BR |
| F3J-02 | **Endpoint + UI “Gerar do áudio (Whisper)”:** `EditorService.transcribeSubtitles` + `POST /editor/:id/subtitles/transcribe` (`clipId?`, `language?`, `save?`; salva em `project.subtitles`), botão no card Legendas do Editor, `editorApi.transcribeSubtitles`, ModelHub com filtro “Fala”/rótulo STT/nota, linhas de STT no Motor e no Auto-Tune | `src/modules/editor/{editorService,editorController,editorRouter}.ts`, FRONT `services/editorApi.ts`, `EditorWorkspacePage.tsx`, `ModelHub.tsx`, `EnginePage.tsx`, `AutotuneCard.tsx`, `types/{engine,hub,runtime}.ts` | Teste `editorStt.test.ts` + `fake_stt_runtime.py` (gera/salva SRT, `save:false`, clipes inválidos, `STT_UNAVAILABLE`, recusa no pool); FRONT typecheck/build verdes; API 97 testes |

**Fase 3K — Licença offline Ed25519, produção local (`SERVE_FRONT`) e instalador Windows (Fase 4 — implementada em `dev`)**

| ID | Tarefa | Arquivos | Aceite |
|---|---|---|---|
| F3K-01 | **Licença offline Ed25519:** `modules/license` (`verifyLicenseKey` puro com motivos format/signature/schema/machine/expired, `machineFingerprint`, `status/activate/remove`, `storage/license.json` 0o600, `DEFAULT_LICENSE_PUBLIC_KEY` + `LICENSE_PUBLIC_KEY`, `LICENSE_ENFORCEMENT=off|warn|strict` informativo), rotas `GET /license`, `POST /license/activate`, `DELETE /license`, código `LICENSE_INVALID`; scripts `scripts/license-keygen.mjs` e `scripts/license-sign.mjs` (`--holder/--plan/--days/--machine/--features/--out`) | `src/modules/license/*`, `src/defaultRouter.ts`, `src/config/env.ts`, `src/exceptions/ApiError.ts`, `scripts/license-{keygen,sign}.mjs`, `.env.example`, FRONT `LicenseCard.tsx`, `SettingsPage.tsx`, `licenseApi.ts`, `types/license.ts` | Testes `license.test.ts` (5 cenários com par gerado no teste: unlicensed, ativação pro vinculada + persistência + remoção, trial, erros por motivo, `verifyLicenseKey` com relógio injetado); validação real: `license-sign.mjs` emitiu chave `EL1…` e a API ativou/consultou/removeu (plano pro, 30 dias, máquina `D682-43E8-43BB-0FA5`) |
| F3K-02 | **Produção local em um só endereço:** `SERVE_FRONT` + `FRONT_DIST_DIR` em `app.ts` (static + fallback SPA em GET/HEAD fora de `/api` e `/files`; POST/outros e `/api`,`/files` seguem 404 JSON) | `src/app.ts`, `src/config/env.ts`, `.env.example`, `tests/integration/serveFront.test.ts` | Teste com `FRONT/dist` temporário (index, asset, fallback SPA, `/api` e `/files` 404 JSON, POST desconhecido 404 JSON, health ok) |
| F3K-03 | **Instalador Windows + guia:** `scripts/install.ps1` (UTF-8 BOM; Node 20+, npm install/build API+FRONT, setup_runtime.ps1 com `-SkipRuntime`, cria `.env` com `ENGINE_MODE=local`/`SERVE_FRONT=true`/`RUNTIME_PYTHON` sem sobrescrever existente, gera `Iniciar Estudio Local.bat`), `docs/INSTALACAO.md` (requisitos, rápido/manual, produção, backup/restauração, licença, atualização, troubleshooting) | `scripts/install.ps1`, `docs/INSTALACAO.md`, `README.md`, docs sincronizados | Sintaxe validada pelo parser do PowerShell; execução real com `-SkipRuntime -SkipBuild` (npm install API/FRONT ok e `.bat` criado). API 102 testes / FRONT 25 testes / build / lint verdes |

**Fase 3L — Upscale neural opcional de imagens com Real-ESRGAN ncnn (implementada em `dev`)**

| ID | Tarefa | Arquivos | Aceite |
|---|---|---|---|
| F3L-01 | **Motor de upscale configurável:** `engine` (`auto`/`lanczos`/`realesrgan`) no `POST /assets/:id/upscale`; `realesrgan.ts` (`getRealesrganInfo` valida exe + modelo `.param/.bin`; `runRealesrgan` com `-i/-o/-n/-s/-m`, timeout 600 s e cancelamento); `upscaleRunner` tenta Real-ESRGAN em imagens no modo auto, registra aviso e cai para lanczos se indisponível/falhar, respeita `realesrgan` explícito (erro claro sem exe/modelo e em vídeo); `meta.provider/modelId/params.engine/model` e `job.result.engine/model`; envs `REALESRGAN_EXE`/`REALESRGAN_MODELS_DIR`/`REALESRGAN_MODEL`; `/engine/status.upscaler` e linha no Motor (FFmpeg) | `src/modules/assets/{realesrgan.ts,upscaleRunner.ts,assetService.ts}`, `src/modules/engine/engineService.ts`, `src/config/env.ts`, `.env.example`, FRONT `types/engine.ts`, `EnginePage.tsx`, `LibraryPage.tsx` | Testes `upscale.test.ts`: validações de engine (inválido, `realesrgan` sem exe, `realesrgan` em vídeo), `getRealesrganInfo` com exe/modelos temporários; fallback lanczos segue validado (imagem 2× e vídeo 4× reais). Validação real na RX 580: imagem `512×288` → `1024×576` em 9,2 s com `realesrgan-x4plus` (`engine: realesrgan`, provider `realesrgan`); sem exe, fallback lanczos em 0,2 s. API 103 testes / FRONT 25 testes / build / lint verdes |

**Fase 3M — Modelos sem filtro (comunidade/18+), dimensões personalizadas de imagem e modelos grandes quantizados (SDXL) com alvo de 80% da VRAM (implementada em `dev`)**

| ID | Tarefa | Arquivos | Aceite |
|---|---|---|---|
| F3M-01 | **Modelos sem filtro (`unfiltered`):** campo `unfiltered` no schema/catálogo (`ModelSpec`, `HubModelView`), badge “Sem filtro · 18+” e filtro “Sem filtro (18+)” no Explorador, selo no Gerador (cards/lista/detalhes), aviso de uso responsável; catálogo ganha `josiefied-qwen2.5-0.5b-abliterated` (LLM Apache-2.0 ~1,26 GB) e `majicmix-realistic-v7` (SD 1.5 fp16 ~2,2 GB, OpenRAIL-M) | `src/catalog/schema.ts`, `src/modules/hub/hubService.ts`, `catalog/models/{josiefied-qwen2.5-0.5b-abliterated,majicmix-realistic-v7}.yaml`, FRONT `types/{catalog,hub}.ts`, `ModelHub.tsx`, `ModelStep.tsx`, `GenerateWizard.tsx` | Teste de catálogo valida `unfiltered` dos modelos e ids (18); instalação real pelo Hub (abliterated 38 s/9 arquivos; majicmix 99 s/13 arquivos); LLM abliterated validado no runtime (carga 3,8 s, resposta em 4,8 s); majicmix gerou imagem real 512×768 em 44 s (8 passos, 16 bits, `mock=false`) |
| F3M-02 | **Dimensões personalizadas de imagem:** `width`/`height` em `params` (imagem, ambos obrigatórios, 64–2048, múltiplos de 8, avisos, precedência sobre proporção/qualidade; vídeo ignora com aviso); `resolveSize` e `planGeneration`; FRONT: checkbox + inputs + presets no `FormatStep`, `DraftFormat.width/height`, envio no plano/submit, sincronização de ajustes, resumo “W×H px” | `src/catalog/plan.ts`, FRONT `FormatStep.tsx`, `GenerateWizard.tsx`, `GenerateSummary.tsx`, `stores/generationDraftStore.ts`, `utils/imageDims.ts`, `utils/imageDims.test.ts`, `tests/unit/imageDimensions.test.ts` | Testes API (6 cenários) e FRONT (2 casos/4 asserções) verdes; validação real: `majicmix` com `width:512,height:768` (aspect 16:9) → PNG 512×768 em 44 s |
| F3M-03 | **Alvo de 80% da VRAM + pipeline SDXL + modelos grandes:** `RUNTIME_VRAM_TARGET_PERCENT` (padrão 80) aplicado em `vram_budget_bytes` e passado pelo Node (`ESTUDIO_VRAM_TARGET_PERCENT`); status/Motor/Auto-Tune mostram o alvo; `SUPPORTED_PIPELINES`/`IMAGE_LOCAL_PIPELINES` += `sdxl`; `load_sdxl_with_variants`, `load_sdxl_quantized` (componente por componente: UNet → quantiza → GPU; CLIP-L; OpenCLIP-bigG; depois VAE/tokenizers), quantização de `text_encoder` + `text_encoder_2`, scheduler SDXL (Euler/Euler-Ancestral trailing), VAE tiling/slicing, i2i SDXL recusado; catálogo: `sdxl-turbo` (~6,94 GB fp16, 18 arquivos, Community License) e `juggernaut-xl-v9` (~6,94 GB fp16, 18 arquivos, OpenRAIL-M, sem filtro) | `runtime/estudio_runtime.py`, `src/catalog/plan.ts`, `src/config/env.ts`, `src/providers/engine/{local,runtimePool}.ts`, `src/modules/{engine/engineService,runtime/runtimeService}.ts`, `.env.example`, `catalog/models/{sdxl-turbo,juggernaut-xl-v9}.yaml`, FRONT `types/engine.ts`, `EnginePage.tsx`, `AutotuneCard.tsx`, `ModelHub.tsx`, `tests/unit/runtimeMemoryPlan.test.ts`, `catalog.test.ts` | Testes: orçamento 80% (6,4 GB), mínimo 30%, 100% → 8 GB; SDXL 6,94 GB em 6,4 GiB → candidato `[8, gpu_full]` e 16 bits rejeitado; em 8 GiB → `[16, gpu_full]`; API 107 testes / FRONT 27 testes / lint 18 modelos / builds verdes; validação real: Hub instalou `sdxl-turbo` (18 arquivos, 172 s); 1º take 768×768 2 passos → plano GPU inteira 8 bits (alvo 80%), carga 109 s, geração 24 s, total 133 s, PNG 768×768 `mock=false`; 2º take 768×432 reutilizando o pool em 20 s |

**Fase 3B — próximos passos (restantes)**

| ID | Tarefa | Aceite |
|---|---|---|
| F3B-03 | Prévia durante a geração (decodificação parcial/VAE) e otimizações (resolução/etapas adaptativas); estender o RuntimePool ao projectRunner (hoje o projectRunner usa mocks de keyframe/vídeo) | Prévia aparece no `TakeCard` |
| F3B-04 | `doctor` do runtime: teste de `RUNTIME_PYTHON` (import torch/diffusers/piper/onnxruntime/kokoro/transformers), dispositivo detectado, VRAM/RAM medidas e sugestão de modelo + quantização por memória | Card no Motor mostra o diagnóstico ao vivo |
| F3B-06 | Vozes adicionais/clonagem de voz opcional (modelos zero-shot) com revisão de licença | Novo modelo de áudio no Explorador com benchmark e licença |
| F3B-07 | Explorar modelos de vídeo mais fortes que caibam em 8 GB (MiniMax H3 local exige NVIDIA/CUDA e 32 GB+ RAM — ver análise; candidatos futuros: destilados de Wan/LTX em GGUF/ONNX com suporte AMD) | Benchmark registrado antes de habilitar |

**Critério de pronto da Fase 3A (atingido):** na **RX 580 2048SP 8 GB**, instalar o DreamShaper 8 pelo Hub e gerar uma imagem t2i e uma i2i pelo Gerador Guiado com barra real por passo, `meta.mock=false` e tempo estimado coerente (t2i 512×512 8 passos ≈ 35 s no total); `Meta`/`eta` registrados no catálogo.

> **Fora do escopo:** ComfyUI, RunPod/GPU em nuvem, modelos hospedados pagos e auto-setup de pesos sem consentimento (o download é sempre explícito no Hub).

---

### Fase 4 — Licença, instalador e modo avançado (5–8 dias)

| ID | Tarefa | Aceite |
|---|---|---|
| F4-01 | Licença Ed25519 (payload + fingerprint + trial 7 dias), verificação offline com tolerância de 7 dias, middleware `LICENSE_REQUIRED`, tela “Licença” | Ativar, expirar, bloquear escrita após carência, trial com marca d’água |
| F4-02 | Servidor de licença + checkout Pix (PSP com webhook idempotente) + painel do titular (máquinas, troca até 2/ano) | Compra emite chave; webhook duplicado não emite duas |
| F4-03 | Instalador Windows: API build + FRONT build servido, ffmpeg, pasta de dados (`storage/db.json` — sem banco), `scripts/setup_runtime.ps1` (runtime Python + torch-directml, libs isoladas), atalho, `diagnostico.json`; documentação de instalação sem ComfyUI | Build em máquina limpa; `diagnostico.json` gerado |
| F4-04 | Canvas avançado opcional: `@xyflow/react` carregado só com `VITE_ADVANCED_WORKFLOW=true`; editor do grafo do projeto com validação (sem ciclos, 1 input/1 output) e aba “Fluxo” visível só então | Com flag desligada, nenhum código do canvas no bundle inicial (lazy chunk); flag ligada permite editar/salvar/restaurar |
| F4-05 | Aviso de renovação (30/7/1 dias) e exportação final (download do MP4) | Avisos exibidos; download funciona |

**Critério de pronto da fase:** instalação completa em máquina limpa de cliente piloto, ativação de trial e de licença paga, bloqueio offline testado, geração real funcionando.

---

### Fase 5 — Canais, polimento e expansão (4–8 dias)

| ID | Tarefa | Aceite |
|---|---|---|
| F5-01 | Biblioteca de personagens/produtos com referências (character sheet, fotos de produto) e templates de nicho (o “Salvar no projeto” a partir do take já entra na F2-09) | Personagens/produtos reutilizáveis entre projetos; templates aplicáveis |
| F5-02 | Legendas/narração (TTS Piper/Kokoro + Whisper), textos/logo compostos em pós via ffmpeg drawtext/overlay | Texto na tela renderizado com exatidão |
| F5-03 | Integração YouTube (OAuth do cliente) e agendamento; backup/restore local | Upload de teste em canal do próprio cliente |
| F5-04 | Auto-setup assistido do runtime (Python/torch-directml) e de modelos pelo Hub (checar VRAM estimada, baixar pesos escolhidos, validar hash) com `scripts/setup_local` | Script lista o que falta e instala com confirmação |
| F5-05 | Revisão de performance do front (bundle, lazy routes), acessibilidade e testes de UI | Lighthouse e checklist de `DESIGN.md` §11 |

---

## 7. Backlog priorizado (visão executiva)

| Prioridade | Itens |
|---|---|
| **P0 — MVP** | F0-01…F0-08; F1-01…F1-11; F2-01…F2-09 |
| **P0 — Produto real** | F3-01…F3-09; F4-01, F4-03, F4-05 |
| **P1** | F4-02 (licença/pagamento), F4-04 (canvas opcional), F5-01, F5-02, F3-08 |
| **P2** | F5-03, F5-04, F5-05, modelos opcionais (LTX, Wan 1.3B) |

Ordem de execução recomendada: **F0 → F1 → (validar demo com usuários internos) → F3-01..F3-05 (provar 1 imagem e 1 vídeo reais cedo, pois é o maior risco técnico) → F2 → F3-06..F3-09 → F4 → F5**. Se a GPU de referência estiver disponível, antecipar um spike de F3-02/F3-04 logo após a F1 para reduzir risco do catálogo real.

---

## 8. Testes e qualidade

### 8.1 Unitários (Vitest)
- **Catálogo:** parse de YAML válido/inválido; falha de um arquivo não derruba os outros; `plan.normalize` com clamp e warnings; cálculo de `eta`; seleção de rota por provider/modo.
- **Templates Comfy:** render sem `start_image` (t2v) e com `start_image` (i2v); `append` no negativo; `bypass` de LoRA; chaves desconhecidas geram warning; nó ausente gera erro claro.
- **Hash/gates:** canonicalJson estável; invalidação em cascata.
- **Workflow do projeto:** validação de grafo, ciclo, múltiplos inputs/outputs.
- **Progresso:** cálculo 0–90% com samplers (`progress`, `progress_state`, `execution_cached`), 90–100% no decode; fallback por ETA; nunca 100% sem asset.
- **Worker:** claim atômico, lock único, órfão, retry só em transitório, cancelamento entre etapas.
- **Providers mock:** SVG/MP4 corretos (skip se ffmpeg ausente); `FFMPEG_UNAVAILABLE` quando aplicável.

### 8.2 Integração (servidor HTTP real em porta efêmera, `DATA_FILE=:memory:`, storage temporário)
- **Sem login:** todas as rotas respondem sem token; `/` do FRONT abre em `/generate` (teste manual/build).
- **Gerador guiado mock (implementado):** `POST /generations` (imagem e i2v com upload) → `drainQueue()` → `GET /generations/:id` com `done`, `progress=100`, asset no storage, `/files` servido (SVG e MP4 com Range 206); `cancel` em `queued` e `running` → `cancelled` sem asset; idempotência; paginação; validações `MEDIA_REQUIRED`, `VALIDATION_ERROR`, `MODEL_NOT_FOUND`, `MODALITY_NOT_SUPPORTED`, `UNSUPPORTED_MEDIA`, `NOT_FOUND`; cota `QUEUE_LIMIT_REACHED`.
- **Upload (implementado):** PNG válido, MIME forjado → `UPLOAD_INVALID`, sem arquivo, listagem por tipo, exclusão remove arquivo; `/files` bloqueia path traversal.
- **Jobs/engine (implementado):** listagem, detalhe, cancelamento sincronizado com o take; `/engine/status` com catálogo/ffmpeg/fila.
- **Projetos/lock (Fase 2):** lock `409 PROJECT_LOCKED` em dois `run` simultâneos; escopo por `userId` nos repositories (documento com outro `userId` não aparece).
- **Projeto mock e2e:** criar → run (para no roteiro) → aprovar → run (keyframes; para) → aprovar → run (render + compose; para) → aprovar → run → `completed`; editar cena invalida; rejeitar com motivo; lock 409 em dois `run` simultâneos.
- **Comfy fake:** servidor HTTP+WS local simulando `/prompt`, `/history`, `/view`, `/upload/image`, `/object_info`, `/system_stats` e eventos de progresso; cobre sucesso, timeout, offline, template ausente.

### 8.3 Roteiro manual de aceite da UI (checklist)
- [ ] Fluxo de 5 passos completo no desktop (1440, 1280) e no mobile (390): sem rolagem horizontal, passos utilizáveis.
- [ ] Trocar o modelo ajusta formato com aviso claro; modelo indisponível mostra motivo e não pode ser selecionado.
- [ ] Referência por arrastar-soltar, clique e Ctrl+V; remover/trocar; erro de tipo/tamanho claro.
- [ ] Take na fila → rodando (%, etapa, ETA, prévia) → concluído (player) → baixar; cancelar no meio; repetir com mesma seed; variar seed.
- [ ] Recarregar a página no meio da geração mantém o take e o progresso (estado vem do servidor).
- [ ] Erro de rede/runtime local indisponível/modelo não instalado mostra mensagem acionável e botão de nova tentativa (ou link para o Hub no Motor).
- [ ] Selo “Simulado” visível em takes mock (lista, card e player).
- [ ] Nenhum texto de UI em inglês; nenhum `_id` exposto; hashes/seed em mono e copiáveis.
- [ ] `prefers-reduced-motion` reduz animações; foco visível em todos os controles.

### 8.4 Comandos de qualidade (raiz de cada app)
- `API/`: `npm run typecheck`, `npm run build`, `npm test`, `npm run catalog:lint`.
- `FRONT/`: `npm run typecheck`, `npm run build`, `npm test` (Vitest + Testing Library para componentes críticos: `GenerateWizard`, `TakeCard`).

---

## 9. Riscos específicos do plano e mitigação

| Risco | Probabilidade | Impacto | Mitigação |
|---|---|---|---|
| Modelo real não fechar na **RX 580 2048SP 8 GB** | Média | Alto | DreamShaper 8 SD 1.5 fp16 validado (512×512, 8 passos ≈ 35 s). Próximos modelos só entram após benchmark; `minVramGb` no catálogo; OOM vira `VRAM_INSUFFICIENT`; fallback fp32/CPU. |
| Stack diffusers/transformers incompatível com torch 2.4 + DirectML | Média | Médio | `runtime/pylibs` isolada e fixada (diffusers 0.31.0 + transformers 4.46.3 + hf_hub 0.26.2 + tokenizers 0.20.3 + accelerate 1.1.1 + safetensors 0.4.5) via `scripts/setup_runtime.ps1`; validação de import no script; `LocalProvider` só fala JSON por linha. |
| Download de modelo (2 GB) interrompido ou lento | Média | Médio | `.part` + `Range` (retomada), progresso por bytes, HEAD de tamanho, timeout de conexão/idle, espelho opcional, retry `HUB_UNREACHABLE`; nenhum uso da API de metadados do HF. |
| Progresso parecer “travado” em prompts longos | Média | Médio | Prévia via WS; ETA sempre visível; mensagens de etapa; barra baseada em steps desde o primeiro sampler |
| Catálogo virar “feature creep” (dezenas de modelos) | Alta | Médio | MVP real com 1 modelo de imagem + 1 de vídeo; cada novo modelo exige YAML + template + licença revisada + benchmark |
| Usuário não entender por que o modelo está indisponível | Média | Médio | `unavailableReason` em linguagem clara + link “Abrir Motor” com passos |
| Vídeo mock sem ffmpeg quebrar testes em CI | Média | Baixo | Testes detectam ffmpeg e fazem skip; `FFMPEG_UNAVAILABLE` testado com `FFMPEG_PATH` inválido |
| Escopo do projeto (gates/aprovações) atrasar o gerador | Média | Alto | F1 independente de projetos; F2 depois; ordem sugerida no §7 |
| Perda de foco por causa do canvas | Baixa | Médio | Canvas explicitamente Fase 4 e atrás de flag; nenhum código de `@xyflow/react` no bundle padrão |

---

## 10. Definição de pronto (DoD)

Uma tarefa só é considerada pronta quando:
1. Código segue as camadas e convenções de `ARQUITETURA.md` §4.1 (service não importa model; IDs públicos; respostas padrão; env via `env.ts`; imports com `.ts`).
2. Validação Zod no backend; erros com código de negócio e mensagem em PT-BR acionável.
3. Testes unitários/integração aplicáveis escritos e verdes; `typecheck` e `build` verdes nos dois apps.
4. UI com estados de carregando/erro/vazio; textos em PT-BR; acessibilidade básica (labels, foco, teclado).
5. Nenhum segredo/credencial no código ou nos docs; nenhum `_id` exposto; nenhuma chamada externa não prevista.
6. Documentação atualizada quando muda contrato (API, catálogo, env, regra).

**Critérios de aceite do MVP:** ver [`REGRAS_DE_NEGOCIO.md`](./REGRAS_DE_NEGOCIO.md) §12 — itens 1–7 (Gerador Guiado e takes), 8–16 (projetos e garantia de contexto) e 17–18 (transversal).

---

## 11. Sprints 0–2 — já implementados (estado atual do código)

O que foi entregue nas Fases 0, 1 e 2 do plano, com os ajustes desta instalação — JSON local, sem login, GPU de 8 GB (tudo na branch `dev` dos repositórios `ap1` e `front`):

1. `API/` base: `package.json`, `tsconfig*.json`, `.env.example`/`.env`, `src/config/env.ts` (Zod), `src/app.ts` (`createApp`), `src/server.ts`, `src/defaultRouter.ts`, `ApiError`, `apiResponse`, `errorMiddleware`, `LOCAL_USER_ID`, rate-limit, `/health`.
2. Persistência: `src/providers/jsonDb.ts` (`storage/db.json`, atômico, `:memory:` em testes) + repositories de `generations`, `assets`, `jobs`.
3. Catálogo como dados: `src/catalog/{schema,loader,plan}.ts` + `API/catalog/models/{mock-image,mock-video}.yaml` + `scripts/lint-catalog.ts`.
4. Módulos: `catalog` (`/catalog/models`, `/catalog/plan`), `assets` (upload validado por assinatura, biblioteca, `/files` com Range), `generations` (criar/listar/ver/cancelar/excluir, idempotência, cota), `jobs` (lista/detalhe/cancelar + worker embutido com claim FIFO, heartbeat, órfãos, retry), `engine` (`GenerationRunner`, `MockProvider` SVG/ffmpeg, `/engine/status`).
5. Testes: 26 testes na API (`unit/catalog`, `unit/jsonDb`, `unit/mockProvider`, `integration/generations`, `integration/assetsEngineJobs`) + 10 testes no FRONT (`format`, `mode`).
6. `FRONT/`: Vite + React 19 + Tailwind v4 (tokens do `DESIGN.md`), `DashboardLayout` sem login, páginas **Gerar** (wizard de 5 passos + Takes ao vivo), **Biblioteca**, **Dashboard**, **Fila de jobs**, **Motor**; `generationDraftStore` persistido; `apiClient` sem auth.
7. **Fase 2 entregue:** projetos + Cofre de Contexto + cenas (manual e roteiro mock) + gates por hash (Roteiro/Keyframes/Corte final com aprovar/rejeitar/invalidação em cascata) + workflow interno persistido/validado (ciclos, entradas/saídas) + `projectRunner` idempotente (roteiro → keyframes SVG → movimento MP4 → redesenho → QA → pós → montagem `final.mp4`, parando em gates com `waitingApproval`) + rerun por cena (`keyframe`/`render`) + “Salvar no projeto” a partir de take (`keyframe`/`clip`/`reference`, `replace`/`CONFLICT`, cópia do arquivo para `assets/local/projects/<projectId>/`, vínculo `generation.projectId`, invalidação por hash) + UI completa (`ProjectsPage`, `ProjectWorkspacePage` com stepper e abas Contexto/Cenas/Aprovações/Jobs, `SaveToProjectDialog`). Testes: 45 API (+19) e 17 FRONT (+7).

8. **Fase 3A entregue (sem ComfyUI):** **Hub de Modelos** (`/hub/models`, job `model_install` com download direto de repo público, `.part`+Range, tamanho/sha256, retomada, cancelamento, remoção) + **runtime local próprio** (`runtime/estudio_runtime.py` com torch/diffusers + DirectML/CPU; `LocalProvider` via `spawn` + JSON por linha; `scripts/setup_runtime.ps1`; libs isoladas em `runtime/pylibs`) + modelo real `dreamshaper-8` (SD 1.5 fp16, t2i/i2i) + fallback dos modelos “Simulado” no modo local + UI Motor/Hub. Validado na RX 580 2048SP 8 GB: DreamShaper instalado pelo Hub (2,13 GB) e gerando imagens reais (512×512, 8 passos ≈ 35 s total). **Memória estilo LM Studio (F3A-07):** carregamento GPU inteira → GPU parcial (VAE na CPU) → RAM/CPU conforme a memória disponível, quantização weight-only 16/8/4/2/1 bits (8 bits ≈ 16 bits em qualidade; 4/2/1 experimentais), fallback automático entre planos e `VRAM_INSUFFICIENT` só quando nada couber; **contexto em arquivo** JSONL em `storage/context/` (não em memória). Testes: 61 API (+16: plano de memória, contexto em arquivo, `NOMEM`→`VRAM_INSUFFICIENT`, quantização/contexto no job) e 17 FRONT.

**Próximo passo (Fase 3B):** pipeline de **vídeo real** no runtime próprio que caiba em 8 GB (ex.: AnimateDiff-Lightning sobre SD 1.5, com benchmark real antes de habilitar), **LLM** de roteiro e **QA** locais no mesmo runtime (sem serviços externos), prévias durante a geração e doctor do runtime no Motor.

**Decisões em aberto para a Fase 3 (com default no plano):**
- Modelo real de imagem inicial: SD 1.5 (mais leve) ou SDXL fp16/medvram — decidir após benchmark na RX 580 8 GB.
- Modelo real de vídeo: validar candidato de baixo VRAM (LTX destilado / Wan 1.3B quantizado) antes de habilitar; Wan 2.2 5B fica como referência para GPU ≥ 12 GB.
- `MAX_CONCURRENT_JOBS=1` mantido; canvas avançado só na Fase 4 atrás de flag.

---

## 12. Referências internas

- [`ARQUITETURA.md`](./ARQUITETURA.md) — stack, camadas, modelo de dados, API, providers, worker, segurança.
- [`DESIGN.md`](./DESIGN.md) — tokens, layout, telas (Gerador Guiado incluído), componentes, microcopy.
- [`REGRAS_DE_NEGOCIO.md`](./REGRAS_DE_NEGOCIO.md) — licença, planos, garantia de contexto, regras do gerador, LGPD, aceite.
- [`COMPARATIVO_OPEN_SOURCE.md`](./COMPARATIVO_OPEN_SOURCE.md) — Opsis, SwarmUI, InvokeAI, Fooocus, ComfyUI, Wan, LTX e o que adotamos.
- `../DOCUMENTACAO_VIDEOAPI.md` — estudo do concorrente (mecânicas reaproveitáveis e o que não copiar).
