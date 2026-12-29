# Estúdio Local — Documentação do Produto

Documentação viva do produto: um **estúdio de vídeo/imagem local com garantia de contexto**, com a **experiência mais simples possível** — o usuário escolhe o tipo (vídeo/imagem), define tamanho e tempo, escolhe o modelo, adiciona referências (opcional), escreve o prompt e acompanha a geração por uma barra de progresso. Sem nós na cara do usuário.

O código-fonte fica na raiz do projeto, em `API/` (Node.js + TypeScript) e `FRONT/` (React + Vite + TypeScript), seguindo o modelo arquitetural do projeto `../AUTOMATIZE` (Router → Controller → Service → Repository → persistência, respostas padrão, `ApiError`, env validado).

> **Direção do motor (atualizada):** **não usamos ComfyUI** nem qualquer serviço externo em tempo de geração. O **Hub de Modelos** da própria API baixa os pesos direto de repositórios públicos gratuitos (ex.: Hugging Face), e o **runtime local próprio** (`API/runtime/estudio_runtime.py`, processo Python filho com torch/diffusers + DirectML ou CPU) executa a inferência com controle total do nosso serviço. O ComfyUI aparece em `COMPARATIVO_OPEN_SOURCE.md` apenas como referência de protocolo/ideias estudadas.

## Documentos

| Documento | O que cobre |
|---|---|
| [`PLANO_DE_IMPLEMENTACAO.md`](./PLANO_DE_IMPLEMENTACAO.md) | **Plano mestre**: UX do Gerador Guiado (5 passos), especificação técnica, catálogo como dados, Hub + runtime local, fases 0–5 com tarefas e critérios de aceite, testes, riscos e estado atual. |
| [`ARQUITETURA.md`](./ARQUITETURA.md) | Stack, camadas, pastas, modelo de dados (JSON local, `tb_generations`, `projects`), máquinas de estado, hashes/gates, fluxo do take e do projeto, runtime local + Hub, API, front-end, segurança e testes. |
| [`DESIGN.md`](./DESIGN.md) | Identidade, tokens, tipografia, layout, **página Gerar (Gerador Guiado)**, workspace do projeto, Motor/Hub, componentes, estados, microcopy e acessibilidade. |
| [`REGRAS_DE_NEGOCIO.md`](./REGRAS_DE_NEGOCIO.md) | Proposta de valor, licenciamento, planos e preços, garantia de contexto, regras do gerador/takes/Hub, permissões, privacidade/LGPD, licenças de modelos e critérios de aceite. |
| [`COMPARATIVO_OPEN_SOURCE.md`](./COMPARATIVO_OPEN_SOURCE.md) | Comparação de código de ComfyUI, Opsis, SwarmUI, InvokeAI, Fooocus, WanGP, Wan e LTX: o que inspiramos, o que rejeitamos e licenças. |

## Resumo em uma frase

> O cliente aprova briefing, roteiro, keyframes e corte final. A GPU dele renderiza sem pressa. O vídeo entregue é exatamente o que foi aprovado — ou é refeito antes de entregar. Sem créditos, sem nuvem, sem fila de terceiros. E para gerar, basta escolher tipo → tamanho/tempo → modelo → referências (se quiser) → prompt.

## Decisões já tomadas

- **UX padrão (Gerador Guiado):** tipo (Vídeo/Imagem) → tamanho e tempo → modelo → referências (opcional) → prompt → gerar com barra de progresso, etapa, ETA e prévia. Takes ficam ao lado e na Biblioteca. Sem canvas na jornada padrão.
- **Sem login e sem senha:** app de uso único na máquina do cliente (usuário local fixo `local`). Sem cadastro, sessão, JWT ou tela de login; documentos guardam `userId` apenas para manter o formato aberto a uma futura edição multiusuário.
- **Motor próprio (sem ComfyUI):** `ENGINE_MODE=mock` (tudo simulado) ou `local` (runtime Python filho `runtime/estudio_runtime.py` com torch/diffusers + DirectML/CPU). O provider de cada take vem da rota escolhida pelo catálogo; em `local`, modelos só-mock continuam como “Simulado” (fallback de rascunho).
- **Hub de Modelos:** `GET /hub/models`, `POST /hub/models/:id/install` (job `model_install`), `DELETE /hub/models/:id`. O download vai direto do repositório público (`MODEL_HUB_BASE_URL`, default `https://huggingface.co`; espelho opcional) para `MODELS_DIR/<modelId>/`, com progresso, retomada (`.part` + `Range`), tamanho/sha256 e cancelamento. **Único ponto que acessa a internet, e só quando o usuário manda instalar.**
- **Catálogo como dados:** `catalog/models/<id>.yaml` com `install` (repo + arquivos) e `runtime` (`pipeline`, `precision`) para modelos reais; modelos mock usam `provider: mock`. O app não tem lógica por modelo; `pickMode`/`plan` derivam modo, tamanho, seed e ETA.
- **GPU de referência:** AMD Radeon RX 580 2048SP (**8 GB**). Primeiro modelo real: **DreamShaper 8 (SD 1.5, fp16)** — t2i e i2i validados no DirectML (512×512, 8 passos ≈ 35 s no total, carga ~10–12 s).
- **Projetos (garantia de contexto):** Cofre de Contexto, Cenas (roteiro mock ou manual), Aprovações (Roteiro, Keyframes, Corte final) por hash, Jobs e stepper. Canvas de fluxo só como modo avançado opcional na Fase 4.
- **Front-end:** React 19 + Vite + TypeScript, Tailwind CSS v4, React Router, TanStack Query, Zustand, Axios, Sonner, Lucide.
- **Back-end:** Node.js + TypeScript (ESM/NodeNext), Express 5, Zod, `yaml`, `multer`, `helmet`/`cors`/rate-limit/`compression`.
- **Banco:** arquivo JSON local (`API/storage/db.json`) com escrita atômica — sem instalar MongoDB/serviço, sem nuvem.
- **Cobrança (Fase 4):** licença self-hosted (Ed25519 + fingerprint + tolerância offline). Sem créditos por geração.
- **Não copiar da VIDEOAPI:** pool de contas de terceiros, arbitragem de cotas e preços por crédito subsidiados.

