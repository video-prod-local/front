# Comparativo de Projetos Open Source — o que aproveitar de cada um

> Objetivo: estudar produtos validados com código disponível que resolvem o mesmo problema (“gerar imagem/vídeo local com um formulário simples por cima de um motor de difusão”) e **combinar as melhores ideias** no Estúdio Local, sem copiar código incompatível com a nossa licença nem a complexidade visual do ComfyUI.
>
> Pesquisa feita em 29/12/2026 consultando READMEs, árvore de arquivos e trechos de código dos repositórios citados. Licenças e versões mudam: revisar antes de reutilizar qualquer trecho.
>
> **Decisão final do produto (Fase 3A):** **não conectamos ComfyUI** nem outro serviço em tempo de geração. O que foi adotado na prática: catálogo como dados (Opsis) e UX de formulário guiado + takes (Opsis/SwarmUI/InvokeAI/Fooocus), agora com **Hub de Modelos próprio** (download direto de repositórios públicos como o Hugging Face) e **runtime local próprio** (`API/runtime/estudio_runtime.py` com torch/diffusers + DirectML/CPU). As seções sobre ComfyUI/SwarmUI/Opsis abaixo permanecem como registro da pesquisa e das ideias avaliadas.

---

## 1. Critérios de comparação

| Critério | Por que importa |
|---|---|
| **Curva de aprendizado** | O usuário final não pode precisar entender nós, links, samplers ou VAEs para gerar o primeiro vídeo. |
| **Camada de catálogo** | Novos modelos entram sem alterar o código do app (idealmente: arquivo de dados + template do workflow). |
| **Integração com ComfyUI** | Motor mais maduro para GPU consumer (AMD via ROCm/DirectML e NVIDIA CUDA). Precisamos conversar por HTTP/WebSocket, sem embutir código GPL. |
| **Progresso e feedback** | Barra de progresso verdadeira, etapa atual, prévia e tempo estimado — sem “tela travada”. |
| **Referências (imagem inicial/final)** | É o que diferencia um gerador útil de um brinquedo de prompt. |
| **Consciência de hardware (VRAM)** | Evitar oferecer modelo que não cabe ou arquivo que falta; avisar antes de rodar. |
| **Fila e cancelamento** | Uma GPU, um job; fila FIFO visível; cancelar sem corromper. |
| **Mock sem GPU** | Desenvolver, testar e demonstrar sem depender de placa ou pesos baixados. |
| **Licença** | Não contaminar o produto proprietário com GPL; respeitar licenças de pesos e de código. |
| **Aderência à nossa stack** | React + Node/TypeScript (referência `../AUTOMATIZE`). Código Python/C# serve como **fonte de ideias**, não como dependência. |

---

## 2. Projetos analisados

### 2.1 ComfyUI (`Comfy-Org/ComfyUI`, GPL-3.0)

**O que é:** o motor/editor de nós mais usado hoje para difusão local (imagem, vídeo, áudio). Também expõe uma API HTTP e WebSocket completa.

**O que o código entrega (verificado em `server.py`):**
- Rotas de execução: `POST /prompt` (enfileira grafo no formato API), `GET /history/{prompt_id}`, `GET /history`, `GET /queue`, `POST /interrupt`, `GET /view`, `POST /upload/image`, `POST /upload/mask`.
- Introspecção: `GET /object_info` e `GET /object_info/{node_class}` (retorna inputs, opções de enum — ex.: arquivos de LoRA/checkpoint disponíveis — e saídas), `GET /system_stats` (VRAM/dispositivo), `GET /models/{folder}`, `GET /features`.
- Jobs recentes: `GET /api/jobs`, `GET /api/jobs/{job_id}`, `POST /api/jobs/{job_id}/cancel`.
- Eventos em tempo real: `GET /ws?clientId=...` — mensagens `execution_start`, `execution_cached`, `executing`, `progress` (value/max/node), `progress_state`, `executed`, `execution_error`, `execution_success`; além de prévias binárias enviadas durante o sampling (tipos `PREVIEW_IMAGE = 1` e `PREVIEW_IMAGE_WITH_METADATA = 4`).
- O formato **Workflow > Export (API)** é um JSON achatado `{ "nodeId": { class_type, inputs } }`, próprio para template. O “Save” comum é o formato do editor (não serve para a API).

