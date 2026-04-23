# craudio

Aplicativo de mensagens privado, auto-hospedado, construído ao vivo durante um **meet-up do Claude Code**. Um servidor WebSocket em Node.js + SQLite + um cliente HTML estático — sem build, sem framework, apenas o essencial para duas pessoas conversarem com persistência.

Este repositório é também um **artefato pedagógico**: mostra como configurar o Claude Code com skills, agentes customizados e um fluxo de planejamento disciplinado antes de tocar em uma linha de código.

---

## 🔌 Configuração inicial — instale antes de começar

Antes de rodar o Claude Code neste projeto, instale as skills/plugins abaixo. Elas habilitam os recursos usados durante o meet-up (memória entre sessões, automação de navegador, sons de notificação e skills extras).

| Plugin / Skill | Link | Para que serve |
|---|---|---|
| **andrej-karpathy-skills** | <https://github.com/forrestchang/andrej-karpathy-skills> | Coleção de skills inspiradas no workflow do Karpathy — pensamento estruturado, revisão e produtividade. |
| **game-sounds** | <https://github.com/Citedy/game-sounds> | Pacote de sons de notificação para o Claude Code (feedback auditivo quando o agente termina, falha, pede input etc). |
| **playwright-cli** | <https://github.com/microsoft/playwright-cli> | Skill oficial para dirigir navegador real (Chromium/Firefox/WebKit) a partir do Claude Code — usada para testes E2E. |
| **claude-mem** | <https://github.com/thedotmack/claude-mem> | Memória persistente entre sessões. Guarda decisões, bugs, pesquisas e descobertas para serem recuperadas depois. |

### Como instalar

Cada repositório acima tem seu próprio `README` com instruções. No geral o fluxo é:

1. Clone o repositório da skill/plugin.
2. Siga as instruções específicas (geralmente envolve copiar arquivos para `~/.claude/` ou configurar o `settings.json`).
3. Reinicie o Claude Code para que ele reconheça as novas skills.
4. Confirme digitando `/` no prompt — as skills aparecerão na lista.

---

## 🧭 Comandos do Claude Code usados neste projeto

### `/agents` — criar e gerenciar agentes customizados

O comando `/agents` abre um painel para **criar, editar e listar subagentes especializados**. Neste projeto criamos dois:

- **Bob** (`bob-rtc-backend-engineer`) — engenheiro backend sênior especializado em comunicação em tempo real (WebSockets, WebRTC, Socket.IO). Foi ele quem analisou o pipeline UTF-8 do craudio.
- **Joe** (`joe-qa-engineer`) — engenheiro de QA sênior com foco em Playwright, E2E, smoke e testes assistidos por IA. Foi ele quem desenhou e executou o plano de testes E2E de emojis.

Os arquivos dos agentes ficam em `.claude/agents/` e são versionados junto com o projeto, de forma que qualquer colaborador que clone o repo herda a mesma configuração.

**Como usar:**

```
/agents
```

Dentro do painel você pode criar um novo agente descrevendo o papel, especialidade, modelo e cor. O Claude Code gera automaticamente o prompt de sistema e o arquivo `.md` correspondente.

### `/statusline` — customizar a linha de status

O comando `/statusline` configura a linha de status fixa no rodapé do Claude Code (mostra modelo, branch, diretório, custo da sessão etc). Útil para manter contexto visível sem precisar perguntar ao agente.

**Como usar:**

```
/statusline
```

O Claude Code oferece presets (Git, Mínimo, Completo) e também permite script customizado — qualquer comando shell cujo `stdout` vira a linha de status.

---

## 🏗️ O que construímos no meet-up

### 1. Aplicativo de chat privado (`server.js` + `public/index.html`)

- **Backend** (`server.js`) — Express serve o HTML estático; `ws` cuida do WebSocket; `better-sqlite3` persiste mensagens em `messages.db`. Autenticação simples por senha via env var `CHAT_PASSWORD`.
- **Frontend** (`public/index.html`) — HTML + CSS + JS vanilla, tema escuro, fluxo de login e chat em tempo real. Sem bundler, sem framework.

Para rodar:

```bash
npm install
CHAT_PASSWORD=test node server.js
# Abra http://localhost:3000 em duas abas para testar
```

### 2. Fluxo de planejamento disciplinado — pasta `.plans/`

Em vez de mandar o Claude codar direto, adotamos o padrão descrito em `CLAUDE.md`:

> **Toda decisão de implementação vira um documento em `.plans/` antes do código.**

Estrutura:

