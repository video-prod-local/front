# Instalação, produção local e licença — Estúdio Local

Guia prático para preparar o Estúdio Local em uma máquina Windows (desenvolvimento ou uso no dia a dia) e para emitir/ativar licenças offline Ed25519.

## 1. Requisitos

- **Windows 10/11** (o runtime local também funciona em Linux/macOS com ajustes de caminho/Python).
- **Node.js 20+** e **npm** no PATH.
- **ffmpeg** no PATH (ou `FFMPEG_PATH` no `API/.env`). O build *essentials* do gyan.dev já inclui `drawtext` (usado nos títulos/legendas).
- **Python 3.10/3.11** com `torch` — no Windows com GPU AMD, `torch-directml` (ex.: `D:\Krita_AI_Server\python\python.exe`). `onnxruntime` para Piper/Kokoro. O script `scripts/setup_runtime.ps1` instala as demais bibliotecas isoladas em `API/runtime/pylibs` (diffusers, transformers, piper-tts, kokoro-onnx, etc.) sem tocar no Python global e sem ComfyUI.
- Espaço em disco: ~3–4 GB para código/dependências + espaço para os modelos baixados pelo Hub (opcional: cada modelo é baixado só quando você instalar pelo Explorador).

## 2. Instalação rápida (Windows)

Na pasta `API/`:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\install.ps1 -PythonExe "D:\Krita_AI_Server\python\python.exe"
```

O `install.ps1`:
1. confere Node 20+ e npm;
2. roda `npm install` e `npm run build` na API e no FRONT;
3. prepara `API/runtime/pylibs` via `setup_runtime.ps1` (use `-SkipRuntime` para pular se já tiver o runtime pronto);
4. cria `API/.env` a partir do `.env.example` se ainda não existir, com `ENGINE_MODE=local`, `RUNTIME_PYTHON=<PythonExe>` e `SERVE_FRONT=true`;
5. cria **`Iniciar Estudio Local.bat`** na raiz do projeto (`VIDEOS E POSTS/`).

Opções: `-SkipRuntime`, `-SkipBuild`, `-PythonExe <caminho>`.

Para usar:

1. Dê dois cliques em **`Iniciar Estudio Local.bat`** — ele sobe a API compilada em `http://localhost:3333` e abre o navegador. Com `SERVE_FRONT=true`, a própria API serve o FRONT (`FRONT/dist`) e as rotas da SPA caem em `index.html`; `/api/*` e `/files/*` continuam iguais.
2. Em **Motor → Explorador de modelos**, instale os modelos que quiser (download direto do Hugging Face pelo Hub, com retomada/verificação). Depois de instalados, gerar não usa internet.
3. Para roteiro/QA reais nos Projetos, ajuste `LLM_MODE=local` e `QA_MODE=local` no `API/.env` (Qwen2.5 0.5B instalado pelo Explorador) e reinicie o `.bat`.

> Se o `API/.env` já existia, o instalador **não sobrescreve** — só avisa. Ajuste manualmente `ENGINE_MODE=local`, `SERVE_FRONT=true`, `RUNTIME_PYTHON=...` e `FRONT_DIST_DIR=../FRONT/dist` se quiser o app em um único endereço.

## 3. Instalação manual (desenvolvimento)

```bash
# Terminal 1 — API (http://localhost:3333; tsx watch)
cd API
npm install
npm run dev

# Terminal 2 — FRONT (http://localhost:5173; proxy /api e /files para 3333)
cd FRONT
npm install
npm run dev
```

Rode `powershell -ExecutionPolicy Bypass -File scripts\setup_runtime.ps1 -PythonExe <python>` uma vez para preparar `API/runtime/pylibs`. Copie `API/.env.example` para `API/.env` e ajuste `RUNTIME_PYTHON`, `ENGINE_MODE=local`, `RUNTIME_GPU_VRAM_GB=8`, etc.

## 4. Produção local em um único endereço (`SERVE_FRONT`)

- `SERVE_FRONT=true` → a API serve `FRONT/dist` (caminho configurável em `FRONT_DIST_DIR`, padrão `../FRONT/dist`) em `http://localhost:3333`.
- Rotas da SPA (`/generate`, `/editor`, `/projects/...`, `/settings`…) devolvem `index.html`; `/api/*` e `/files/*` não são interceptados e seguem com o comportamento normal (inclusive 404 em JSON).
- Sem `FRONT/dist`, as rotas desconhecidas continuam em 404 JSON.
- Para atualizar: `cd FRONT && npm run build` e reinicie o `.bat`/servidor. Para atualizar a API: `cd API && npm run build`.

