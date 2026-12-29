> **Documentação do produto Estúdio Local (API + FRONT).** Este repositório (`video-prod-local/front`) contém o **FRONT** (React + Vite + TS); a API fica em `video-prod-local/ap1`. Os docs de produto estão em `docs/` neste repositório (e no repositório da API).

# Estúdio Local

Estúdio de vídeo/imagem **local** com um fluxo simples de 5 passos, projetos com garantia de contexto por aprovação e **runtime de inferência próprio** — sem ComfyUI, sem nuvem em tempo de geração e sem banco instalado.

- **Motor próprio:** a API baixa os pesos pelo **Hub de Modelos** (direto de repositórios públicos como o Hugging Face, só quando o usuário clica em Instalar) e executa a inferência em processos **Python filhos**: imagem em `API/runtime/estudio_runtime.py` (torch/diffusers + **DirectML** na GPU AMD ou CPU) e narração em `API/runtime/estudio_audio.py` (Piper ONNX em CPU, 22 kHz).
- **Explorador de modelos compatíveis (estilo LM Studio):** lista curada com **especialidades, peso, licença, como roda e recomendação “quando escolher”** — imagem: DreamShaper 8, SD 1.5 base, DreamShaper 8 LCM (rápido), SD-Turbo (1–4 passos) e Realistic Vision 5.1 (fotorrealismo); áudio: Narrador PT-BR (Piper, 5 vozes). Filtros por recomendados/tipo/instalados; modelos de pipeline ainda não suportado aparecem “Em breve”.
- **Modelos carregados (estilo LM Studio):** botão **Carregar…** escolhe a **quantização (auto/16/8/4/2/1 bits)** e o **contexto (tokens)** e mantém o pipeline na memória entre takes; dá para carregar **vários modelos ao mesmo tempo** se couberem na VRAM/RAM (com reserva de memória) e ejetar quando quiser (ou descarregamento automático após 15 min ocioso).
- **Memória:** o modelo **não** fica limitado à VRAM. Em automático o runtime tenta 16 e 8 bits na GPU inteira → GPU parcial (VAE na CPU) → RAM/CPU, e só depois reduz para 4/2/1 bits (quantização weight-only em `runtime/estudio_quant.py`); só avisa que não foi possível carregar quando nenhum plano couber. O **contexto fica em arquivo** (`API/storage/context/*.jsonl`), não em memória.
- **Vídeo real (AnimateDiff-Lightning):** clipes de **2 a 10 s** a 8 fps (480p) a partir de texto, usando DreamShaper 8 + motion adapter Lightning (4 passos, CFG 1). Durações >2 s são montadas em trechos de 2 s (16 quadros) unidos com cross-dissolve. Validado na RX 580: 2 s ≈ 45 s com o modelo carregado (≈ 80 s no 1º take com carga); 5 s (40 quadros, 3 trechos) = 177 s. Movimento sutil (experimental, bom para paisagens/cenas simples).
- **Narração (áudio) personalizável:** dois modelos — **Narrador PT-BR (Piper)** (5 vozes: 4 pt-BR + 1 pt-PT; ~7× tempo real, 22 kHz) e **Narradora Kokoro** (Kokoro-82M, Apache-2.0; voz **feminina** Dora + masculinas Alex/Santa, 24 kHz). **8 emoções** (neutro, alegre, empolgado, sério, triste, calmo, suspense, sussurro) com **intensidade**, **velocidade**, **tom** (semitons), **volume** (dB) e **pausas entre frases**; CPU, sem VRAM, WAV. Sem clonagem de voz nesta versão.
- **LLM local para projetos (roteiro e QA):** **Qwen2.5 0.5B Instruct** (~1 GB, Apache-2.0, CPU) gera o roteiro das cenas e avalia o QA (nota + comentário, combinados com critérios objetivos) lendo o contexto do projeto em arquivo (`LLM_MODE=local` / `QA_MODE=local`). Validado: roteiro em ~25 s, QA em ~9 s por cena, fluxo completo até `completed`.
- **Referências com visão local (imagens, vídeos e links):** no passo 4 do Gerador dá para soltar **imagens e vídeos** (PNG/JPG/WEBP/GIF, MP4/WEBM/MOV/MKV/AVI até 120 MB) e colar **links** (páginas/artigos/YouTube). Um VLM pequeno local — **SmolVLM 256M Instruct** (~513 MB, Apache-2.0, CPU) — descreve a imagem, quadros extraídos do vídeo (até 3, via ffmpeg) ou a imagem de capa do link; links trazem ainda título/descrição (YouTube via oEmbed) e bloqueiam endereços locais/privados (anti-SSRF). O modelo é carregado em **um processo por análise** (≈ 1,5 s de carga) e **descarregado ao final** (não fica no pool). As descrições entram no prompt do take (a API respeita o limite de caracteres do modelo, resume/ignora com aviso). Validado na RX 580: imagem ~9 s (16,6 s no 1º uso), vídeo de 3 quadros ~15 s, link do YouTube/Wikipédia ~11–12 s.
- **Recursos estilo Maestro (tudo local, opcional):** **Configurações → Chaves de API** (cofre local mascarado em `storage/secrets.json`; token do Hugging Face opcional para modelos gated; chaves de OpenRouter/OpenAI/MiniMax/Google/Stability/ElevenLabs/Replicate para extras futuros), **Melhorar prompt** (LLM local → nuvem só se houver chave → template), **Receitas** (presets do Gerador salvos/reaplicados), **Auto-Tune** no Motor (sugestões por GPU/RAM/CPU aplicadas ao Gerador), **Modo Diretor** nos Projetos (executa roteiro → keyframes → render/QA → montagem aprovando os gates sozinho até o corte final) e **biblioteca global de personagens** (salvar/importar no Cofre de Contexto).
- **Editor (`/editor`) — timeline multi-faixa:** trilhas de **vídeo/imagens**, **títulos** (drawtext) e **áudio** (narrações + trilhas/músicas/SFX enviados pela aba Áudios) com início, duração, recorte, velocidade (0,5–2×), volume, texto e **transição** (corte seco ou fade de 0,3 s; sobreposto a outro clipe na mesma trilha vira **cross-dissolve**). Os blocos podem ser **arrastados** na timeline (encaixe de 0,25 s) além dos controles numéricos; **“Dividir”** parte o clipe selecionado em dois no meio (ajustando `trimStart` pela velocidade); “**Frame → Gerador**” extrai um frame PNG do clipe (ffmpeg) e o leva como imagem inicial para o Gerador. **Legendas (SRT):** cole o SRT ou envie um arquivo `.srt` (até 20.000 caracteres) — o composer interpreta as marcações `-->` e grava cada legenda com `drawtext` (base central, caixa semitransparente, quebra em ~42 caracteres/linha, até 4 linhas; `meta.params.subtitles` traz a quantidade). Validado real: exportação com 2 legendas (854×480 H.264+AAC, `subtitles: 2`). Exportação em MP4 H.264 (+ AAC) 480p/720p via job ffmpeg (`editor_export`), salva na Biblioteca e com player/download na própria tela. Validado real na RX 580: timeline com vídeo AnimateDiff + imagem com fade sobreposto + título + narração Kokoro exportou em 0,4 s — 854×480, 24 fps, H.264 + AAC 44,1 kHz estéreo.
- **Transcrição automática (Whisper Base) → legendas SRT no Editor:** modelo `whisper-base` (`kind: speech`, pipeline `stt`, ~290 MB, Apache-2.0, CPU; aparece no **Explorador** no filtro **Fala** e não entra no pool). `POST /editor/:id/subtitles/transcribe { clipId?, language?, save? }` transcreve um clipe de áudio da timeline (WAV lido direto; outros formatos decodificados pelo ffmpeg para 16 kHz mono) com o Whisper local em **um processo por transcrição** (≈ 1 s de carga + ≈ 1–2 s por trecho de 6 s; descarregado ao final) e devolve `{ srt, text, cues, language, model, elapsedSec, saved, clipId }`, salvando o SRT em `project.subtitles` por padrão. No Editor, o card **Legendas (SRT)** tem o botão **“Gerar do áudio (Whisper)”** (usa o clipe de áudio selecionado ou o primeiro da trilha de áudio). Modelo ausente → `409 STT_UNAVAILABLE` com instrução para instalar no Explorador. **Validado real na RX 580:** narração Kokoro de 5,76 s transcrita em **7,7 s** (“Atenção, uma história de mistério começa agora. Escute com calma.”, 2 trechos com timestamps corretos) e exportação na sequência com as legendas gravadas (`params.subtitles`).
- **Upscale 2×/4× na Biblioteca (ffmpeg/lanczos + neural opcional):** imagens viram PNG e vídeos viram MP4 H.264 com áudio preservado (fallback AAC) — job `asset_upscale` cria um novo asset `upscaled` sem alterar o original. `POST /assets/:id/upscale { factor: 2|4, engine?: 'auto'|'lanczos'|'realesrgan' }`: em **auto**, imagens usam **Real-ESRGAN ncnn Vulkan** (x4plus/x4plus-anime, 2×/4× nativos) quando `REALESRGAN_EXE` está configurado — senão ffmpeg/lanczos; vídeos sempre ffmpeg/lanczos. Se o Real-ESRGAN falhar em auto, cai para lanczos com aviso no job; `engine: 'realesrgan'` explícito sem exe/modelo → `400` (imagem) ou `400` para vídeo. Validado real: PNG 512×288 → **1024×576 em 9,2 s com Real-ESRGAN x4plus** (`meta.params.engine='realesrgan'`, provider `realesrgan`) e fallback lanczos em 0,2 s sem exe; vídeo 160×90 → 640×360 4×. Áudio e SVG simulado não são ampliados (erro claro). Status do upscaler aparece no Motor (FFmpeg) via `/engine/status.upscaler`.
- **Medido na RX 580 8 GB (512×512, 4 passos):** 16 bits ~28 s total; **8 bits ~38 s e visualmente igual ao 16 bits**; 4 bits experimental (degradado); 2 e 1 bits só ruído (diagnóstico). `gpu_partial` e `ram` (CPU) também validados. Pool real: DreamShaper 8 carregado com 8 bits em 18,1 s; mesmo load em 0,01 s; take reutilizando o modelo. Vídeo real: SD-Turbo 2 passos em 21 s; DreamShaper 8 LCM 4 passos t2i 34 s / i2i 7 s; AnimateDiff 2 s em 43,5 s (modelo carregado). Áudio real: Piper 13,65 s de narração em 3,3 s; Kokoro `pf_dora` 6,68 s em 8,1 s.
- **Instalador Windows + produção local em um só endereço (Fase 4):** `API/scripts/install.ps1` (Node 20+ → `npm install`/`build` da API e do FRONT → `setup_runtime.ps1` → cria `API/.env` com `ENGINE_MODE=local`, `SERVE_FRONT=true`, `RUNTIME_PYTHON` → gera `Iniciar Estudio Local.bat`). Com `SERVE_FRONT=true` a própria API serve o FRONT compilado em `http://localhost:3333` (rotas da SPA caem em `index.html`; `/api` e `/files` iguais). Guia completo em [`docs/INSTALACAO.md`](./docs/INSTALACAO.md).
- **Licença offline Ed25519 (Fase 4, informativa nesta versão):** chave `EL1.<payload>.<assinatura>` assinada com Ed25519 (payload com titular, plano `trial|pro|team`, emissão, expiração opcional, vínculo opcional à impressão digital da máquina e recursos); validação 100% local sem internet; ativação em **Configurações → Licença** (`GET/POST/DELETE /api/v1/license`; `storage/license.json`; `storage/keys/` gitignored para a chave privada). Ferramentas: `node scripts/license-keygen.mjs` e `node scripts/license-sign.mjs`. `LICENSE_ENFORCEMENT=off` (padrão) não bloqueia nenhum recurso; `LICENSE_PUBLIC_KEY` sobrescreve a chave pública padrão. Validado real: emissão via script, ativação pela API (plano pro, 30 dias, vinculada à máquina `D682-43E8-43BB-0FA5`), consulta e remoção.
- **Sem login/senha** (usuário local único), **sem banco instalado** (persistência em `API/storage/db.json`).
- **GPU de referência dos testes:** AMD Radeon RX 580 2048SP (**8 GB**). Benchmark real: DreamShaper 8 (SD 1.5, fp16) — carga ~10–12 s; **512×512, 8 passos ≈ 35 s no total**.
- Documentação em [`docs/README.md`](./docs/README.md).