```
.plans/
├── state.md                        # índice — Draft / In Progress / Done
├── 01-add-emojis-plan.md           # análise do Bob sobre suporte a emoji
├── 02-emoji-e2e-test-plan.md       # plano de teste do Joe + resultados
└── handoff.md                      # handoff entre sessões
```

O arquivo `state.md` é o índice — uma linha por plano, movendo entradas entre **Draft → In Progress → Done** conforme o trabalho avança. Cada plano individual contém o detalhe (contexto, opções consideradas, recomendação, arquivos afetados, verificação).

### 3. Plano 01 — Adicionar emojis (feito pelo Bob)

O Bob analisou o pipeline UTF-8 do craudio e concluiu: **emojis já funcionam**. Cada etapa preserva UTF-8 corretamente (`JSON.parse` → `TEXT` em SQLite → `textContent` no DOM com a stack de fontes de sistema). A recomendação foi **não alterar código** — qualquer feature extra (shortcode, picker, Twemoji) seria complexidade especulativa violando o `CLAUDE.md` (“minimum code that solves the problem”).

### 4. Plano 02 — Testes E2E dos emojis (feito pelo Joe com `playwright-cli`)

Para **provar empiricamente** a recomendação do Bob, o Joe desenhou uma matriz de testes cobrindo:

- Emoji BMP (😄)
- Par surrogate (🎉, 👍)
- Sequência ZWJ (👨‍👩‍👧)
- Bandeira regional (🇧🇷)
- Modificador de tom de pele (👍🏽)
- Texto misto com emoji
- Broadcast em tempo real A↔B
- Replay de histórico após reload
- Edge case do `slice(0, 2000)` (possível quebra de par surrogate no limite)

A execução foi feita com a skill **`playwright-cli`** dirigindo um Chromium real contra o servidor local. Os resultados (PASS/FAIL/NOTE) estão anexados ao próprio arquivo do plano.

### 5. Memória persistente com `claude-mem`

Instalamos o `claude-mem` para que decisões e descobertas desta sessão — como o pipeline UTF-8, a existência dos agentes Bob e Joe, e o padrão de planos em `.plans/` — fiquem disponíveis em sessões futuras sem precisar reler todo o código.

---

## 📂 Estrutura final do projeto

```
craudio/
├── .claude/
│   ├── agents/                    # Bob e Joe (versionados com o repo)
│   │   ├── bob-rtc-backend-engineer.md
│   │   └── joe-qa-engineer.md
│   ├── agent-memory/              # memória dos agentes (estado entre turnos)
│   └── skills/                    # skills locais do projeto
├── .plans/                        # documentos de planejamento
│   ├── state.md
│   ├── 01-add-emojis-plan.md
│   ├── 02-emoji-e2e-test-plan.md
│   └── handoff.md
├── .playwright/ .playwright-cli/  # artefatos do Playwright (screenshots, traces)
├── public/
│   └── index.html                 # cliente web (dark theme, WebSocket)
├── server.js                      # servidor Express + ws + SQLite
├── package.json
├── CLAUDE.md                      # regras de comportamento do Claude Code
└── README.md                      # este arquivo
```

---

## 🧠 Lições do meet-up

1. **Planeje antes de codar.** Um documento em `.plans/` com opções consideradas e recomendação evita que o agente escreva 200 linhas quando zero eram necessárias.
2. **Agentes especializados dão opiniões melhores.** O Bob olhou o pipeline com olhos de backend RTC; o Joe olhou a superfície com olhos de QA. Nenhum dos dois “concordou por padrão”.
3. **Valide empiricamente.** A recomendação “emojis já funcionam” virou testes E2E reais com `playwright-cli` — não ficou no nível de “confie em mim”.
4. **Memória externa > reler código.** `claude-mem` deixa a próxima sessão começar com contexto, não do zero.
5. **Menos é mais.** O `CLAUDE.md` deste repo pede mudanças cirúrgicas e simplicidade — e foi exatamente por seguir isso que a feature “emojis” terminou com zero linhas modificadas.

---

## 🚀 Próximos passos sugeridos

- Rodar o servidor (`CHAT_PASSWORD=test node server.js`) e convidar alguém para testar em tempo real.
- Explorar `/statusline` para mostrar modelo + branch + custo da sessão.
- Criar um terceiro agente (`/agents`) — por exemplo, um SRE para pensar em deploy self-hosted (Docker, Fly.io, Railway).
- Abrir um novo plano em `.plans/` para a próxima feature e seguir o mesmo ciclo: análise → recomendação → execução → verificação.
