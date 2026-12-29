# Design — Estúdio Local

> Documento de design do produto: identidade, tokens, layout, telas (com o **Gerador Guiado** como tela padrão), estados e microcopy. O canvas de fluxo existe só como modo avançado opcional (Fase 4, desligado por padrão).
> Nome de trabalho: **Estúdio Local** (pode ser rebatizado; os tokens e a estrutura não dependem do nome).
> Referência de padrão visual e estrutura de componentes: `../AUTOMATIZE/FRONT` (Tailwind v4 com `@theme`, componentes `ui/`, `layouts/`, features por domínio).

---

## 1. Conceito e personalidade

**Ideia central:** um estúdio de cinema/ateliê dentro do computador do cliente. Escuro, calmo, técnico e preciso. O contrário de um “gerador mágico” barulhento:

- **Não vende velocidade.** Vende **controle**: o que você aprovou é o que sai.
- **Não vende crédito.** Vende **licença**: a GPU é sua, o tempo é seu.
- **Não vende surpresa.** Cada etapa é visível, aprovada e rastreável (hash, seed, parâmetros, logs).

**Arquétipo de marca:** “o diretor que respeita o roteiro”.
**Tagline:** *“Sai exatamente como você aprovou.”*
**Promessa de interface:** toda tela deve responder três perguntas: *onde estou no fluxo? o que estou aprovando? o que acontece se eu rodar agora?*

**Simplicidade radical na superfície.** Inspirado no Fooocus (só o essencial à vista) e na Opsis (escolher modelo → ajustar o que importa → o take cai na biblioteca), o usuário nunca vê um nó, um sampler ou um VAE. A tela padrão é o **Gerador Guiado**: 5 passos numerados com valores padrão inteligentes (dá para gerar sem tocar em nada além do prompt), “Avançado” fechado por padrão, barra de progresso honesta e takes ao lado. O poder fica no catálogo e no motor, não no formulário. O canvas de nós existe apenas como **modo avançado opcional** (Fase 4), fora da navegação padrão.

---

## 2. Design tokens

Tema **dark-first** (o público é técnico e usa GPU; a tela combina com o canvas). Tokens definidos em `FRONT/src/index.css` via Tailwind v4 (`@import "tailwindcss"; @theme { ... }`), no mesmo padrão do `AUTOMATIZE`.

### 2.1 Paleta

| Token | Hex | Uso |
|---|---|---|
| `--color-canvas` | `#0E0F13` | fundo da aplicação |
| `--color-surface` | `#16181F` | cards, painéis, sidebar |
| `--color-surface-2` | `#1D2029` | inputs, hover de cards, nós do canvas |
| `--color-surface-3` | `#262A36` | seleção, menu aberto |
| `--color-line` | `#2A2E3A` | bordas sutis, divisores |
| `--color-line-strong` | `#3A4052` | bordas de input/ênfase |
| `--color-ink` | `#F2F4F8` | texto principal |
| `--color-muted` | `#8B93A7` | texto secundário, labels |
| `--color-faint` | `#5D6578` | placeholders, metadados |
| `--color-primary` | `#7C5CFF` | ação primária, links, foco |
| `--color-primary-hover` | `#6B4AF0` | hover primário |
| `--color-primary-active` | `#5A3BD8` | active/pressed |
| `--color-primary-soft` | `#211C3A` | fundo de chips/ícones primários |
| `--color-accent` | `#22D3EE` | ciano: dados técnicos, progresso, seeds, nós de engine |
| `--color-accent-soft` | `#0F2930` | fundo de chips ciano |
| `--color-success` | `#2FBF71` | aprovado, executado, online |
| `--color-success-soft` | `#10281C` | fundo de sucesso |
| `--color-warning` | `#E6A23C` | aguardando aprovação, pendente |
| `--color-warning-soft` | `#2C2212` | fundo de aviso |
| `--color-danger` | `#EF4E5A` | erro, rejeitado, excluir |
| `--color-danger-soft` | `#2E1519` | fundo de erro |
| `--color-overlay` | `rgba(6,7,10,0.72)` | modal/backdrop |

Cores por tipo de nó no canvas (categoria → cor de destaque + soft):

| Categoria | Tipos de nó | Cor |
|---|---|---|
| Contexto | `input`, `output` | `#8B93A7` (neutro) |
| Linguagem | `llm` | `#A78BFA` (violeta claro) |
| Aprovação | `gate` | `#E6A23C` (âmbar) |
| Imagem | `image` | `#F472B6` (rosa) |
| Vídeo | `video`, `redraw` | `#22D3EE` (ciano) |
| Qualidade | `qa` | `#2FBF71` (verde) |
| Pós | `post`, `compose` | `#60A5FA` (azul) |
| Nota | `note` | `#5D6578` (apagado) |

### 2.2 Tipografia

| Uso | Fonte | Peso/tamanho |
|---|---|---|
| Títulos / marca | **Sora** (fallback Manrope, Inter, system) | 600–700; h1 24–28 px, h2 18–20 px, h3 15–16 px |
| Interface / corpo | **Inter** (fallback system-ui) | 400–600; base 14 px, small 13 px, micro 12 px |
| Dados técnicos | **JetBrains Mono** (fallback ui-monospace) | 11–13 px; hashes, seeds, logs, IDs, parâmetros |

Escala: `text-xs` 12, `text-sm` 14, `text-base` 16, `text-lg` 18, `text-xl` 20, `text-2xl` 24, `text-3xl` 30. Entrelinha 1.5 no corpo, 1.2 em títulos. Carregamento via Google Fonts no `index.html` (preconnect), com fallback local se offline.

### 2.3 Espaçamento, raio, sombra, movimento

- Grid de 4 px; padding padrão de página 24–32 px; cards 20–24 px; gaps 12–20 px.
- Raio: `rounded-xl` (12 px) inputs/botões; `rounded-2xl` (16 px) cards; `rounded-full` badges.
- Sombras: `--shadow-card: 0 1px 2px rgba(0,0,0,.4), 0 8px 24px rgba(0,0,0,.35)`; `--shadow-pop: 0 12px 40px rgba(0,0,0,.55)`.
- Movimento: 150–200 ms `ease-out` em hover/foco; nada de bounce. `prefers-reduced-motion` desliga animações decorativas. Progresso/“pensando” usam pulso suave no ponto de status, nunca spinner de página inteira (exceto SessionGate).

### 2.4 Breakpoints

- **Desktop-first** (o cliente roda na máquina da GPU): ≥ 1280 px layout completo (sidebar fixa 256 px + conteúdo fluido). Gerador Guiado: formulário (560–620 px) + painel de takes (360–420 px). No canvas avançado (Fase 4), inspetor lateral 320 px.
- 1024–1279 px: sidebar recolhível em ícones (72 px); no gerador, painel de takes vira coluna mais estreita (320 px) ou seção abaixo; inspetor do canvas vira drawer.
- < 1024 px: sidebar em drawer; abas do workspace com scroll horizontal; no gerador, os 5 passos viram um assistente de uma etapa por vez com “Continuar” e o painel de takes desce para baixo do formulário; canvas (se habilitado) é somente visualização (sem edição). Aprovações continuam funcionando no celular.

---

## 3. Layout e navegação

### 3.1 Sem tela de login (app local)

O Estúdio Local é usado por uma única pessoa na máquina do cliente: **não existe `AuthLayout`, Login, Registro, “Esqueci a senha”, avatar ou logout**. O app abre direto no `DashboardLayout` em `/generate`. A marca e os pilares (*Aprove uma vez. Renderize na sua GPU. Seus arquivos não saem daqui.*) aparecem no rodapé da sidebar e no Dashboard.

### 3.2 `DashboardLayout` (app local, sem login)

```
┌────────────────┬──────────────────────────────────────────────────────────┐
│ SIDEBAR 256px  │ TOPBAR 56px                                              │
│                │  título da página                     motor badge        │
│ [logo]         ├──────────────────────────────────────────────────────────┤
│                │                                                          │
│ CRIAR          │                                                          │
│  Gerar         │                    CONTEÚDO                              │
│  Editor        │           (max-w-[1500px], px-4 lg:px-8 py-6)            │
│  Biblioteca    │                                                          │
│                │                                                          │
│ ESTÚDIO        │                                                          │
│  Dashboard     │                                                          │
│  Projetos      │                                                          │
│                │                                                          │
│ MOTOR          │                                                          │
│  Fila de jobs  │                                                          │
│  Motor         │                                                          │
│  Configurações │                                                          │
│                │                                                          │
│ ───────────────│                                                          │
│ v0.1.0 · local │                                                          │
│ Sem nuvem…     │                                                          │
└────────────────┴──────────────────────────────────────────────────────────┘
```