## 5. Backup e restauração

Tudo que é seu fica em:

- `API/storage/db.json` — projetos, takes, receitas, personagens, editor, links de referência, jobs;
- `API/storage/assets/local/` — arquivos (uploads, takes, exportações do Editor, upscales, frames);
- `API/storage/context/` — contexto em arquivo (JSONL) de takes/projetos;
- `API/storage/secrets.json` — cofre de chaves de API (opcional; fora do git);
- `API/storage/license.json` — licença ativada (opcional);
- `API/storage/keys/` — chave **privada** de licença (se você gerou com `license-keygen.mjs`; **nunca** versione/backup em local público);
- `API/models/` — pesos baixados pelo Hub (podem ser rebaixados; não precisa copiar no backup se quiser economizar espaço).

Para backup, feche a API e copie `API/storage` (e, se quiser, `API/models` e `API/.env`). Para restaurar, feche a API e recoloque as pastas/arquivos.

## 6. Licença offline (Ed25519)

A licença é um texto assinado que a API valida **sem internet**, com a chave pública configurada. Nesta fase (`LICENSE_ENFORCEMENT=off`, padrão) a licença é **informativa**: nenhum recurso é bloqueado sem licença; a UI mostra status/ativação em **Configurações → Licença**.

### Formato

```
EL1.<payloadBase64Url>.<assinaturaBase64Url>
```

- A assinatura Ed25519 cobre os bytes `EL1.<payloadBase64Url>`.
- Payload (JSON): `{ v: 1, id, holder, plan: 'trial' | 'pro' | 'team', issuedAt, expiresAt? (ISO ou null), machine? (impressão digital ou null), features?: string[] }`.
- `machine` vincula a licença a uma máquina (impressão digital mostrada em Configurações → Licença ou em `GET /api/v1/license`, formato `XXXX-XXXX-XXXX-XXXX`, derivada de hostname + plataforma + arquitetura + modelo da CPU via SHA-256, calculada localmente).
- `expiresAt` nulo = sem expiração. Datas são comparadas com o relógio local; licença expirada é recusada na ativação e aparece como `expired` se já estava salva.

### Emitir uma licença (operador)

Na pasta `API/`:

```powershell
# 1) Gerar o par de chaves (uma vez). A privada vai para storage/keys/license-private.pem (gitignored, permissão restrita).
node scripts\license-keygen.mjs
# (ou: node scripts\license-keygen.mjs C:\caminho-seguro\minha-chave-privada.pem)

# 2) Copie a chave pública impressa para LICENSE_PUBLIC_KEY no API/.env
#    (uma linha com \n literal) ou substitua DEFAULT_LICENSE_PUBLIC_KEY em
#    src/modules/license/licenseService.ts e recompile. Sem customização, a
#    chave pública padrão embutida já corresponde à privada gerada neste projeto.

# 3) Emitir a licença
node scripts\license-sign.mjs --key storage\keys\license-private.pem --holder "Maria da Silva" --plan pro --days 365 --machine XXXX-XXXX-XXXX-XXXX
# Opções: --plan trial|pro|team · --days 0 (sem expiração) · --machine <impressão digital> (opcional) · --features editor,projetos · --id LIC-001 · --out licenca.txt
```

Cole a chave `EL1.…` em **Configurações → Licença → Ativar licença** (ou `POST /api/v1/license/activate { "key": "EL1.…" }`).

> **Segurança:** a chave privada nunca deve ir para o repositório, docs ou `API/.env`. O repositório contém apenas a chave pública padrão (`DEFAULT_LICENSE_PUBLIC_KEY` em `src/modules/license/licenseService.ts`). Para uma distribuição real, troque o par, guarde a privada em cofre separado e defina `LICENSE_PUBLIC_KEY` no ambiente do cliente. `API/storage/keys/` está dentro de `storage/` (gitignored).

### Variáveis de ambiente

| Variável | Default | Para quê |
|---|---|---|
| `LICENSE_PUBLIC_KEY` | vazio (usa a pública padrão) | chave pública Ed25519 (SPKI PEM) usada para verificar licenças; aceita `\n` literal em uma linha |
| `LICENSE_ENFORCEMENT` | `off` | `off` = informativo; `warn` = avisos; `strict` = reservado para exigência na distribuição (a API já registra o modo nas mensagens; blocking de recursos não está ativo nesta versão) |
| `SERVE_FRONT` | `false` | `true` = a API serve o FRONT compilado (`FRONT/dist`) |
| `FRONT_DIST_DIR` | `../FRONT/dist` | pasta do FRONT compilado (relativa à pasta de execução da API) |