## Estrutura

```
VIDEOS E POSTS/
├─ API/                  # Node 20+ · Express 5 · TypeScript (ESM) · persistência JSON · worker embutido
│  ├─ catalog/models/    # catálogo como dados (mock-image, mock-video, dreamshaper-8)
│  ├─ runtime/           # estudio_runtime.py (runtime próprio) + pylibs/ (diffusers isolado, gitignored)
│  ├─ models/            # pesos baixados pelo Hub (gitignored)
│  └─ scripts/setup_runtime.ps1  # prepara o runtime/pylibs num Python com torch (+ DirectML)
├─ FRONT/                # React 19 · Vite · TypeScript · Tailwind v4 · TanStack Query · Zustand
├─ docs/                 # arquitetura, plano, design, regras de negócio, comparativo open-source
└─ README.md
```

## Como rodar (desenvolvimento)

Requisitos: Node 20+ e ffmpeg no PATH. Para **geração real** (ENGINE_MODE=local): um Python com `torch` (no Windows/AMD, `torch-directml`), configurado em `RUNTIME_PYTHON` no `API/.env`, e as bibliotecas do runtime em `API/runtime/pylibs` (veja abaixo).

```bash
# Terminal 1 — API (http://localhost:3333)
cd API
npm install
npm run dev

# Terminal 2 — FRONT (http://localhost:5173)
cd FRONT
npm install
npm run dev
```