**O que aproveitar:**
- Todo o protocolo de integração (`/prompt` → WS de progresso → `/history` → `/view`; upload via `/upload/image`; introspecção via `/object_info`).
- **Workflow em formato API** como template de modelo.
- Cancelamento via `/interrupt` e `/api/jobs/{id}/cancel`.
- `object_info` para validar se os nós e modelos necessários existem antes de rodar e para preencher listas de escolha (LoRA, checkpoints).

**O que não aproveitar:** a interface de nós como fluxo principal do usuário final; embutir código no nosso instalador (GPL-3.0) — integramos só via HTTP/WS, como processo separado instalado pelo cliente.

---

### 2.2 Opsis (`sanchezrobertodev/opsis`, Apache-2.0) — **a referência mais próxima do que queremos**

**O que é:** “estúdio de vídeo self-hosted no espírito do Higgsfield”. A promessa central é exatamente a nossa: *“você escolhe um modelo, ajusta alguns controles que importam e o take cai na biblioteca. Você nunca monta um grafo de nós.”* Modelos abertos rodam como workflows reais do ComfyUI na GPU do usuário (ou RunPod); modelos hospedados via chave de API. Stack: Python 3.12 / FastAPI / Postgres / worker `procrastinate` / Next.js 16. Licença Apache-2.0. Estrelas em 29/12/2026: 15 (projeto novo, mas com código, testes e documentação notavelmente maduros — código vale mais que popularidade aqui).

**Arquitetura (código verificado):**