### Endpoints

- `GET /api/v1/license` → `{ status: unlicensed|active|trial|expired|invalid, plan, holder, licenseId, issuedAt, expiresAt, daysLeft, features, machineBound, machineFingerprint, enforcement, reason, message }`.
- `POST /api/v1/license/activate { key }` → valida (formato, assinatura, schema, máquina, expiração) e salva em `API/storage/license.json`; inválida → `400 LICENSE_INVALID` (motivo em `errors.reason`: `format|signature|schema|machine|expired`).
- `DELETE /api/v1/license` → remove a licença ativada e volta a `unlicensed`.

## 7. Atualização

1. `git pull` em `API` e `FRONT` (branch `dev`).
2. `cd API && npm install && npm run build` (e `npm test`/`npm run catalog:lint` se quiser conferir).
3. `cd FRONT && npm install && npm run build`.
4. Se novas bibliotecas de runtime entraram no `scripts/setup_runtime.ps1`, rode-o novamente com o mesmo `-PythonExe`.
5. Reinicie o `Iniciar Estudio Local.bat` (ou o `npm run dev`).

O `db.json` é mantido; campos novos têm valores padrão (ex.: `subtitles: ''` em projetos antigos do Editor).

## 8. Solução de problemas

- **“API offline” no FRONT em dev:** confira se `npm run dev` está rodando em `API/` (porta 3333) e se o proxy do Vite está ativo; em produção use `http://localhost:3333`.
- **`RUNTIME_PYTHON` inválido:** aponte para um Python com `torch` (e `torch-directml` no Windows/AMD); rode `python -c "import torch; print(torch.__version__)"` com o mesmo executável.
- **Falta de bibliotecas de runtime:** `powershell -ExecutionPolicy Bypass -File scripts\setup_runtime.ps1 -PythonExe <python>`.
- **ffmpeg ausente ou sem `drawtext`:** instale um build completo (gyan.dev essentials) ou ajuste `FFMPEG_PATH`; sem `drawtext`, títulos/legendas não são gravados e a exportação segue sem eles.
- **Modelo não instalado:** mensagens `MODEL_UNAVAILABLE`, `LLM_UNAVAILABLE`, `VLM_UNAVAILABLE`, `STT_UNAVAILABLE` indicam o modelo exato e que ele deve ser instalado em Motor → Explorador.
- **Memória e modelos grandes (SDXL etc.):** `RUNTIME_GPU_VRAM_GB` é a VRAM total da GPU e `RUNTIME_VRAM_TARGET_PERCENT` (padrão 80) é o máximo que o plano pode ocupar (8 GB → 6,4 GB). Em automático, modelos maiores (ex.: SDXL-Turbo/Juggernaut XL ~6,94 GB em fp16) entram em 8 bits (~4,8 GB de plano) e carregam componente por componente; se a RAM livre estiver muito baixa, feche outros programas. `RUNTIME_MEMORY_FULL` ao carregar outro modelo no pool → ejete em Motor → Modelos carregados ou use 8 bits; nos Projetos o runner já ejeta modelos para alternar imagem → vídeo automaticamente. Por padrão o runtime só usa GPU AMD (DirectML) ou CPU; SDXL roda em modo texto→imagem (i2i SDXL ainda não suportado). Medido na RX 580: SDXL-Turbo 768×768 2 passos em 8 bits — 133 s no 1º take (109 s de carga componente por componente + 24 s de geração) e 20 s no 2º take reutilizando o modelo no pool.
- **Modelos sem filtro (18+):** os modelos marcados `unfiltered` no catálogo (ex.: Josiefied Qwen 2.5 0.5B Abliterated, majicMIX realistic v7, Juggernaut XL v9) não têm filtro de conteúdo no runtime; use apenas se você for maior de 18 anos e com conteúdo legal e consentido (nunca menores ou pessoas reais sem consentimento), respeitando a licença de cada modelo.
- **Licença inválida:** confira `LICENSE_PUBLIC_KEY`, se a chave foi emitida para a impressão digital certa e se não expirou (a mensagem traz o motivo).