Abra **http://localhost:5173** — o app cai direto em **Gerar** (sem login).

### 1) Preparar o runtime local (uma vez)

```powershell
cd API
powershell -ExecutionPolicy Bypass -File scripts\setup_runtime.ps1 -PythonExe "D:\Krita_AI_Server\python\python.exe"
```

O script instala `diffusers 0.31.0 + transformers 4.46.3 + huggingface_hub + tokenizers + accelerate + safetensors` (imagem, vídeo, LLM e visão), `piper-tts 1.9.3 + pathvalidate` (voz Piper) e `kokoro-onnx 0.7.0 + espeakng-loader 0.2.4 + phonemizer 3.6.0` (voz Kokoro) em `API/runtime/pylibs` (isolado; **não** instala ComfyUI). O `torch` e o `onnxruntime` usados são os do interpretador em `RUNTIME_PYTHON` (nesta máquina: Python 3.10 do DirectML com torch 2.4.1 + torch-directml 0.2.5 + onnxruntime 1.23.2).

### 2) Instalar um modelo (pelo app)

Em **Motor → Explorador de modelos compatíveis**, veja especialidades, peso e recomendação de cada modelo e clique em **Instalar** — ex.: *DreamShaper 8 (SD 1.5)* (~2,1 GB, 13 arquivos fp16) ou *Narrador PT-BR (Piper)* (~316 MB, 5 vozes). O download é feito pela própria API direto do repositório público (ex.: `https://huggingface.co/Lykon/dreamshaper-8/...`), com barra de progresso, retomada (`.part` + `Range`), verificação de tamanho/sha256 e cancelamento. Os arquivos vão para `API/models/<modelo>/`. Depois de instalado, use **Carregar…** no cartão do modelo (imagem) para escolher bits/contexto, ou simplesmente gere um take (o Gerador carrega sob demanda).