| Peça | Arquivo de referência | Ideia |
|---|---|---|
| Modelo como dado | `registry/models/video/wan-2.2-5b.yaml`, `registry/models/image/flux-2-klein-4b.yaml` | Um YAML por modelo: id, nome, família/vendor, descrição, `output_type`, `status`, `license_tier`, tags, `prompt` (limite/dialeto/negativo), `aspect_ratios`, `duration {min,max,default}`, `parameters[]` (tipo, faixa, default, `group: basic \| advanced`, `ui: slider \| segmented \| aspect`), `modes[]` (t2v, i2v com mídia `start_image`), `routes[]` com endpoint do workflow, transforms, `eta`, `timeout_s`, exemplos e benchmark. |
| Workflow como template | `workflows/comfy/wan22_ti2v_5b.json` + `.map.yaml` | O grafo em formato API + um mapa YAML dizendo **quais inputs de quais nós** recebem prompt, negative, seed, steps, width, height, length, fps, `start_image`, `filename_prefix`, `lora`/`lora_strength`. Suporta `mode: append` (ex.: prompt negativo do usuário anexado ao negativo oficial do Wan), `optional:` (sem `start_image`, remove o nó loader e o link para o latent — o mesmo grafo vira text-to-video e image-to-video) e `bypass:` (sem LoRA, pula o loader e liga o modelo direto). `outputs:` lista os nós de salvamento e o tipo de saída. `pack:` nomeia o node pack necessário. |
| Renderização do template | `apps/server/src/studio/providers/comfy_workflows.py` | `render(values)` = deep copy do grafo + remove opcionais ausentes + injeta valores + avisos para chaves ignoradas. |
| Tradução de parâmetros | `apps/server/src/studio/registry/mapping.py` | `build_payload` + transforms nomeados (`seconds_to_frames`, `enum_map`, `suffix`, `scale`, `str`, `int`, `float`, `snap_up`, …). O modelo declara a transformação no YAML da rota (ex.: duração em segundos → `length` em frames com fps 24 e `+1`). |
| Schema do registro | `apps/server/src/studio/registry/schema.py` | Pydantic estrito (`extra="forbid"`) para `ModelSpec`, `Mode`, `Param` (enum/int/float/bool/seed/text/...), `Route`, `MediaRole`. Parâmetros têm `group: advanced`, `ui`, `visible_if`, `comfy_choices: "Node.input"` (enum preenchido pelo `/object_info` do ComfyUI — ex.: arquivos LoRA). |
| Provider ComfyUI | `apps/server/src/studio/providers/comfy_local.py` | Usa prefixo `/api` (comentário no código: “bare paths are deprecated in 0.50”); upload em `/upload/image`; checa disponibilidade via `/object_info` e VRAM (`min_vram_gb`); renderiza template; enfileira em `/prompt`; baixa de `/view`. |
| Progresso real | `apps/server/src/studio/providers/comfy_events.py` | Um listener WebSocket por ComfyUI (`/ws?clientId=opsis-...`). Identifica os nós “pesados” (samplers: têm `latent_image`; upscales: `upscale_model`), soma a fração de steps de cada um e mapeia para **90% da barra** (`SAMPLING_SHARE = 0.9`); decode/salvamento completam os 10% finais. Guarda a última prévia binária recebida. Antes de qualquer sampler reportar, o worker usa a **estimativa por ETA** do catálogo. |
| UI de criação | `apps/web/src/components/create/{CreateStudio,CreatePanel,ModelPicker,MediaSlots,QuickGenerate,ParamField}.tsx` | Página em duas colunas: formulário à esquerda, “takes” à direita; `ModelPicker` é um diálogo com busca, agrupado por onde roda (“neste computador — grátis”); slots de mídia com arrastar-soltar, colar (Ctrl+V), escolher da biblioteca e miniatura; `ParamField` renderiza o formulário a partir do schema (slider, segmented, aspect, seed) e esconde `advanced`; “Create” envia a geração e o take aparece imediatamente na coluna da direita com progresso e player inline. |
| Ciclo de vida | `apps/server/src/studio/worker/tasks/generation.py`, `domain/generations.py`, `api/sse.py` | Job `submit → poll → ingest` com retries transitórios; eventos ao vivo via LISTEN/NOTIFY do Postgres → SSE para o navegador; `Idempotency-Key` no POST; “mock first” (rotas mock com clipe de teste rotulado); cota/limites e estimativa de custo antes de rodar. |
| Documentação de modelos | `docs/comfy-workflows.md` | “Qualquer grafo que roda no seu ComfyUI vira um modelo”: exportar API, importar com script que gera `.json` + `.map.yaml` + YAML do modelo, revisar palpites, rodar. |

**O que aproveitar (adaptando para Node/TS/Mongo):**
1. **Modelo como dado**: `catalog/models/*.yaml` + template JSON + `.map.yaml`. O código do app não conhece “Wan” nem “SDXL”: só lê schema.
2. **Formulário gerado pelo schema**: `group: basic | advanced` (avançado fechado por padrão), `ui`, opções vindas do catálogo.
3. **Mapa de workflow com `optional`/`bypass`/`append`** — o mesmo grafo cobre t2v/i2v, com/sem LoRA, sem duplicar templates.
4. **Progresso ponderado por samplers (0–90%) + prévia + fallback por ETA**.
5. **Lista de modelos com disponibilidade real** (`/object_info`, VRAM) e motivo quando indisponível.
6. **Takes**: resultado da geração como objeto de primeira classe, com histórico, repetir, usar como referência.
7. **Mock first** e `license_tier` por modelo.
8. **Health/doctor** de ComfyUI/ffmpeg/banco na tela de motor.

**O que NÃO trazer:** a stack (Python/Next/Postgres/procrastinate), o escopo gigante (RunPod, 60+ modelos hospedados, cinema, 3D, personagens com LoRA, YouTube etc.), cobrança por crédito e a complexidade de “diretor/câmera/estilos”. Nosso diferencial é mais estreito: **gerador guiado simples + garantia de contexto por aprovação**.