- **Sidebar:** `bg-surface`, borda direita `line`; itens `NavLink` com ícone Lucide 18 px + label 14 px; ativo = `bg-primary-soft text-primary` com barra de 2 px à esquerda; hover = `bg-surface-2 text-ink`. Cabeçalho com logo (quadrado arredondado com gradiente primário→ciano e símbolo de “câmera”) e nome “Estúdio Local” + subtítulo “vídeo & imagem na sua GPU”. Rodapé: `v0.1.0 · local` em mono + “Sem nuvem, sem login, sem créditos.” **Não existe menu de usuário, notificações nem logout.**
- **Topbar:** `bg-canvas/85 backdrop-blur border-b border-line`; à esquerda: botão do menu (mobile) + título da página (Gerar, Biblioteca, Dashboard, Projetos, Fila de jobs, Motor); à direita: `EngineBadge` (“Motor: simulado” em âmbar / “Runtime local” em verde / “Runtime local · sem modelo” em âmbar / “API offline” em vermelho).
- **Seções da sidebar (ordem = prioridade do produto):** `CRIAR` (**Gerar**, primeira posição e rota inicial; **Editor**; Biblioteca) · `ESTÚDIO` (Dashboard, Projetos) · `MOTOR` (Fila de jobs, Motor, **Configurações**). Rótulos de seção em `text-[11px] uppercase tracking-wider text-faint`. Não existe item “Fluxo/Canvas” na navegação padrão; em Fase 4, com `VITE_ADVANCED_WORKFLOW=true`, a aba “Fluxo” aparece apenas dentro do workspace do projeto. Em Fase 4 adiciona-se `SISTEMA` (Licença, Configurações).

### 3.3 Páginas

| Rota | Título | Conteúdo |
|---|---|---|
| `/` | — | Redireciona para `/generate` (sem login). |
| `/generate` | **Gerar** (tela padrão) | **Gerador Guiado** em duas colunas: formulário de 5 passos + painel de takes ao vivo. Ver §3.4. |
| `/editor` | Editor | cabeçalho + card “Novo projeto de edição” (nome, proporção, resolução 480p/720p, fps 24/30, Criar) → grid de projetos do Editor (chips de formato/duração/nº de clipes, “Exportando…” quando há job ativo, “Abrir timeline”, excluir). Estado vazio com CTA. Ver §3.5. |
| `/editor/:editorProjectId` | Editor — timeline | cabeçalho (nome, chips, “Alterações salvas automaticamente”, Atualizar, **Exportar vídeo**), barra de progresso da exportação, card “Vídeo exportado” (player + duração/resolução/fps + Baixar MP4 + Abrir na Biblioteca); grid Biblioteca (filtros Vídeos e imagens / Áudios, lista com miniatura e botão “+”) + Timeline (régua de segundos; trilhas Vídeo, Títulos e Áudio com blocos proporcionais; “Adicionar título”) + card “Clipe selecionado” (início, duração, trecho inicial, velocidade, volume em slider, texto/tamanho/posição, nome; ◀ 0,5 s / 0,5 s ▶ / Duplicar / Remover). Ver §3.5. |
| `/settings` | Configurações | intro + card “Cofre local e mascarado” + seções por categoria (Hubs de modelos, Hubs de IA em nuvem, Texto/LLM, Vídeo, Imagem, Áudio) com cartões de provedor (nome, badge Configurada, descrição, link “Onde obter a chave”, chave atual mascarada + data, input password, Salvar/Remover). Estado vazio/erro. Ver §3.6. |
| `/library` | Biblioteca | grid de takes, referências, vídeos exportados do Editor e ampliações (upscale) com filtros em chips (Tudo, Vídeos, Imagens, Áudios, Referências), paginação por cursor, ações (Baixar, Usar como referência, **2×/4×**, Excluir) e selo “Simulado” quando `meta.mock`. Estado vazio com CTA “Ir para Gerar”. |
| `/dashboard` | Visão geral | saudação “Seu estúdio está pronto.”; dois cards grandes “Novo vídeo” / “Nova imagem” (definem o tipo e vão para `/generate`); 4 cards (Takes gerados, Fila ativa, Modelos disponíveis, Motor); “Últimos takes” com miniatura/status. |
| `/projects` | Projetos | cabeçalho + botão “Novo projeto” (modal: nome, descrição, proporção, duração alvo 5–180 s, 24/30 fps); grid de cards (2–3 colunas) com nome, descrição curta, chips (proporção, duração alvo, nº de cenas, aprovações pendentes), status badge, barra de progresso (ou “Executando X%” quando há job ativo), “Atualizado há X”; ações Abrir/Excluir com confirmação. Estado vazio ilustrado. **Implementado.** |
| `/projects/:id` | Workspace | cabeçalho do projeto (nome, status, chips de formato) + botões contextuais: “Executar fluxo” (manual, para nos gates), **“Modo Diretor”** (autoApprove: aprova os gates prontos sozinho até o vídeo final), “Revisar e aprovar” quando parado em gate ou “Cancelar” quando ativo; abas: **Contexto**, **Cenas**, **Aprovações**, **Jobs** (e “Fluxo” só no modo avançado). No Cofre de Contexto, cada personagem tem botão para salvar na biblioteca global e há select “Importar da biblioteca…”. Com `ENGINE_MODE=local` e modelos reais, os cards de cena/asset mostram o selo real (sem “Simulado”) porque keyframe/movimento/narração/final são gerados de verdade. Ver §4. |
| `/jobs` | Fila de jobs | tabela/lista global com filtro por status (Todos, Na fila, Rodando, Concluídos, Falhos, Cancelados), projeto, tipo (`Take`/`Fluxo`/`Cena`); linhas com estado, progresso, etapa atual, início/duração; clique abre detalhe com logs em fonte mono. |
| `/engine` | Motor | status detalhado: card **Auto-Tune** no topo (chips de hardware VRAM/RAM/CPU/dispositivo/motor, sugestões de quantização, vídeo, narração, visão, transcrição (legendas SRT) e contexto, nota e botão “Aplicar no Gerador”); **Runtime local** (Python, scripts de imagem/áudio/LLM/visão, libs, dispositivo, timeout, pasta de modelos, modelos instalados), **Modelos carregados**, **Explorador** (filtros Todos/Recomendados/Imagem/Vídeo/Áudio/Visão/Fala/**Sem filtro (18+)**/Instalados; cartões com especialidades, peso, licença, “quando escolher”, instalar/remover, carregar com bits/contexto; badge **“Sem filtro · 18+”** e aviso âmbar de uso responsável nos modelos `unfiltered`; rótulo de pipeline SDXL “modelo grande quantizável (8 bits ≈ 16 bits)”; notas para áudio/LLM/visão/fala), **Hub de modelos**, **catálogo** (disponíveis e problemas de YAML), FFmpeg, **LLM/QA/Visão/Transcrição (STT)**, storage (upload máx. imagem e vídeo/áudio) e fila; checklist “Como habilitar um modelo real (sem ComfyUI)”. Sem edição de `.env` pela UI (apenas leitura + “Testar conexão”). |
| `*` | 404 | “Cena não encontrada” com link para o Dashboard. |

### 3.4 Tela padrão — Gerador Guiado (`/generate`)

**Regra de ouro:** o usuário consegue gerar um vídeo ou imagem **sem abrir nenhuma opção avançada e sem saber o que é um nó**. Todos os campos vêm do catálogo (`GET /catalog/models`); padrões inteligentes já deixam o formulário válido assim que houver modelo e prompt.