### 3) Ativar o motor real

No `API/.env`:

```ini
ENGINE_MODE=local                 # mock = tudo simulado | local = runtime próprio (modelos "Simulado" seguem como rascunho)
RUNTIME_PYTHON=D:/Krita_AI_Server/python/python.exe
RUNTIME_DEVICE=auto               # auto (DirectML → CPU) | dml | cpu
RUNTIME_GPU_VRAM_GB=8             # orçamento de VRAM p/ o plano de memória (0 = desconhecido)
RUNTIME_CONTEXT_TOKENS=2048       # orçamento de contexto por take (conteúdo em arquivo)
```

Reinicie a API. No Gerador, os modelos reais instalados ficam disponíveis: imagem em **texto→imagem** e **imagem→imagem** (DreamShaper 8, SD 1.5 base, DreamShaper 8 LCM, SD-Turbo, Realistic Vision 5.1) e **Áudio (narração)** com o Narrador PT-BR (Piper). Os modelos `mock-image`/`mock-video`/`mock-audio` continuam como “Simulado” (útil para rascunho). No modo `mock`, os modelos reais aparecem indisponíveis (“não funciona no motor atual (simulado)”).

### Variáveis principais (API/.env)

| Variável | Default | Para quê |
|---|---|---|
| `PORT` | `3333` | porta da API |
| `DATA_FILE` | `storage/db.json` | “banco” em arquivo JSON (`:memory:` só em testes) |
| `STORAGE_DIR` | `storage` | uploads, takes, projetos e temporários |
| `CATALOG_DIR` | `catalog` | modelos em `catalog/models/*.yaml` |
| `MODELS_DIR` | `models` | pesos baixados pelo Hub (`models/<modelId>/...`) |
| `ENGINE_MODE` | `mock` | `mock` (simulado) · `local` (runtime próprio) |
| `MODEL_HUB_BASE_URL` / `MODEL_HUB_MIRROR_URL` | `https://huggingface.co` / vazio | origem dos downloads (único acesso à internet, e só ao instalar) |
| `RUNTIME_PYTHON` / `RUNTIME_SCRIPT` / `RUNTIME_AUDIO_SCRIPT` / `RUNTIME_LLM_SCRIPT` / `RUNTIME_VLM_SCRIPT` / `RUNTIME_LIBS_DIR` | `python` / `runtime/estudio_runtime.py` / `runtime/estudio_audio.py` / `runtime/estudio_llm.py` / `runtime/estudio_vlm.py` / `runtime/pylibs` | processos Python filhos (imagem/vídeo, áudio, LLM, visão) e bibliotecas isoladas |
| `LLM_MODE` / `QA_MODE` / `LLM_MODEL` | `mock` / `mock` / `qwen2.5-0.5b-instruct` | roteiro e QA dos projetos: `local` usa o LLM local (instale pelo Explorador) |
| `VLM_MODEL` / `REFERENCE_MAX_FRAMES` / `RUNTIME_VLM_TIMEOUT_MS` | `smolvlm-256m-instruct` / `3` / `180000` | modelo de visão que analisa referências (imagem/vídeo/link) — carregado só na análise e descarregado; quadros por vídeo; timeout |
| `RUNTIME_STT_SCRIPT` / `RUNTIME_STT_TIMEOUT_MS` / `STT_MODEL` | `runtime/estudio_stt.py` / `600000` / `whisper-base` | transcrição (fala→texto) para gerar legendas SRT no Editor — um processo por transcrição, carregado só na hora e descarregado |
| `UPLOAD_MAX_VIDEO_MB` | `120` | limite de upload de vídeos/áudios de referência (imagens seguem em `UPLOAD_MAX_IMAGE_MB`) |
| `LICENSE_PUBLIC_KEY` / `LICENSE_ENFORCEMENT` | vazio (pública padrão) / `off` | licença offline Ed25519: chave pública (SPKI PEM; aceita `\n` literal) e modo `off` (informativo) · `warn` · `strict` (reservado) |
| `SERVE_FRONT` / `FRONT_DIST_DIR` | `false` / `../FRONT/dist` | `true` = a API serve o FRONT compilado em `http://localhost:3333` (usado pelo instalador) |
| `REALESRGAN_EXE` / `REALESRGAN_MODELS_DIR` / `REALESRGAN_MODEL` | vazio / vazio (`<pasta do exe>/models`) / `realesrgan-x4plus` | upscale neural opcional de imagens (Real-ESRGAN ncnn Vulkan); vazio = só ffmpeg/lanczos |
| `RUNTIME_DEVICE` | `auto` | DirectML (GPU) com fallback para CPU |
| `RUNTIME_POOL_ENABLED` / `RUNTIME_IDLE_UNLOAD_MS` | `true` / `900000` | modelos carregados na memória entre takes (estilo LM Studio) e descarregamento de ociosos (15 min; 0 = nunca) |
| `RUNTIME_GPU_VRAM_GB` | `8` | orçamento de VRAM para o plano de memória (`0` = desconhecido) |
| `RUNTIME_CONTEXT_TOKENS` | `2048` | orçamento de contexto por take; conteúdo em arquivo (`storage/context`) |
| `RUNTIME_FORCE_TIER` | vazio | diagnóstico: força `gpu_full` · `gpu_partial` · `gpu_blocks` (experimental) · `ram` |
| `FFMPEG_PATH` | `ffmpeg` | vídeo mock, montagem de projetos, pós, quadros de vídeo de referência e exportação do Editor |
| `UPLOAD_MAX_IMAGE_MB` / `QUEUE_MAX_ACTIVE_PER_USER` | `10` / `10` | limites de upload de imagem e de takes ativos |
| `WORKER_ENABLED` / `WORKER_POLL_MS` / `MAX_CONCURRENT_JOBS` | `true` / `400` / `1` | worker embutido (1 job por vez na GPU) |