---

### 2.3 SwarmUI (`mcmonkeyprojects/SwarmUI`, MIT)

**O que é:** UI modular (“powertools acessíveis”) sobre o ComfyUI; suporta imagem e vídeo (Wan, LTX-2, MiniMax H3 etc.). Stack C#/.NET + front web.

**Ideias do projeto (README e API docs):**
- Aba **Generate** amigável para iniciantes + aba **Comfy Workflow** para quem quer o grafo cru. O README diz explicitamente: iniciantes usam a Generate; avançados podem usar a aba de workflow e ainda voltar para a Generate pelas conveniências (editor de imagem, geração automática de workflow, grid).
- API `POST /API/GenerateText2Image` recebe `images`, `session_id` e `rawInput` (mapa de parâmetros gerais) e devolve caminhos das imagens; gera o workflow automaticamente a partir dos parâmetros.
- Forte separação entre UI, API e backends; configurações por modelo.

**O que aproveitar:**
- **Divulgação progressiva**: 95% dos usuários nunca veem o grafo; quem precisa pode abrir “modo avançado”. No nosso caso o editor de grafo fica fora do MVP (Fase 4, opcional, desligado por padrão).
- API de geração limpa e única (`POST /generations`) com o backend montando o template.
- “Auto-workflow a partir de parâmetros” = nosso `map.yaml` + transforms.

**O que não aproveitar:** a stack C#, a superfície de dezenas de abas/ferramentas e a ideia de expor o grafo cru na navegação principal.

---

### 2.4 InvokeAI (`invoke-ai/InvokeAI`, Apache-2.0)

**O que é:** aplicação profissional de geração de imagem/vídeo com UI polida; ~29,5 mil estrelas.

**Ideias:** separa claramente o **formulário simples de geração** do **Workflow Editor** (nós). Tem fila de execução com progresso e miniaturas, biblioteca de assets, canvas de edição. O “simple mode” é o caminho de entrada e o editor é uma ferramenta à parte.

**O que aproveitar:**
- A **divisão em dois níveis** (simples por padrão / avançado separado) — mesma decisão do SwarmUI, reforçando que é padrão de mercado.
- Fila e biblioteca como partes de primeira classe, com estados claros (na fila, rodando, concluído, falhou).
- Consistência visual e de componentes.

**O que não aproveitar:** canvas de edição de imagem, ecossistema de nós e stack Python/GraphQL — fora do nosso escopo.

---

### 2.5 Fooocus (`lllyasviel/Fooocus`, GPL-3.0)

**O que é:** gerador de imagens “focado em prompting e geração” (~54 mil estrelas). A interface é quase uma página só.

**Ideias:** um campo de prompt principal; botões visuais para proporção; “Performance” como escolha simples (Speed / Quality / Extreme Speed); **tudo o mais escondido atrás de um checkbox “Advanced”**; Image Prompt como upload opcional. Essa austeridade é a maior inspiração de UX para o nosso passo 1–5.

**O que aproveitar (conceito apenas — licença GPL-3.0, sem copiar código):**
- **Poucos campos obrigatórios**: tipo → tamanho/tempo → modelo → referências (opcional) → prompt.
- Presets em vez de dezenas de sliders; sliders técnicos só em “Avançado”.
- Escolha de proporção por botões ilustrados, não por campos de largura/altura.

**O que não aproveitar:** Gradio, código, e “esconder tempo de geração” (nosso produto precisa mostrar progresso e ETA honestos porque vídeo leva minutos).

---

### 2.6 WanGP / Wan2GP (`deepbeepmeep/Wan2GP`, licença comunitária própria)

**O que é:** “gerador de vídeo por IA rápido para os pobres de GPU” — formulário simples no navegador com muitos modelos abertos de vídeo (Wan 2.1/2.2, LTX, Hunyuan etc.), suporte a placas antigas e recentes, pouca VRAM. A licença não é OSI padrão (uso como serviço pago exige permissão).