```
┌──────────┬───────────────────────────────────────────────────┬──────────────────────────┐
│ SIDEBAR  │ Topbar: Gerar               [Motor: mock ●] [User] │                          │
│          ├───────────────────────────────────────────────────┤  Takes                   │
│ CRIAR    │ ┌─ GERADOR ───────────────────────┐ ┌───────────┐ │  ┌────────────────────┐  │
│  Gerar   │ │ ① Tipo                          │ │ ② Formato │ │  │ ▓▓▓▓▓▓▓░░░ 68%     │  │
│  Biblioteca│ │  [Vídeo]      [Imagem]          │ │ [16:9]    │ │  │ Gerando frame 14/20│  │
│          │ │                                 │ │ [9:16]    │ │  │ ETA ~1m20 · 00:42  │  │
│ ESTÚDIO  │ │ ③ Modelo                        │ │ [1:1]     │ │  │ [prévia] [Cancelar]│  │
│  Dashboard│ │  ● Wan 2.2 5B  Rápido · 8 GB    │ │ Qualidade │ │  └────────────────────┘  │
│  Projetos│ │  ○ Wan 2.1 1.3B                 │ │ [Rascunho]│ │  ┌────────────────────┐  │
│          │ │  ⛔ Modelo X — precisa de 16 GB │ │ [Padrão]  │ │  │ ▶ clipe concluído  │  │
│ MOTOR    │ │                                 │ │ Duração   │ │  │ seed 123456 [copiar]│ │
│  Fila    │ │ ④ Referências (opcional)        │ │ ──●── 5 s │ │  │ [Baixar] [Repetir] │  │
│  Motor   │ │  [Imagem inicial]  [+]          │ └───────────┘ │  │ [Variar seed] [⋯]  │  │
│          │ │                                 │               │  └────────────────────┘  │
│          │ │ ⑤ Prompt                        │               │                          │
│          │ │ ┌─────────────────────────────┐ │               │                          │
│          │ │ │ Descreva a cena…            │ │               │                          │
│          │ │ └─────────────────────────────┘ │               │                          │
│          │ │ ▸ Avançado (fechado)            │               │                          │
│          │ │ Wan 2.2 5B · 16:9 · 5 s · 480p  │               │                          │
│          │ │ [            Gerar            ] │               │                          │
│          │ └─────────────────────────────────┘               │                          │
└──────────┴───────────────────────────────────────────────────┴──────────────────────────┘
```

**Os 5 passos (empilhados no desktop; assistente de uma etapa por vez em <1024 px):**

| # | Passo | Componente | Conteúdo e comportamento |
|---|---|---|---|
| ① | **Tipo** | `TypeCards` | Três cartões grandes com ícone (`Clapperboard`/`Image`/`AudioLines`), título e uma frase: “Vídeo — um clipe curto a partir de texto e/ou imagens” · “Imagem — uma imagem a partir de texto e/ou referências” · **“Áudio (narração) — narração em português a partir de texto, com voz e emoção”**. Selecionado = borda `primary` + fundo `primary-soft`. Persistido em `localStorage`. |
| ② | **Formato** | `FormatStep` (`AspectRatioPicker`, `SegmentedControl`, slider, dimensões personalizadas) | **Proporção:** mini retângulos desenhados em CSS com o rótulo (`16:9`, `9:16`, `1:1`, `4:3`, `3:4` — só as suportadas pelo modelo). **Qualidade:** segmentado com rótulos humanos (“Rascunho 480p”, “Padrão 720p”; SDXL 512/768/1024). **Imagem — Dimensões personalizadas:** card com checkbox “Dimensões personalizadas (largura × altura em px)”; ao marcar, sugere W×H da proporção×qualidade (16:9 em 512 → 512×288; 9:16 em 512 → 288×512) e mostra inputs Largura/Altura (64–2048, passo 8, normaliza no blur) + presets (512×512, 512×768 (retrato), 768×512 (paisagem), 768×768, 1024×1024, 1280×720 (HD)); proporção/qualidade ficam esmaecidas e desabilitadas; resumo troca “16:9 · qualidade” por “512×768 px”. **Duração (vídeo):** slider 2–10 s com valor à direita e marcas (sempre ajustável — no modelo real AnimateDiff cada trecho de 2 s é gerado e unido com cross-dissolve; padrão 4 s; no simulado 5 s). **Áudio:** passo vira nota “A duração vem do texto e da velocidade” (sem proporção/qualidade). |
| ③ | **Modelo** | `ModelStep`, `ModelCard`, campo de busca | Cartões em lista (não `<select>`): nome, frase curta, badges (“Recomendado”, “Rápido”, “Simulado”), `VRAM mín. X GB`, tempo estimado para o formato atual (do `POST /catalog/plan`), disponibilidade. Indisponível = cartão desabilitado com motivo em texto (“ainda não foi instalado — abra Motor → Hub de modelos”, “não funciona no motor atual (simulado)”, falta de VRAM) e link “Abrir Motor”. Ordenação: disponíveis primeiro; no modo local, modelos reais antes dos “Simulado”. “Ver detalhes” abre modal com licença, limites e dicas. Trocar o modelo para um que não suporta o formato atual aplica o ajuste mais próximo com aviso inline (“Duração ajustada para 5 s — máximo deste modelo”). |
| ④ | **Referências** | `ReferenceStep`, `MediaSlot`, `ReferenceBag` | Opcional. Os slots dependem do **modo** aceito pelo modelo: “Só texto” (nenhum slot; link discreto “Adicionar imagem inicial”), “Imagem inicial”, “Primeira e última imagem”, “Editar imagem”. Cada slot: área tracejada com ícone, texto “Arraste, cole (Ctrl+V) ou clique para escolher”; após envio mostra miniatura 64–96 px com botões trocar/remover. Envio imediato ao soltar via `POST /assets` com barra fina de progresso. **Referências extras (`ReferenceBag`, sempre no passo 4 de imagem/vídeo):** card tracejado com dois blocos lado a lado — upload (arrastar/soltar/clicar) de imagens ou vídeos até o limite exibido e formulário de link (input `https://…` + “Analisar”) com aviso de bloqueio de endereços locais. Cada referência adicionada mostra miniatura (imagem/vídeo/frame do link), badge de tipo, estado (Analisada / Analisando… / Sem análise), descrição gerada pelo VLM, aviso (ex.: VLM ausente em link) e ações: toggle “No prompt”, “Analisar/Reanalisar”, “Remover”. Uploads e links são analisados automaticamente; o texto “Carregando o modelo de visão só para esta análise… (ele é descarregado ao final)” aparece durante o processo. Rodapé: “N referências · M no prompt (~X caracteres)” e nota de que o limite do modelo é respeitado no envio. **Áudio:** passo vira nota “a narração não usa imagens de referência”. **Receitas (`RecipeBar`)** ficam no topo do card (select “Escolha uma receita…”, Aplicar, Salvar atual → input de nome, Excluir); **“Melhorar prompt”** aparece ao lado de “Usar exemplo” no passo 5. |
| ⑤ | **Prompt** | `PromptStep`, `PromptBox`, `AdvancedAccordion`, `AudioControls` | Textarea grande (≥ 5 linhas) com placeholder de exemplo e contador `n/maxChars` (limite do modelo). Acordeão **“Avançado”** fechado com contador de alterações: prompt negativo (se suportado), seed (vazio = aleatória; botão “copiar”/“fixar”), passos e **Memória (quantização)** — `Padrão do modelo (Automático)` / 16 / 8 / 4 / 2 / 1 bits, com aviso de qualidade (8 bits recomendado para economizar VRAM; 4/2/1 experimentais). Demais parâmetros avançados do modelo (guidance, força i2i, contexto em tokens) ficam no schema do catálogo. **Narração (modelo de áudio):** o rótulo vira “Texto da narração” (exemplos de locução), seguido do bloco **“Voz e emoção”** (`AudioControls`: Voz, Emoção, Intensidade da emoção, Velocidade) e do acordeão **“Avançado (tom, volume e pausas)”** (Tom em semitons, Volume em dB, Pausa entre frases em ms) com contador e “Voltar aos padrões”. |
| — | **Resumo + Gerar** | `GenerateSummary` | Barra sticky no rodapé do formulário: linha única `DreamShaper 8 · Texto para imagem · 16:9 · Rápido (512) · ~40 s` (no áudio: `Narrador PT-BR (Piper) · Texto para narração · Faber — narrador · Empolgado · ~15 s`) + botão primário **Gerar** / **Gerar narração** (`Sparkles`). Desabilitado com motivo visível quando falta prompt/texto (“Digite o texto da narração.”), mídia obrigatória ou modelo indisponível. Enquanto envia: `loading`. |

**Painel de Takes (coluna direita, 360–420 px):**