No `FRONT/.env`: `VITE_API_URL=` (vazio usa o proxy do Vite para `/api` e `/files` em `localhost:3333`) e `VITE_ADVANCED_WORKFLOW=false`.

> `API/.env`, `FRONT/.env`, `API/models/`, `API/runtime/pylibs/` e `API/storage/` são gitignored. Nunca coloque chaves reais em `.env.example` ou nos docs.

## O que já funciona

**Gerador Guiado (`/generate`)**
- Tipo (**Vídeo / Imagem / Áudio (narração)**) → proporção/qualidade/duração (no áudio vira nota: duração vem do texto) → modelo (cartões com VRAM, ETA, “Simulado”/real, motivo quando indisponível) → referências opcionais (arrastar, clique, Ctrl+V ou biblioteca) + **Referências extras** (imagens/vídeos/links analisados pelo VLM local; o botão “Analisar”/upload automático descreve e inclui no prompt com toggle “No prompt”) → prompt/texto + **Melhorar prompt** + **Avançado** (seed, passos, CFG, força i2i, negativo e **memória/quantização** `auto`/16/8/4/2/1 bits) → Gerar. **Receitas** no topo salvam/reaplicam configurações. No áudio, o passo 5 mostra **Texto da narração** + **Voz e emoção** (voz, emoção, intensidade, velocidade) e “Avançado (tom, volume e pausas)”.
- Takes ao vivo: fila, progresso % + etapa + ETA (rotulado “estimativa” quando vem do ETA), cancelar, baixar, repetir (mesma seed), variar seed, usar imagem como referência, **salvar no projeto** (keyframe/clipe/referência), excluir.
- **Real (imagem, `ENGINE_MODE=local`):** texto→imagem e imagem→imagem em PNG na GPU via runtime próprio, com progresso real por passo; `meta.mock=false`, `provider=local`, dispositivo/seed/steps/plano de memória/quantização/contexto no asset; takes reutilizam o modelo carregado no pool (`meta.reusedLoadedModel`, `modelLoadedAt`). O contexto de cada take é gravado em `storage/context/takes/<id>.jsonl`. Vídeo real fica para o próximo passo (vídeo mock continua disponível como “Simulado”).
- **Real (vídeo, `ENGINE_MODE=local`):** AnimateDiff-Lightning gera MP4 H.264 480p (8 fps) de 2 a 10 s com progresso por trecho/passo, player no take e na biblioteca, `meta.frames/segments/durationSec/nativeWidth` etc. Modelo salvo no pool (reutilizado entre takes).
- **Real (áudio, `ENGINE_MODE=local`):** narração em WAV (Piper 22 kHz ou Kokoro 24 kHz) com voz/emoção/velocidade/tom/volume/pausas aplicados, player `<audio>` no take e na biblioteca (filtro “Áudios”), `meta.engine/voice/emotion/durationSec/chars`, `kind: take_audio`.