**O que aproveitar (ideias apenas, sem código):**
- Mostrar em linguagem clara o que **cabe na GPU do usuário** e quanto tempo leva.
- Muitos modelos de vídeo por trás do mesmo formulário; o usuário escolhe “rápido/rascunho” vs “qualidade”.
- Seleção de modelo como primeiro contato do usuário com o catálogo (com filtro por compatibilidade).

**O que não aproveitar:** código/licença (reimplementar tudo), Gradio e a lista infinita de opções avançadas.

---

### 2.7 Modelos abertos: Wan 2.1/2.2 e LTX-Video

**Wan 2.1 (`Wan-Video/Wan2.1`, Apache-2.0):**
- Modelos sob Apache 2.0; “não reivindicamos direitos sobre o conteúdo gerado”.
- T2V-1.3B exige **8,19 GB de VRAM**; gera 5 s em 480p em ~4 min numa RTX 4090 (sem otimização). Tem FLF2V (first-last-frame) e I2V-14B-720P.
- Uso prático: **modelo de entrada para GPUs de 8–12 GB**.

**Wan 2.2 5B TI2V (referência Opsis):**
- Um grafo cobre T2V e I2V; `map.yaml` validado em GPU de 12 GB com VAE decode em tiles: rascunho 768×448, 73 frames ≈ 66–71 s; padrão 1280×704, 121 frames ≈ 400–461 s. Bom candidato a modelo principal de vídeo (2–5 s por clipe).

**LTX-Video (`Lightricks/LTX-Video`):**
- **Código Apache-2.0; pesos com licença separada** (versões antigas OpenRail-M; LTX-2.x “Community License” da Lightricks — checar uso comercial).
- Versões destiladas muito rápidas (a 0.9.8 destilada chega a 60 s de vídeo; 1216×704 a 30 fps como padrão em versões recentes; a 0.9.5 fala em baixo VRAM).
- Uso prático: modelo **opcional** de vídeo rápido; só entra no catálogo após revisão de licença dos pesos escolhidos.

**O que aproveitar:** cadastrar o modelo de vídeo como **cena curta (2–5 s)**, não como “vídeo de 60 s em um clique”. A duração longa do produto vem da montagem de cenas (com aprovação), não de um modelo heroico. As estimativas de tempo da Opsis/Wan servem de base para o campo `eta` do catálogo.

---

## 3. Comparativo consolidado

| Projeto | Licença | Stack | UX simples? | Modelo como dado? | ComfyUI | Progresso real | O que levamos | O que deixamos |
|---|---|---|---|---|---|---|---|---|
| **ComfyUI** | GPL-3.0 | Python + JS | ❌ (nós) | ❌ (grafo JSON) | era o motor | WS: `progress`, prévias | só pesquisa de protocolo (não usado) | tudo como dependência (decidido: runtime próprio) |
| **Opsis** | Apache-2.0 | Python/Next/Postgres | ✅✅ | ✅✅ YAML + `.map.yaml` | ✅ | ✅ samplers 0–90% + prévia + ETA | catálogo, mapping, takes, picker, progresso | escopo gigante, stack, créditos |
| **SwarmUI** | MIT | C#/.NET | ✅ (aba Generate) | ⚠️ parcial | ✅ | ✅ | modo simples + avançado separado, API única | stack C#, abas demais |
| **InvokeAI** | Apache-2.0 | Python/React | ✅ | ⚠️ | ✅ | ✅ | fila/biblioteca de primeira classe, dois níveis | canvas de imagem, nós |
| **Fooocus** | GPL-3.0 | Python/Gradio | ✅✅✅ | ❌ | ❌ | ✅ | minimalismo, “Avançado” fechado, presets | código, Gradio |
| **WanGP** | comunitária | Python/Gradio | ✅ | ⚠️ | ✅ | ✅ | VRAM/“cabe na sua GPU”, variedade de modelos | código, licença, excesso de opções |
| **Wan 2.1/2.2** | Apache-2.0 | Python (pesos) | — | — | via ComfyUI | — | modelo de vídeo inicial, tempos de referência | rodar fora do ComfyUI |
| **LTX-Video** | código Apache-2.0; pesos próprios | Python | — | — | via ComfyUI | — | opção rápida de vídeo (pós-checagem de licença) | uso sem revisar licença dos pesos |