- Cabeçalho “Takes” + contador; lista com o take mais recente no topo (take recém-criado aparece na hora como `Na fila`).
- `TakeCard` em cinco aparências: **Na fila** (chip neutro “Na fila · posição 2”, botão Cancelar) · **Rodando** (`ProgressPanel`: barra h-2 com `accent` e brilho sutil, % grande em mono, etapa + mensagem (“Gerando frame 14/20”), ETA (“faltam ~1m20” ou “estimativa”), tempo decorrido, miniatura de prévia quando houver, Cancelar) · **Concluído** (player de vídeo com controles nativos estilizados, imagem, ou **player `<audio controls>` para narração** com duração/voz/emoção/velocidade em mono; linha de metadados: seed copiável, dimensões, duração, modelo; ações **Baixar**, **Repetir**, **Variar seed**, **Usar como referência**, **Salvar no projeto…**, **Excluir** — em áudio ficam só Baixar/Repetir/Excluir, com “Texto:” no lugar de “Prompt:”) · **Falhou** (bloco `danger-soft` com mensagem acionável, código curto em mono, “Tentar novamente”, “Ver no Motor”) · **Cancelado** (chip neutro, sem asset).
- **Mock:** faixa âmbar no topo do card “Simulado — não use como entrega final” + selo no player (watermark no próprio asset).
- Ações extras num menu “⋯” para não poluir: “Copiar seed”, “Ver em Biblioteca”, “Salvar no projeto…”.
- **Carregar mais** ao final da lista (cursor). “Recarregar a página” não perde nada: estado vem do servidor (polling 1 s com take ativo).

**Microestados do Gerador:** skeletons nos cartões de modelo e no formato enquanto o catálogo carrega; erro de catálogo = card inline “Não foi possível carregar o catálogo de modelos” + “Tentar novamente”; aviso de ajuste (âmbar, `role="status"`); botão Gerar com `aria-describedby` apontando o motivo quando desabilitado; upload com erro de tipo/tamanho em vermelho abaixo do slot.

---

### 3.5 Editor (`/editor`, `/editor/:editorProjectId`)

- **Lista (`/editor`):** card de criação (nome, proporção, resolução 480p/720p, fps 24/30, botão Criar) + grid de projetos (nome, badges de proporção/resolução/fps/duração/clipes, “Exportando…” quando job ativo, “Atualizado há X”, “Abrir timeline”, excluir). Estado vazio explicativo.
- **Workspace:** cabeçalho com voltar, nome, badges (proporção, resolução, fps, duração total, nº de clipes) e indicador “Salvando…/Alterações salvas automaticamente”; botões “Atualizar” e “Exportar vídeo” (primário, desabilitado com timeline vazia/exportação ativa). Barra de progresso âmbar com etapa + % quando `activeJob`. Card “Vídeo exportado” (título + badge Pronto, player `<video controls>`, cartões de duração e resolução/fps, “Baixar MP4”, “Abrir na Biblioteca”).
- **Biblioteca lateral:** tabs “Vídeos e imagens” | “Áudios”; na aba Áudios, botão “Enviar trilha / música / SFX” (input de áudio) acima da lista. Lista de assets da biblioteca (não vinculados a projeto) com miniatura 64×44 (imagem; `<video muted>` com ícone de filme; bloco de áudio), título, tipo/duração/“simulado” e botão “+”; clicar adiciona ao fim da trilha correspondente e seleciona o novo clipe.
- **Timeline:** régua de segundos (0, 25, 50, 75, 100% do span) + 3 linhas (Vídeo, Títulos, Áudio) com altura 48 px; blocos posicionados por `startSec/span` e largura `durationSec/span` (mínimo 2,5%), cores por tipo (vídeo = primário, imagem = neutro, título = âmbar, áudio = superfície com borda verde), texto truncado com nome/duração/velocidade/transição/volume; selecionado = anel primário. **Blocos são arrastáveis** horizontalmente (cursor grab/grabbing, `touch-action: none`; encaixe em 0,25 s; clique sem arrastar seleciona; soltar salva o novo `startSec`). Estado vazio com instrução. Botão “Adicionar título” no cabeçalho do card.
- **Inspetor (“Clipe selecionado”):** descrição do tipo/trilha e ações ◀ 0,5 s · 0,5 s ▶ · **Frame → Gerador** (vídeo/imagem; extrai PNG e abre no Gerador com a imagem inicial) · **Dividir** (tesoura: parte o clipe em dois no meio; desabilitado para clipes < 0,6 s) · Duplicar · Remover. Campos: Início na timeline (s), Duração (s); para texto: Tamanho (Pequeno/Médio/Grande), Posição (Topo/Centro/Base) e Texto do título (textarea até 120, não aceita vazio); para vídeo/áudio: Trecho inicial no arquivo (s), Velocidade (0,5×–2×) e **Transição** (Corte seco / Fade 0,3 s — sobreposto = cross-dissolve); para áudio: Volume (slider 0–2 com valor); Nome do clipe na timeline; rodapé com o asset de origem e duração do arquivo. Campos numéricos/texto só salvam ao sair (blur/Enter), evitando PATCH por tecla; cada alteração é otimista e confirmada pela versão do servidor.
- **Biblioteca — upscale:** cada imagem/vídeo (exceto SVG simulado) tem botões “2×” e “4×” no rodapé do cartão (ícone Maximize2, título “Ampliar N× — imagens usam Real-ESRGAN se configurado (senão ffmpeg/lanczos); vídeos usam ffmpeg/lanczos; cria uma cópia na Biblioteca”); ao clicar, toast “Ampliação N× enfileirada” e a lista atualiza sozinha quando o job termina; o novo asset aparece como cartão “Imagem/Vídeo” com o nome “<original>-Nx”. No Motor (card FFmpeg) há a linha “Upscale neural (Real-ESRGAN)” mostrando modelo disponível ou “não configurado — usando ffmpeg/lanczos” (com dica de `REALESRGAN_EXE`/`REALESRGAN_MODELS_DIR`).

- **Card “Legendas (SRT)”** (abaixo do inspetor): badge com a contagem de legendas detectadas (`-->`), textarea mono (4 linhas, até 20.000 caracteres, placeholder de exemplo SRT), botões “Salvar legendas” (habilita quando o texto difere do salvo; toast “serão gravadas na próxima exportação”), “Enviar .srt” (lê o arquivo no navegador via `file.text()`) e **“Gerar do áudio (Whisper)”** (transcreve o clipe de áudio selecionado ou o primeiro da trilha de áudio com o Whisper local; enquanto roda mostra “Transcrevendo…”; ao concluir preenche a textarea, salva no projeto e mostra toast com nº de trechos e tempo), e nota “Até 20.000 caracteres · linhas longas são quebradas em ~42 caracteres. ‘Gerar do áudio’ usa o Whisper local (instale o Whisper Base no Motor → Explorador se ainda não tiver).” Na exportação, as legendas saem na base central com caixa semitransparente.

### 3.6 Configurações (`/settings`)

- Cabeçalho “Configurações” + texto explicando que a ferramenta funciona 100% local sem chaves e que elas só habilitam extras sob pedido.
- **Card “Licença”** (topo, ícone ShieldCheck): badge de status (Sem licença / Ativa / Avaliação (trial) / Expirada / Inválida), faixa de mensagem da API (neutra/verde/vermelha), coluna esquerda com o bloco “Impressão digital desta máquina” (`XXXX-XXXX-XXXX-XXXX` em mono + botão “Copiar”) e os dados da licença quando houver (Titular, Plano, ID, Emitida em, Validade + dias restantes, Vínculo “Esta máquina”/“Qualquer máquina”, Recursos, Modo de exigência); coluna direita com textarea mono para colar a chave `EL1.…`, botões “Ativar licença” e “Remover licença” (este só quando há licença) e nota sobre `LICENSE_PUBLIC_KEY` e os scripts `license-keygen.mjs`/`license-sign.mjs` (`docs/INSTALACAO.md`). Toast de sucesso informa titular/plano/dias; erros mostram a mensagem da API (ex.: assinatura inválida, máquina diferente, expirada).
- Faixa informativa “Cofre local e mascarado” (nota da API). Card “Chaves de API” com badge de quantas estão configuradas. Seções por categoria (Hubs de modelos, Hubs de IA em nuvem, Texto / LLM, Vídeo, Imagem, Áudio) em grid de 2 colunas no desktop.
- Cartão de provedor: nome, badges “Configurada”/“Não configurada” + categoria, descrição, link externo “Onde obter a chave”, linha mono “Chave atual: hf_…abcd · atualizada há X”, input `type=password` (placeholder “Cole uma nova chave para substituir…” ou “Cole a chave aqui…”), botão Salvar (habilita com texto; valida ≥ 8 caracteres) e Remover (quando configurada). Após salvar/remover invalida `['settings','api-keys']` e mostra toast; a chave nunca aparece em texto claro na tela.