**Projetos (`/projects`, `/projects/:id`) — garantia de contexto**
- Cofre de Contexto, cenas (roteiro IA mock ou manual), gates por hash **Roteiro → Keyframes → Corte final** (aprovar/rejeitar/invalidação em cascata), workflow interno validado, stepper e abas Contexto/Cenas/Aprovações/Jobs.
- Fluxo mock idempotente até `final.mp4` (ffmpeg), rerun por cena (`keyframe`/`render`), “Salvar no projeto” com cópia do arquivo, `CONFLICT`/`replace`, vínculo `generation.projectId` e invalidação por hash.
- **Modo Diretor** no cabeçalho do projeto: enfileira o fluxo com `autoApprove: true` e o runner aprova cada gate sozinho quando o snapshot está completo (`approvedBy: director`) até `completed`. O modo manual continua parando nos gates. **Biblioteca global de personagens** no Cofre de Contexto (salvar/importar por projeto).
- **Projetos com mídia real (`ENGINE_MODE=local`):** quando há modelos reais instalados, o fluxo dos Projetos gera **keyframes reais** (DreamShaper 8 e afins, 512 px no formato do projeto, 8 passos, 8 bits), **movimento real** por cena (AnimateDiff-Lightning, 2–10 s, 8 fps) e **narração TTS local** por cena (Piper/Kokoro) mixada em AAC no vídeo final (`apad + shortest` preservando a duração); o redesenho/pós reaproveitam o clipe real (mantendo `meta.mock=false`). O projeto alterna modelo de imagem → vídeo: se o pool recusar por memória (`RUNTIME_MEMORY_FULL`), o runner ejeta os modelos carregados e tenta de novo uma vez; o nó de pós-produção tem `tts: true` por padrão (fallback silencioso se o TTS falhar). Validado real na RX 580: projeto de 1 cena (2 s) com **Modo Diretor** → keyframe 512×288 PNG (DreamShaper 8, 8 bits), vídeo 854×480 2 s (AnimateDiff 8 bits), narração Piper, final 854×480 H.264 + AAC 44,1 kHz 2,0 s (`mock=false`, `params.narration=true`, `params.real=true`) em 106 s (vídeo já estava com keyframe pronto; inclui ~45 s de carga do AnimateDiff). Corrigido no caminho: `QuantLinear.forward` agora aceita `input=` (chamada do AnimateDiff em 8 bits). **Rerun por cena (`stage: keyframe|render`) também usa mídia real:** validado na RX 580 rerun de `render` (AnimateDiff 8 bits, 99 s incluindo ~48 s de carga) gerando novo clipe `mock=false`/`provider=local`; teste cobre rerun de render e de keyframe reais.

**Referências extras (passo 4 do Gerador)**
- Upload de imagem/vídeo/áudio validado por assinatura mágica (não confia no header), limite por tipo (10 MB imagem / 120 MB vídeo/áudio) e análise pelo VLM local em processo único (carrega → descreve → descarrega). Cache da análise no `asset.meta.analysis` (com `force` para reanalisar). Links: título/descrição/imagem de capa + análise visual; YouTube via oEmbed; bloqueio de localhost/IPs privados e protocolos não-http; a imagem de capa nunca é analisada se o VLM não estiver instalado (o link fica com engine `metadata` + aviso). `POST /generations` aceita `references[]` e anexa “Reference details: …” ao prompt respeitando o limite do modelo; narração ignora referências com aviso.