---

## 4. Síntese: a arquitetura que nasce dessa mistura

```
┌──────────────────────────── FRONT (React + Vite + TS) ────────────────────────────┐
│  Gerar (padrão)                                   Projetos (garantia de contexto)  │
│  ┌───────────────────────────────┬──────────────┐  ┌─────────────────────────────┐  │
│  │ 1 Tipo: Vídeo | Imagem        │  Takes ao     │  │ Cofre de Contexto           │  │
│  │ 2 Formato: proporção/tempo    │  vivo:        │  │ Cenas (mesmo mini-form)     │  │
│  │ 3 Modelo (cartões + busca)    │  progresso %  │  │ Aprovações por hash         │  │
│  │ 4 Referências (opcional)      │  etapa, ETA   │  │ Jobs                        │  │
│  │ 5 Prompt (+ Avançado fechado) │  prévia       │  │ (Fluxo/canvas = avançado,   │  │
│  │ [ Gerar ]                     │  player/baixar│  │  Fase 4, desligado padrão)  │  │
│  └───────────────────────────────┴──────────────┘  └─────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────────────────────┘
                 │ REST /api/v1 + polling (SSE opcional na Fase 3)
┌────────────────▼──────────────── API (Node + Express 5 + TS) ─────────────────────┐
│  CatalogService (YAML + cache + hot reload + disponibilidade via /object_info)      │
│  GenerationService (take → normaliza → valida contra o schema do modelo → job)     │
│  EngineService (projetos: grafo por trás, gates por hash)                           │
│  Worker fila em storage/db.json (1 GPU = 1 job)                                     │
│    ├─ MockProvider  (imagem SVG / vídeo ffmpeg, tudo marcado SIMULADO)             │
│    └─ ComfyProvider (template JSON + map.yaml → /prompt → WS progress → /view)      │
└─────────────────────────────────────────────────────────────────────────────────────┘
```

### 4.1 Regras de ouro importadas

1. **Nenhum nó na cara do usuário.** O grafo é detalhe interno de execução (como na Opsis/SwarmUI/InvokeAI/Fooocus). O usuário vê passos numerados e um botão “Gerar”.
2. **Modelo é dado, não código.** Adicionar um modelo = 3 arquivos (workflow JSON, `.map.yaml`, YAML do modelo). O app não tem `if (modelo === 'wan')`.
3. **Formulário derivado do schema.** Cada modelo declara seus parâmetros, faixas, UI e quais são avançados; o front renderiza.
4. **Referências são opcionais e dependem do modo.** O mesmo grafo atende t2v/i2v via `optional`; slots aparecem só quando o modelo/modo aceita.
5. **Progresso honesto.** % real dos samplers quando o ComfyUI reporta; senão ETA rotulado como estimativa; prévia quando disponível; em mock, rotulado “Simulado”.
6. **Takes primeiro.** Gerar não exige criar projeto. Quem quer garantia de contexto leva o take para um projeto com Cofre + aprovações.
7. **Mock first.** Sem GPU, tudo funciona com assets marcados; o mesmo fluxo de job/catálogo é usado depois com `ENGINE_MODE=comfy`.
8. **Consciência de hardware.** O catálogo informa VRAM mínima, se os arquivos existem e o tempo estimado; modelo indisponível aparece desabilitado com motivo e link para o diagnóstico.

### 4.2 O que **não** entra (para manter o foco)