## Estado atual do código (Fases 0–3F — motor próprio completo, referências com visão, Editor e recursos estilo Maestro)

- `API/`: Express 5 + TS, persistência JSON (`generations`, `assets`, `jobs`, `projects`, `presets`, `link_references`, `editor_projects`, `characters`; segredos isolados em `storage/secrets.json`), catálogo YAML com **13 modelos**: simulados `mock-image`/`mock-video`/`mock-audio`; imagem `dreamshaper-8`, `sd15-base`, `dreamshaper-8-lcm`, `sd-turbo`, `realistic-vision-51`; vídeo `animatediff-lightning` (2–10 s em trechos de 2 s com cross-dissolve); áudio `piper-pt-br` (5 vozes) e `kokoro-pt-br` (voz feminina Dora + Alex/Santa); texto `qwen2.5-0.5b-instruct` (LLM local para roteiro/QA); visão `smolvlm-256m-instruct` (VLM local para referências, carregado só na análise e descarregado). Rotas `/health`, `/catalog/*`, `/generations` (incl. `save-to-project` e `references[]`), `/assets` (imagem/vídeo/áudio por assinatura mágica), `/references/*` (analisar imagem/vídeo/link com VLM local, anti-SSRF, cache), `/jobs`, `/engine/status` + `/engine/autotune`, `/projects/*` (incl. `run { autoApprove: true }` = Modo Diretor), `/hub/*`, `/runtime/*` (pool estilo LM Studio), `/settings/api-keys` (cofre mascarado), `/llm/enhance`, `/presets/*` (Receitas), `/editor/*` (timeline multi-faixa + exportação ffmpeg → asset `export`), `/characters/*` (biblioteca global de personagens), `/files/*`; worker embutido (jobs `workflow`, `scene`, `generation`, `model_install`, `editor_export`), **MockProvider**, pipeline de projeto em mock/LLM local, gates por hash sha256 canônico, **Hub de Modelos**, **RuntimePool**, **LocalProvider** (imagem/vídeo/áudio no runtime Python próprio com DirectML/CPU), **contexto em arquivo** (`storage/context/<scope>/<id>.jsonl`), plano de memória GPU → GPU parcial → RAM com quantização 16/8/4/2/1 bits; Editor 2.0 (transição `fade`/cross-dissolve, frame → Gerador em `POST /editor/:id/frame`, upload de trilha) e upscale 2×/4× (`POST /assets/:id/upscale`, job `asset_upscale`); Projetos com mídia real (`ENGINE_MODE=local`: keyframes DreamShaper 8, movimento AnimateDiff-Lightning, narração TTS Piper/Kokoro mixada no final, rerun real por cena, evict automático do pool e correção `QuantLinear input=`); legendas SRT (drawtext multi-linha) e dividir clipe no Editor. **96 testes API / 25 testes FRONT.**
- `FRONT/`: Vite + React 19 + Tailwind v4, layout com sidebar/topbar, telas **Gerar** (Gerador Guiado com Referências extras + VLM, Receitas, Melhorar prompt, áudio Piper/Kokoro), **Editor** (lista + timeline multi-faixa com inspetor, exportação e preview), **Biblioteca**, **Dashboard**, **Projetos** (lista + workspace com abas/stepper, Modo Diretor, biblioteca de personagens no Cofre), **Fila de jobs**, **Motor** (Auto-Tune, runtime local, modelos carregados, explorador com filtro Visão, catálogo, FFmpeg, checklist), **Configurações** (cofre de chaves de API). **21 testes Vitest.**
- Rodar: `cd API && npm run dev` (porta 3333) e `cd FRONT && npm run dev` (http://localhost:5173). Detalhes de runtime/Hub no `README.md` da raiz; arquitetura em `ARQUITETURA.md` §9.3.5–9.3.7.