**Editor (`/editor`, `/editor/:id`)**
- Projetos com proporção (16:9, 9:16, 1:1, 4:3, 3:4, 21:9), resolução (480p/720p) e fps (24/30). Biblioteca lateral com takes/referências e envio de trilha/música/SFX (aba Áudios); timeline com faixas Vídeo, Títulos e Áudio; blocos **arrastáveis** (encaixe de 0,25 s) e selecionáveis, com início, duração, trecho inicial, velocidade, volume, texto/tamanho/posição, **transição** (corte seco ou fade 0,3 s com alpha; sobreposto = cross-dissolve), **Dividir** (tesoura), duplicar/remover/adiantar/atrasar e **Frame → Gerador** (POST `/editor/:id/frame` → asset `reference` PNG e rascunho do Gerador com aquela imagem inicial). **Legendas (SRT):** colar/enviar `.srt` ou **“Gerar do áudio (Whisper)”** (transcrição automática local via `POST /editor/:id/subtitles/transcribe`; usa o clipe de áudio selecionado ou o primeiro da trilha), gravadas no vídeo exportado com drawtext (`params.subtitles`). Exportação como job `editor_export` (worker → ffmpeg filter_complex: overlays, drawtext, atempo, volume, adelay, amix, alimiter) gera asset `export` na Biblioteca; preview e download na própria tela. **Biblioteca:** botões 2×/4× (upscale ffmpeg/lanczos; asset `upscaled` na Biblioteca).

**Configurações (`/settings`)**
- **Licença:** card com status (Sem licença / Ativa / Avaliação / Expirada / Inválida), mensagem da API, impressão digital da máquina (com botão Copiar), dados da licença (titular, plano, ID, emissão, validade/dias restantes, vínculo, recursos, modo de exigência), textarea para colar a chave `EL1.…`, botões **Ativar licença** e **Remover licença**, e nota sobre emissão via scripts. Nesta fase a licença é informativa (sem bloqueio).
- Cofre de chaves de API (Hugging Face, OpenRouter, OpenAI, Anthropic, Google Gemini, MiniMax, Stability AI, ElevenLabs, Replicate) agrupado por categoria; salvar/remover; a API nunca devolve a chave (só `configured`/`masked`). O token do Hugging Face é enviado apenas para hosts `*.huggingface.co` nos downloads do Hub.

**Máscara de recursos Maestro-like**
- `POST /llm/enhance` (Melhorar prompt: local → nuvem com chave → template), `GET/POST/DELETE /presets` (Receitas), `GET /engine/autotune` (Auto-Tune por VRAM/RAM/CPU, card no Motor com “Aplicar no Gerador”), `POST /projects/:id/run { autoApprove: true }` (Modo Diretor), `GET/POST/PATCH/DELETE /characters` (biblioteca global de personagens com referências visuais).

**Motor (`/engine`)**
- Runtime local (Python/script de imagem e de áudio/libs/dispositivo/orçamento de VRAM/contexto/pool/pasta de modelos), **Modelos carregados** (bits/contexto/VRAM/RAM estimadas, ocupado, carregado/último uso, Ejetar/Ejetar todos), **Explorador de modelos compatíveis** (filtros Todos/Recomendados/Imagem/Áudio/Instalados, especialidades, peso, licença, como roda, “quando escolher”, origem, instalar/retomar/cancelar/remover, carregar/recarregar/ejetar com modal de bits+contexto), catálogo com `issues`, FFmpeg, storage, fila e checklist. Nenhum ComfyUI.

Auto-Tune no topo do Motor (sugestões de quantização, duração de vídeo, resolução, vozes, modelo de visão e transcrição conforme o hardware, com botão “Aplicar no Gerador”), filtros “Visão” e “Fala” no Explorador e notas para modelos de visão/fala/LLM/áudio (carregados sob demanda, fora do pool).

**Outras telas:** Editor (`/editor`), Biblioteca (inclui vídeos `export` do Editor), Dashboard, Fila de jobs (takes, fluxo, cena, instalação de modelo, exportação do Editor), Motor, Configurações (`/settings`).

## Testes e qualidade

```bash
cd API   && npm run typecheck && npm test && npm run catalog:lint && npm run build
cd FRONT && npm run typecheck && npm test && npm run build
```