- RunPod/cloud GPU, modelos hospedados, chaves de terceiros, créditos e preços por take (Opsis resolve isso; nós não queremos).
- Dezenas de ferramentas (motion transfer, face swap, 3D, lipsync, cinema multi-take): o MVP tem **imagem** e **vídeo curto**; o projeto adiciona roteiro/keyframes/aprovações.
- Editor de nós como tela principal; canvas só como modo avançado opcional na Fase 4.
- Personagens com LoRA treinada no MVP; consistência inicial = mesmo seed + prompt + imagem de referência.

---

## 5. Licenciamento e atribuição

| Origem | Licença | Podemos ler e reimplementar ideias? | Podemos copiar código? | O que faremos |
|---|---|---|---|---|
| ComfyUI | GPL-3.0 | Sim (ideias/API pública) | **Não** (copyleft) | Integração só por HTTP/WS; nenhum arquivo do ComfyUI no repo/instalador. |
| Opsis | Apache-2.0 | Sim | Sim, com aviso de copyright e licença | Reimplementamos em TypeScript, inspirados nos formatos (`map.yaml`) e padrões; se algum trecho for adaptado, registrar atribuição no cabeçalho do arquivo e em `NOTICE.md`. |
| SwarmUI | MIT | Sim | Sim, com copyright | Ideias de UX; sem código. |
| InvokeAI | Apache-2.0 | Sim | Sim, com atribuição | Ideias de UX/fluxo; sem código. |
| Fooocus | GPL-3.0 | Sim (conceitos) | **Não** | Apenas princípios de UX (avançado fechado, presets). |
| WanGP | comunitária | Ideias gerais | **Não** | Nenhum código; apenas referência de UX (VRAM/tempo). |
| Wan 2.1/2.2 | Apache-2.0 (pesos) | — | Pesos não vão no instalador | Cliente instala via ComfyUI; registrar licença em `catalog/models/*.yaml` (`licenseTier`). |
| LTX-Video | código Apache-2.0; pesos separados | — | Pesos não vão no instalador | Só incluir se a licença da versão escolhida permitir uso comercial; revisar antes. |

**Regra prática:** antes de mesclar qualquer PR que adapte código de terceiros, registrar no PR: repositório, arquivo, commit, licença e se o trecho foi copiado ou reescrito. Manter um `NOTICE.md` na raiz do `API/`/`FRONT/` se houver código adaptado.

---

## 6. Referências (links)

- **Adotado no código (Fase 3A):** Hub de Modelos próprio (`API/src/modules/hub/`) + runtime local Python (`API/runtime/estudio_runtime.py`) com diffusers/torch-directml; pesos de `https://huggingface.co/Lykon/dreamshaper-8`; libs fixadas por `API/scripts/setup_runtime.ps1`.
- ComfyUI (pesquisa — não usado) — rotas HTTP/WS: `https://docs.comfy.org/development/comfyui-server/comms_routes` e `https://github.com/Comfy-Org/ComfyUI` (`server.py`, `protocol.py`).
- Opsis: `https://github.com/sanchezrobertodev/opsis` — ver `docs/comfy-workflows.md`, `registry/models/`, `workflows/comfy/`, `apps/server/src/studio/{registry,providers,worker}/`, `apps/web/src/components/{create,runs,takes}/`.
- SwarmUI: `https://github.com/mcmonkeyprojects/SwarmUI` e `docs/APIRoutes/T2IAPI.md`.
- InvokeAI: `https://github.com/invoke-ai/InvokeAI`.
- Fooocus: `https://github.com/lllyasviel/Fooocus`.
- Wan 2.1: `https://github.com/Wan-Video/Wan2.1`.
- LTX-Video: `https://github.com/Lightricks/LTX-Video`.
- WanGP: `https://github.com/deepbeepmeep/Wan2GP`.

> Documentos relacionados: [`ARQUITETURA.md`](./ARQUITETURA.md) · [`DESIGN.md`](./DESIGN.md) · [`PLANO_DE_IMPLEMENTACAO.md`](./PLANO_DE_IMPLEMENTACAO.md) · [`REGRAS_DE_NEGOCIO.md`](./REGRAS_DE_NEGOCIO.md)