## 4. Workspace do projeto

### 4.1 Cabeçalho e barra de estado

- Nome do projeto (h1 24 px), abaixo descrição em `text-muted`; chips: `9:16`, `60 s`, `24 fps`. Status badge à esquerda do nome: Rascunho (neutro), Em andamento (ciano), Aguardando aprovação (âmbar), Concluído (verde), Arquivado (apagado).
- À direita: botão primário **Executar fluxo** (ícone Play). Quando o job está ativo: vira botão desabilitado “Executando… 42%” com spinner; quando parado em gate: “Aprovação pendente” (âncora para a aba Aprovações) + “Executar mesmo assim” não existe — o fluxo só avança aprovando.
- Abas com contador quando útil: `Contexto` · `Cenas (5)` · `Aprovações (1 pendente)` · `Jobs (3)`. A aba `Fluxo` só aparece com `VITE_ADVANCED_WORKFLOW=true` (modo avançado, Fase 4) e fica por último. Acima das abas, um **stepper horizontal simples** (Roteiro → Keyframes → Render → Corte final → Concluído) mostra onde o projeto está — nunca um grafo de nós.

### 4.2 Aba “Contexto” — Cofre de Contexto

Formulário em duas colunas (≥ 1280 px) com seções em cards:

1. **Briefing** — textarea grande “O que é este vídeo, em uma frase?” + campos: Objetivo, Público, Tom (select: didático, inspirador, divertido, premium, técnico, outro).
2. **Estilo visual** — textarea Estilo (referências, textura, luz), paleta (até 6 swatches hex com “+”), prompt negativo (textarea).
3. **Personagens** — lista de cards com nome, descrição e refs (o upload de referências para takes já existe desde a Fase 1; referências de personagens/produtos dentro do Cofre ficam para a Fase 3 — até lá exibir “Sem referências — planejado”); botão “Adicionar personagem”; remover com confirmação inline.
4. **Produtos** — mesma mecânica de personagens.
5. **Restrições e textos** — lista de restrições (“não mostrar X”, adicionar por Enter) e observação de que textos na tela são compostos em pós-produção.
6. **Formato** — proporção (6 botões com mini retângulo ilustrando a proporção), duração alvo (slider 5–180 s + valor), fps (24 ou 30).

- Rodapé fixo/sticky da aba: “Salvar contexto” (primário, dirty state) + “Descartar”. Se o contexto estiver coberto por aprovação vigente, exibir banner âmbar: *“Alterar o contexto invalida o roteiro aprovado e as etapas seguintes.”*
- Auto-save **não** na v1 (salvar explícito evita invalidar aprovações sem intenção).

### 4.3 Aba “Cenas”

Lista vertical de cards de cena (ordem = narrativa; arrastar ou setas ↑↓ para reordenar):

```
┌──────────────────────────────────────────────────────────────────────────┐
│ ⠿ 01  Título da cena                        0:08  [keyframe_ready]  ⋯   │
│ ┌──────────┐  Ação: ...                                                  │
│ │ keyframe │  Prompt: ...                                                │
│ │ (16:9)   │  Texto na tela: ...     Seed: 123456                       │
│ └──────────┘  [Regenerar keyframe]  [Renderizar cena]  [Editar]          │
└──────────────────────────────────────────────────────────────────────────┘
```

- **Miniatura** da keyframe (ou placeholder tracejado “Sem keyframe”) à esquerda; ao clicar abre preview ampliado em modal (imagem ou vídeo do clipe).
- **Status chips:** Rascunho (neutro) · Keyframe pronto (rosa) · Movimento ok (ciano) · QA ok (verde) · QA falhou (vermelho) · Clipe pronto (azul) · Falha (vermelho).
- **Edição inline** (expandir): título, duração (1–30 s), ação, câmera, texto na tela, narração, prompt, prompt negativo, seed (número ou “aleatório”). Salvar/Cancelar. Aviso se a edição invalidar aprovações.
- **Ações:** `Regenerar keyframe` (habilitado quando o roteiro está aprovado e não há job ativo), `Renderizar cena` (habilitado com keyframes aprovados), `Excluir` (só quando roteiro não aprovado ou com confirmação que invalida), `Repetir QA` (Fase 3).
- **Rodapé da aba:** “+ Adicionar cena manual” e botão secundário “Gerar roteiro com IA” (dispara o fluxo a partir do nó de LLM; só quando não há cenas ou com confirmação de substituição).
- **QA** quando falha: faixa vermelha com checks e notas (`checks[]` como lista com ✓/✗), botão “Ver detalhes”.

### 4.4 Aba “Aprovações”

Três cards empilhados ou em grid 3 colunas (≥1280 px), na ordem:

| Card | Ícone | O que mostra | Ação primária |
|---|---|---|---|
| **Roteiro** | `FileText` | lista compacta de cenas (título, duração, ação resumida) | **Aprovar roteiro** |
| **Keyframes** | `Image` | grade de miniaturas das cenas | **Aprovar keyframes** |
| **Corte final** | `Clapperboard` | player do vídeo final + resumo de QA por cena | **Aprovar corte final** |

Cada card tem um dos estados visuais:

- **Pendente de aprovação** (âmbar): borda `warning`, texto “Aguardando sua revisão”, botões *Aprovar* (primário/verde) e *Rejeitar* (outline danger → abre textarea de motivo).
- **Aprovado** (verde): chip “Aprovado em <data>” + hash curto em mono (`sha256: a1b2c3d4…`) com tooltip do hash completo + “Aprovar novamente” desabilitado; se o hash atual divergiu → vira automaticamente **“Aprovação invalidada”** (vermelho/âmbar) explicando o que mudou (“O conteúdo das cenas mudou depois desta aprovação.”).
- **Bloqueado** (neutro): “Disponível depois de aprovar <etapa anterior>” com cadeado.
- **Rejeitado** (vermelho): motivo mostrado; “Aprovar” continua disponível após edição.

Acima dos cards, um **stepper horizontal** (Roteiro → Keyframes → Render → Corte final → Concluído) com estados feitos/atual/pendentes; clicar leva à aba/etapa.

Microcopy de apoio em cada card: *“Você está aprovando exatamente o snapshot atual. Qualquer alteração depois disso invalida esta aprovação.”*

### 4.5 Aba “Fluxo” — modo avançado opcional (Fase 4; **não** aparece por padrão)

> **Fora da jornada padrão.** A aba só é registrada quando `VITE_ADVANCED_WORKFLOW=true`; o componente (e o `@xyflow/react`) é carregado com `React.lazy` — nada de canvas no bundle inicial. Sem a flag, o usuário de projeto nunca vê nós: acompanha tudo pelo stepper, pelas abas Cenas/Aprovações/Jobs e pelos cards de status. A execução do projeto funciona sem o canvas (o grafo padrão é criado com o projeto e pode ser alterado pela API).

Quando habilitado, replica o padrão “aba Generate simples + aba Workflow separada” validado no SwarmUI/InvokeAI:

```
┌──────────────────────────────────────────────────────────────────────────┐
│ [Restaurar padrão]  [Salvar fluxo]   zoom 100%   • alterações não salvas  │
│ ┌───────────────────────────────────────────────────────────┬───────────┐ │
│ │  canvas (grid de pontos, minimapa, controles)             │ inspetor  │ │
│ │                                                           │ 320px     │ │
│ │  [Briefing]──▶[Roteiro]──▶{Gate: Roteiro}──▶ ...          │ nó selec. │ │
│ │                                                           │ params    │ │
│ └───────────────────────────────────────────────────────────┴───────────┘ │
│ Legenda de cores  ·  Dica: arraste dos cabos para conectar  ·  Delete     │
└──────────────────────────────────────────────────────────────────────────┘
```