- API: **103 testes** (node test runner + `tsx`): catálogo/plan (modelos de imagem/vídeo/áudio/texto/visão/fala e `hubFileUrl` com repo por arquivo), JsonDatabase, MockProvider (imagem/vídeo/áudio simulado), projetos (hash/gates/workflow/fluxo/rerun/save-to-project), **Hub de modelos** (download HTTP real contra um hub fake local, hash, duplicado, remoção, disponibilidade), **LocalProvider** (processo Python filho fake), **plano de memória** do runtime + **segmentos de vídeo** (16 quadros com sobreposição preservando o total), **contexto em arquivo** (JSONL do take/projeto, idempotência, dedupe de snapshot, traversal), **modelos carregados** (`runtimePool.test.ts` com runtime fake `--serve`: imagem e vídeo, reuso, multi-modelo/budget `RUNTIME_MEMORY_FULL`, recarga, ejeta, cancelamento), **áudio** (`audio.test.ts`: Piper/Kokoro, mock/local/erro/pool), **LLM local** (`llmLocal.test.ts` com runtime fake: `runLocalLlm`, roteiro e QA no projeto com contexto em arquivo, `LLM_UNAVAILABLE`, Melhorar prompt local; `llmStructured.test.ts`: JSON tolerante, normalização de cenas, QA objetivo + LLM), **referências/VLM** (`references.test.ts` com `fake_vlm_runtime.py`: upload por assinatura mágica de imagem/vídeo/áudio, análise/cache/force, VLM ausente, limites por tipo, bloqueio de links locais/privados, parse de metadados/parágrafo, lista/remoção de links, referências no prompt com limite/deduplicação e aviso em áudio), **chaves de API/Receitas/Melhorar prompt/Auto-Tune** (`settingsLlmPresets.test.ts`: cofre mascarado, token HF só em huggingface.co, CRUD de presets, template, autotune), **Editor** (`editor.test.ts`: CRUD/validação das 3 trilhas, transição `fade`, legendas SRT (validação de tamanho + exportação com `params.subtitles=2`), frame de vídeo → asset `reference` PNG e exportação ffmpeg real gerando MP4 H.264/AAC com 854×480, 24 fps, texto e áudio; `editorComposer.test.ts`: `parseSrt` tolerante a BOM/CRLF/tags/milissegundos), **upscale** (`upscale.test.ts`: validações de áudio/fator/inexistente/engine + `getRealesrganInfo` (exe/modelos `.param`/`.bin`)/engine realesrgan em vídeo recusado + imagem 2× e vídeo 4× reais via job `asset_upscale`), **Modo Diretor** (`director.test.ts`: `autoApprove` percorre até `completed` aprovando os 3 gates; sem a flag continua pausando), **Projetos com mídia real** (`projectsReal.test.ts` com `fake_project_runtime.py` + `fake_audio_runtime.py`: `ENGINE_MODE=local` gera keyframe e vídeo reais (mock=false), QA objetivo, narração TTS mixada no final e `params.real/narration`; inclui rerun de cena `render` e `keyframe` reais), **transcrição/STT** (`editorStt.test.ts` com `fake_stt_runtime.py`: `subtitles/transcribe` gera e salva SRT, `save:false`, clipes inválidos/inexistentes, `STT_UNAVAILABLE` sem modelo, modelo de fala recusado no pool), **personagens** (`characters.test.ts`), **licença offline** (`license.test.ts`: status sem licença + fingerprint, ativação pro vinculada à máquina com persistência em `storage/license.json`, trial, remoção, formatos/assinaturas inválidas, payload adulterado, máquina diferente, expirada e `verifyLicenseKey` com relógio injetado), **produção local** (`serveFront.test.ts`: `SERVE_FRONT` serve index/assets/fallback da SPA sem afetar `/api` e `/files`), recuperação de órfãos no boot. Testes de vídeo/ffmpeg/edição fazem skip se o ffmpeg não existir.
- FRONT: **25 testes** (Vitest): `format`, `pickMode`, `utils/project` (gates/stepper), `utils/audio` (specs de narração, defaults, conversão tipada, rótulos) e `utils/editor` (divisão de clipes com trim/velocidade e contagem de legendas SRT).

## Próximos passos

1. **Projetos:** voz/emoção de narração por personagem, arquivo SRT automático a partir das narrações e levar o resultado do projeto direto para uma timeline do Editor; redesenho real (img2img/ControlNet) opcional.
2. **Editor:** faixa de imagem em tela cheia/overlay com posição, tradução de legendas para outros idiomas e corte por “tesoura” em ponto livre/playhead.
3. **Nuvem opcional (só com chave + autorização):** provider de vídeo MiniMax H3/Hailuo via API (o H3 local exige NVIDIA/CUDA e dezenas de GB — inviável na RX 580 8 GB), imagem (Stability/Google) e vozes (ElevenLabs) usando o cofre de Configurações.
4. **Música/efeitos sonoros locais:** integrar um modelo pequeno de geração de música/SFX em CPU (o Editor já aceita upload de trilhas WAV/MP3/OGG/FLAC/M4A na timeline).
5. **Fase 4 (restante)** — modo de exigência `strict` com bloqueio gradual por recurso, empacotamento `.exe`/instalador com assinatura de código e ativação de `SERVE_FRONT` por padrão no instalador (já implementado: instalador `.ps1`, `SERVE_FRONT`, licença offline Ed25519 e página em Configurações).
6. **Fase 5** — TTS/legendas no Editor (já há legendas/STT), YouTube (OAuth do cliente), backup/restore pela UI.