- **Canvas:** fundo `#0B0C10` com `Background variant="dots"` (`#2A2E3A`); nós em `surface-2` com borda `line` (2 px) e barra superior de 4 px na cor da categoria; selecionado = borda `primary` + brilho suave. Handles circulares à esquerda (target) e direita (source).
- **Card do nó (184×~84 px):** ícone 16 px na cor da categoria + label (13 px, semibold, truncado em 2 linhas) + subtítulo mono 11 px (ex.: `sdxl · 1024×1024` ou `gate · storyboard`). Canto superior direito: dot de status — cinza (ocioso), ciano pulsando (executando), verde (satisfeito), âmbar (aguardando aprovação), vermelho (falhou). Nó atual do job em execução ganha anel ciano.
- **Arestas:** linha 1.5 px `#4A5168` com “bezier suave”; selecionada = `primary`; animação tracejada só na aresta que está sendo executada.
- **Toolbar flutuante superior-esquerda (dentro do canvas):** zoom +/-, fit view, toggle minimapa. **Paleta “Adicionar nó”** (botão “+” na toolbar): menu com tipos disponíveis (Roteiro, Gate, Keyframes, Movimento, Redesenho, QA, Pós, Montagem, Nota) — clicar adiciona o nó no centro do viewport.
- **Painel `NodeInspector` (direita):** quando há nó selecionado mostra: tipo (somente leitura), label editável, campo `gate` (select de storyboard/keyframes/final, só para nós gate), formulário de `params` conforme o tipo (números com step, selects de modelo, checkboxes para flags como `regenerate`), e botão “Excluir nó”. Sem seleção: instruções curtas e resumo do fluxo (“12 nós · 11 conexões”).
- **Validação no cliente:** não permitir conectar nó a si mesmo, duplicar aresta ou criar ciclo (checagem simples de reachability); a API revalida (fonte da verdade) e devolve `WORKFLOW_INVALID` em toast + destaque no nó problemático quando possível.
- **Alterações não salvas:** indicador textual âmbar “alterações não salvas”; sair da aba com dirty state pede confirmação (modal “Descartar alterações do fluxo?”). “Restaurar padrão” pede confirmação e substitui o grafo pelo template.

### 4.6 Aba “Jobs”

- Lista (mais recente primeiro) com linha expansível: tipo (`Fluxo`/`Cena`), status, barra de progresso fina (2 px, `accent`), nó/etapa atual (`Keyframes · cena 2 de 5`), duração, tentativa.
- Expandido: **timeline de logs** (fonte mono 12 px, timestamp, nível colorido), `result` legível (ex.: “Parou aguardando aprovação do roteiro”, “2 cenas precisam de revisão de QA”), botão “Cancelar” quando `queued`/`running`.
- Atualização por polling de 2 s enquanto houver job ativo; ao concluir, invalidar queries do projeto (`project`, `jobs`, `projects`).
- Estado vazio: “Nenhum job ainda. Execute o fluxo para começar.”

### 4.7 Página “Fila de jobs” (`/jobs`)

Mesma linha de job da aba, porém global, com filtros em chips (status), select de projeto e busca por texto (tipo/ID). Tabela em desktop, cards em telas menores. Cabeçalho com contadores (na fila / rodando / concluídos hoje / falhos hoje).

### 4.8 Página “Motor” (`/engine`)

Grid de cards de status:

- **Engine / Runtime local:** modo (`mock` em âmbar com aviso “Assets simulados não servem para entrega final” / `local` em verde com “Runtime local” ou âmbar “sem modelo”), Python (`RUNTIME_PYTHON`), script, pasta de libs, dispositivo (`auto` → DirectML → CPU), orçamento de VRAM (`RUNTIME_GPU_VRAM_GB`), contexto (tokens + pasta `storage/context`), plano de memória (automático ou tier forçado), timeout, pasta de modelos e modelos instalados; botão “Testar conexão” (refetch). **Sem ComfyUI.**
- **Memória e quantização (estilo LM Studio):** texto fixo explicando a ordem automática (16/8 bits em GPU inteira → GPU parcial com VAE na CPU → RAM/CPU; depois 4/2/1 bits experimentais) e o contexto em arquivo; aviso de qualidade: 8 bits ≈ 16 bits, 4 bits degrada, 2/1 bits só ruído. O Avançado do Gerador mostra o seletor “Memória (quantização)” quando o modelo declara o parâmetro. O card Runtime local também mostra o script de áudio (`RUNTIME_AUDIO_SCRIPT`) e a linha “Modelos carregados” (quantos e tempo de ociosidade).
- **Checklist “Como habilitar um modelo real (sem ComfyUI)”:** passos numerados (instalar no Explorador; runtime Python com torch/torch-directml e `scripts/setup_runtime.ps1` — diffusers + Piper; `ENGINE_MODE=local`; modelos carregados com bits/contexto; memória GPU → GPU parcial → RAM e 16/8/4/2/1 bits; narração em CPU com voz/emoção/prosódia). Texto explicativo, sem editar `.env` pela UI (Fase 4 ganha “Copiar diagnóstico”).
- **Modelos carregados (`ModelRuntimePanel`, estilo LM Studio):** card acima do explorador com orçamento (VRAM/RAM/contexto padrão/ociosidade), lista dos modelos residentes (tier de memória, bits, tokens, VRAM/RAM estimadas, carga em s, dispositivo, scheduler, “carregado há / último uso”, badge “Gerando” quando ocupado) e ações **Ejetar** / **Ejetar todos**; vazio = texto explicando que o “Carregar…” fica no explorador e que o Gerador carrega sob demanda; avisos quando `ENGINE_MODE=mock` ou `RUNTIME_POOL_ENABLED=false`.
- **Explorador de modelos compatíveis (`ModelHub`):** filtros em chips (Todos / Recomendados / Imagem / Áudio / Instalados) + contadores (instalados/carregados). Cards por modelo instalável: nome + badges (tipo `Imagem`/`Áudio`, **Recomendado**, **Rápido/Médio**, **Em breve** se pipeline não suportado, **Carregado · N bits**, Instalado/Baixando/Falhou/Não instalado), descrição, callout **“Quando escolher:”** (`recommendation`), chips de **especialidades**, linha de metadados (peso em `formatBytes`, nº de arquivos, VRAM mín. ou “CPU — sem VRAM”, “como roda: SD 1.5 LCM / SD-Turbo / Piper TTS…”, licença, instalado há), link para o repositório de origem, barra de progresso + etapa + ETA durante o download, ações **Instalar/Retomar**, **Cancelar**, **Remover** (com confirmação) e, para modelos de imagem instalados, **Carregar…**/**Recarregar…**/**Ejetar**. Modal **Carregar**: seleção de quantização (Automático, 16, 8 recomendado, 4/2/1 experimentais com aviso de qualidade) + contexto em tokens (256–32768, padrão do sistema) + botão **Carregar modelo** com loading próprio (a carga leva ~15–20 s). Nota fixa: “o download acontece só quando você clica em Instalar; depois de instalado, gerar não usa internet”. Modelos de áudio instalados mostram “roda em CPU sob demanda a cada narração — não precisa deixar carregado”.
- **Catálogo de modelos:** total lido, quantos disponíveis, lista compacta com motivo de indisponibilidade (`MISSING_WEIGHTS`, `VRAM_INSUFFICIENT`, `PROVIDER_MISMATCH`, `PIPELINE_UNSUPPORTED`, `DISABLED`) e avisos de YAML inválido (`issues`) com o nome do arquivo e o erro — sem derrubar a página.
- **LLM:** modo, endpoint, modelo configurado.
- **QA:** modo.
- **FFmpeg:** encontrado (versão) ou ausente (card vermelho com instrução de instalação).
- **Storage:** caminho e espaço livre aproximado (se disponível) — opcional.

---

## 5. Componentes (`components/ui`)

Herdados/adaptados do `AUTOMATIZE/FRONT`:

| Componente | Variantes/notas |
|---|---|
| `Button` | `primary` (gradiente sutil ou sólido `primary`), `outline`, `ghost`, `danger`, `success`; tamanhos `sm` (h-8), `md` (h-10), `lg` (h-12); `loading` com `Loader2`; `fullWidth`. |
| `IconButton` | quadrado 36 px, ghost/outline, usado em toolbars. |
| `Card` | `rounded-2xl bg-surface border border-line shadow-card`; subcomponentes `CardHeader`, `CardTitle`, `CardContent`, `CardFooter` opcionais. |
| `Input` | label acima, hint, error, ícone à esquerda, toggle de senha; h-11; foco `ring-2 ring-primary/30 border-primary`. |
| `Textarea` | mesmas regras; `min-h` configurável; contador opcional. |
| `Select` | nativo estilizado (mais acessível e simples) com chevron. |
| `Badge` | `success`, `warning`, `danger`, `info` (ciano), `primary`, `neutral`; `size sm/md`; ponto opcional. |
| `Tabs` | controlado por rota/estado; underline animada em `primary`; contador opcional. |
| `Modal` | overlay `overlay`, card `surface` `rounded-2xl` `shadow-pop`, max-w-md/lg/xl, fecha com Esc/backdrop, foco preso. |
| `ConfirmDialog` | variante de Modal com título, descrição e ações Cancelar/Confirmar (danger quando destrutivo). |
| `Progress` | barra fina (h-1.5) `surface-3` com preenchimento `accent`; indeterminada com pulso; `value`, `estimated` (listras sutis quando é estimativa por ETA), `label`. |
| `EmptyState` | ícone em círculo `surface-2`, título, descrição, ação opcional. |
| `Skeleton` | blocos `surface-2` pulsando. |
| `Tooltip` | título nativo estilizado ou componente leve; usado em hashes/IDs. |
| `Toast` | Sonner (`richColors`, `position="top-right"`, tema escuro). |

Componentes novos do Gerador Guiado (em `components/ui` quando genéricos; em `features/generate/components` quando específicos):

| Componente | Notas |
|---|---|
| `SegmentedControl` | Grupo de botões rádio (`role="radiogroup"`, setas do teclado); usado em Qualidade e filtros. |
| `AspectRatioPicker` | Grade de botões com retângulo desenhado na proporção correta + rótulo; estado selecionado com borda `primary`. |
| `ModelCard` | Cartão selecionável (radio) com nome, descrição, badges, VRAM, ETA e estado indisponível (desabilitado com motivo + link). |
| `MediaSlot` | Área de upload/arrastar/colar (`onPaste` no slot e atalho global quando o slot está em foco): vazio (tracejado) → enviando (barra fina) → preenchido (miniatura + trocar/remover); erros inline. |
| `PromptBox` | Textarea com contador `n/max`, placeholder de exemplo, foco `primary`; acima do acordeão “Avançado”. |
| `Accordion` | Seção colapsável acessível (`aria-expanded`); usada em “Avançado”. |
| `ProgressPanel` | Bloco do take em execução: `Progress` + % em mono + etapa/mensagem + ETA/estimativa + decorrido + prévia + Cancelar. |
| `TakeCard` | Renderiza um take em qualquer estado (fila, rodando, concluído, falho, cancelado) com player/imagem, metadados e ações. |
| `Stepper` | Linha horizontal de etapas (Roteiro → Keyframes → Render → Corte final → Concluído) com estados feito/atual/pendente/bloqueado; usada no workspace do projeto. |

Regras visuais: nunca usar vermelho para “atenção” (usar âmbar); vermelho só para erro/negação destrutiva. Nunca mostrar `_id`; IDs/hashes em fonte mono truncados com tooltip. Números de seed/hash sempre copiáveis (clique copia com feedback “Copiado”).

---

## 6. Estados e feedback

### 6.1 Matriz de estados

| Situação | UI |
|---|---|
| Carregando lista/página | Skeleton com a mesma silhueta do conteúdo (cards/linhas), nunca tela em branco. |
| Erro de rede | Card inline “Não foi possível falar com o servidor local. Verifique se a API está rodando (porta 3333).” + botão “Tentar novamente”. |
| API offline | `EngineBadge` vira “API offline” (vermelho); páginas mostram card com a mensagem de rede + “Tentar novamente”; nenhuma tela de login é exibida. |
| 409 `PROJECT_LOCKED` | Toast “Já existe um fluxo rodando neste projeto.” e botão de execução vira “Executando…”. |
| 429 | Toast “Muitas requisições. Aguarde alguns segundos.” |
| Job falhou | Banner vermelho no workspace com mensagem amigável + “Ver logs”; ações de rerun apontadas. |
| Job parou em gate | Banner âmbar “Fluxo pausado: aguardando aprovação do <gate>” com botão “Revisar e aprovar” (vai para aba Aprovações). |
| Gate invalidado | Chip âmbar “Aprovação invalidada” + explicação; botão Executar orienta a aprovar de novo. |
| Engine mock | Badge âmbar persistente no topo e cards “[SIMULADO]” nas miniaturas/final. |
| Runtime local sem modelo (modo local) | Badge âmbar “Runtime local · sem modelo”; banner no Motor apontando para o Hub; cartões de modelo real mostram “ainda não foi instalado — abra Motor → Hub de modelos”. |
| Runtime local indisponível | Take falha com `ENGINE_UNAVAILABLE` e mensagem acionável (“configure RUNTIME_PYTHON”, “script não encontrado”); botão “Ver no Motor”. |
| Memória insuficiente | Take falha com `VRAM_INSUFFICIENT` e mensagem acionável (“Não foi possível carregar o modelo com a memória disponível… Tente uma quantização menor (8, 4, 2 ou 1 bits), reduza a resolução/etapas ou feche outros programas.”); sem retry automático; sugere abrir o Avançado → Memória. |
| Memória ocupada por modelos carregados | Carga/take falha com `RUNTIME_MEMORY_FULL` e mensagem “Outros modelos já carregados ocupam ~X GB de VRAM e ~Y GB de RAM — ejete um deles em Motor → Modelos carregados e tente de novo.”; o Motor mostra os carregados com **Ejetar**. |
| Narração — voz não instalada | Take falha com `MODEL_UNAVAILABLE` (“A voz … não está instalada. Instale o modelo de narração pelo Hub de modelos.”) + botão “Ver no Motor”. |
| Modelo carregado — carregando | Modal “Carregar modelo” fica com loading e botão desabilitado (~15–20 s); ao concluir, toast “carregado (N bits · X tokens · tier)” e o card passa a mostrar “Carregado · N bits” + **Ejetar**. |
| Sem projetos | Empty state com CTA “Criar primeiro projeto”. |
| Sem cenas | Empty state na aba Cenas com “Adicionar cena manual” e “Gerar roteiro com IA”. |
| Take na fila | Chip “Na fila · posição 2”, botão Cancelar; sem barra (ou indeterminada discreta). |
| Take rodando | `ProgressPanel` com % (ou “estimativa” quando `progressEstimated`), etapa, ETA, decorrido, prévia, Cancelar. |
| Take concluído | Player/imagem + metadados + ações; se `isMock`, faixa âmbar “Simulado — não use como entrega final”. |
| Take falhou | Bloco `danger-soft` com mensagem acionável, código curto em mono, “Tentar novamente” e “Ver no Motor”. |
| Take cancelado | Chip neutro “Cancelado”, sem asset. |
| Modelo indisponível | Cartão desabilitado com motivo em texto (“ainda não foi instalado — abra Motor → Hub de modelos”, “não funciona no motor atual (simulado)”, falta de VRAM) + link “Abrir Motor”. |
| Ajuste de formato | Aviso inline âmbar (`role="status"`): “Duração ajustada para 5 s — máximo deste modelo.” |
| Upload inválido | Erro inline no `MediaSlot`: “Formato não suportado. Use PNG, JPG ou WEBP até 10 MB.” |
| Fila cheia | Toast + erro no botão: “Você já tem 10 gerações ativas. Aguarde ou cancele uma.” (`429 QUEUE_LIMIT_REACHED`) |

### 6.2 Tempo e polling

- Takes: polling 1 s **apenas enquanto houver take `queued`/`running`**; caso contrário, cache normal (30 s). Ao concluir, parar o polling e invalidar `generations`, `assets` e `jobs`.
- Projeto: polling 2 s **apenas** com job ativo; caso contrário, cache de 30 s.
- Jobs: polling 2 s enquanto algum job estiver `queued`/`running`.
- Engine status: 10 s (ou sob demanda).
- Preview do take: a última prévia é buscada junto com o take (sem requisições extras por frame); throttle no servidor.
- Toasts de sucesso duram 4 s; erros 6 s (com botão de fechar).
- Nunca bloquear a UI inteira durante job; o usuário pode navegar para outras abas/páginas e acompanhar pelo badge da topbar.

---

## 7. Microcopy e tom de voz

- **Idioma:** português do Brasil, direto, sem jargão desnecessário; termos técnicos em itálico/mono quando inevitáveis (seed, hash, keyframe).
- **Verbos na ação:** “Gerar”, “Baixar”, “Repetir”, “Variar seed”, “Usar como referência”, “Salvar no projeto”, “Cancelar”, “Criar projeto”, “Executar fluxo”, “Aprovar keyframes”, “Regenerar keyframe”, “Renderizar cena”, “Restaurar padrão”.
- **Passos do gerador:** “O que você quer criar?” · “Tamanho e tempo” · “Escolha o modelo” · “Referências (opcional)” · “Descreva a cena” · “Avançado”. Resumo: “Wan 2.2 5B · 16:9 · 5 s · ~1min10”.
- **Progresso honesto (mensagens de etapa):** “Na fila…” · “Preparando o modelo…” · “Gerando frame 12/20…” · “Decodificando o vídeo…” · “Salvando o resultado…”. Quando o % é estimado: “estimativa” ao lado do ETA; nunca “99%” eterno — em erro, mostrar o erro.
- **Explicar consequências:** antes de ação que invalida aprovação: *“Isso invalida a aprovação de keyframes e do corte final. Deseja continuar?”*
- **Voz ativa e sem culpa:** em erro, dizer o que fazer (“O modelo ainda não foi instalado. Abra Motor → Hub de modelos e baixe os arquivos.” ou “O runtime local falhou (código 1). Detalhe: …”), nunca “Erro desconhecido”.
- **Promessas:** “Aprove uma vez. O vídeo sai exatamente dentro do que foi aprovado — ou refazemos antes de entregar.” Evitar “100% perfeito”, “sem falhas”, “qualidade de cinema”.
- **Mock:** “Modo simulado — os arquivos gerados são apenas para testar o fluxo e não devem ser entregues.” (selo “Simulado” no take, no player e na biblioteca).
- **Vazio:** convidativo e curto (“Nenhum projeto ainda. Crie um para transformar seu briefing em vídeo aprovado cena por cena.” · “Nada por aqui ainda. Descreva uma cena e clique em Gerar.”).

---

## 8. Acessibilidade

- Contraste mínimo AA sobre `canvas`/`surface` (ink `#F2F4F8` sobre `#0E0F13` = alto; muted `#8B93A7` sobre `#16181F` ≥ 4.5:1 para texto ≥ 13 px).
- Foco visível em todos os interativos: `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary`.
- Todos os inputs com `<label>` associado; erros ligados por `aria-describedby` e `aria-invalid`.
- Modais: `role="dialog" aria-modal="true"`, foco inicial no primeiro campo/ação não destrutiva, Esc fecha, foco preso e devolvido ao gatilho.
- Status nunca só por cor: badge/ícone + texto.
- Gerador Guiado: passos são seções com `<legend>`/heading numerado; cartões de tipo e modelo são `role="radio"` com setas; `MediaSlot` é um `<button>`/área focável com `aria-label` (“Adicionar imagem inicial”) e aceita Enter/Espaço e Ctrl+V quando em foco; avisos de ajuste em `role="status"`; barra de progresso com `role="progressbar"`, `aria-valuenow`, `aria-valuetext` (“68%, gerando frame 14 de 20”).
- Canvas (só no modo avançado): nós navegáveis por teclado (Tab), `aria-label` com tipo e estado; operações de teclado documentadas na legenda; ações essenciais também disponíveis fora do canvas (abas/ações).
- `prefers-reduced-motion`: desliga animações de pulsar/edges tracejadas, listras de estimativa e transições de layout.

---

## 9. Responsividade e impressão

- Prioridade desktop (1280–1920 px). O Gerador Guiado usa duas colunas ≥ 1024 px (formulário + takes); em 1024 px o painel de takes encolhe ou desce; no canvas avançado, o inspetor vira drawer e o grid de cards reduz para 2 colunas.
- Em mobile (<768 px): gerador vira assistente de uma etapa por vez com botão “Continuar” e resumo fixo no rodapé; takes aparecem abaixo do formulário; dashboard/projetos em 1 coluna; workspace com abas roláveis e cards empilhados; canvas (se habilitado) em modo visualização (pan/zoom) sem edição; aprovações com botões em largura total.
- Sem necessidade de impressão.

---

## 10. Estrutura de arquivos do FRONT (resumo)

```
FRONT/src/
├─ app/            App.tsx, routes.tsx, queryClient.ts
├─ components/
│  ├─ ui/          Button, Card, Badge, Modal, Progress, EmptyState, Skeleton,
│  │               SegmentedControl, AspectRatioPicker
│  └─ Logo.tsx, EngineBadge.tsx
├─ layouts/        DashboardLayout.tsx (sidebar + topbar + drawer mobile)
├─ pages/          NotFoundPage.tsx
├─ features/
│  ├─ generate/        pages/GeneratePage.tsx
│  │                   components/GenerateWizard, FormatStep, ModelStep (ModelCard inline),
│  │                              ReferenceStep, MediaSlot, PromptStep, GenerateSummary,
│  │                              TakesPanel, TakeCard, ProgressPanel
│  ├─ library/         pages/LibraryPage.tsx
│  ├─ dashboard/       pages/DashboardPage.tsx
│  ├─ projects/        pages/ProjectsPage.tsx, ProjectWorkspacePage.tsx
│  │                   components/ContextVaultTab, ScenesTab, ApprovalsTab, ProjectJobsTab
│  ├─ workflow/        (Fase 4, flag VITE_ADVANCED_WORKFLOW, lazy) WorkflowTab, WorkflowCanvas, StageNode, NodeInspector
│  ├─ jobs/            pages/JobsPage.tsx
│  └─ engine/          pages/EnginePage.tsx
├─ services/       apiClient, catalogApi, generationApi, assetApi, jobApi, engineApi
├─ stores/         generationDraftStore
├─ hooks/          useEngineStatus
├─ utils/          cn, format, mode
├─ types/          api, catalog, generation, asset, job, engine
├─ index.css       tokens Tailwind v4
└─ main.tsx
```

> **Sem `authentication/`, `AuthLayout`, `RouteGuards`, `authenticationStore` ou `UserMenu`** — o app não tem login. Componentes `SaveToProjectDialog`, `Stepper`, `Tabs` e `Tabs` de projeto entram na Fase 2; `ModelPicker` foi simplificado para a lista de `ModelCard` no passo 3.

---

## 11. Checklist de revisão de UI (definição de pronto)

- [ ] Toda tela tem estado de carregamento (skeleton) e de erro com ação.
- [ ] Nenhuma ação destrutiva sem confirmação; ações que invalidam aprovação explicam a consequência.
- [ ] Status e motor visíveis no topo (EngineBadge) em todas as telas do app.
- [ ] Hash/seed/IDs em mono, copiáveis, truncados com tooltip.
- [ ] Foco visível, labels associadas, modais com foco preso e Esc.
- [ ] Textos revisados em PT-BR, sem promessas absolutas.
- [ ] **Gerador Guiado:** dá para gerar com os padrões (sem abrir “Avançado” e sem tocar em nada além do prompt); todos os passos usam só rótulos humanos — nenhum termo `steps`, `cfg`, `sampler`, `VAE`, `latent` na visão básica; nenhuma menção a nó/canvas na jornada padrão.
- [ ] **Gerador Guiado:** modelo indisponível aparece desabilitado com motivo; troca de modelo que ajusta formato mostra aviso inline; botão Gerar desabilitado explica o motivo; referência aceita arrastar, clique e Ctrl+V; slot obrigatório vazio bloqueia com texto claro.
- [ ] **Takes:** estados fila/rodando/concluído/falho/cancelado visualmente distintos; progresso com % + etapa + ETA/“estimativa”; 100% só após arquivo salvo; prévia quando disponível; cancelar funciona; “Usar como referência” e “Repetir” funcionam; recarregar a página mantém o estado.
- [ ] Nenhum item de canvas/“Fluxo” visível na navegação padrão (só com `VITE_ADVANCED_WORKFLOW=true`); sem a flag, `@xyflow/react` não entra no bundle inicial.
- [ ] Canvas (modo avançado): conexões inválidas bloqueadas no cliente e revalidadas na API.
- [ ] Assets `mock` claramente marcados em qualquer preview (faixa + selo “Simulado” em take, player e biblioteca).
- [ ] Layout íntegro em 1440, 1280, 1024 e 390 px (gerador em duas colunas no desktop e assistente de uma etapa no mobile).
