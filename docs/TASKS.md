# Tarefas e threads — v0.4.0
Substitui `tasks/THREADS.md` e `tasks/CODEX-001.md` (mantidos como histórico). Cada tarefa: dono, dependência, arquivos, aceitação. Estado atual resumido em `docs/STATE.md`.

## Quadro
| ID | Dono | Estado | Depende de | Arquivos | Aceitação |
|---|---|---|---|---|---|
| P0-01 | 00 | feito | — | docs/* | pacote inicial + reconciliação v0.2.0 |
| P0-02a | 01 | aberta | — | docs/GDD.md, docs/DECISIONS.md (só novas linhas propostas) | D001–D004/D006/D009 sem ambiguidade; tabela das 12 relíquias com gatilho, tags, raridade, preço, peso; respostas a A01–A07 do GDD |
| P0-02c | 09 | aberta | — | docs/TEST_PLAN.md, tests/fixtures/** | fixtures de entrada/log esperado para candle/skull/feather, fronteiras de maldição, 256/257 eventos, combo 60 ou alternativa |
| P0-04 | 03 | aberta | — | docs/ART_BIBLE.md | escala, luz, silhuetas, materiais, paleta, critérios da folha de referência; nenhum asset gerado |
| P0-05 | 04 | aberta | P0-04 (rascunho) | docs/ASSET_MANIFEST.json, docs/ASSET_REQUESTS.md | schema do manifesto e checklist técnico; amostra de 3–5 pedidos em rascunho, status "não enviado" |
| P0-06 | 05 | aberta | — | docs/UX.md | wireframes texto/ASCII ou SVG para 360 px e desktop, estados, fluxo toque/teclado, prévia e log |
| P0-07a | 06 | aberta | — | docs/AUDIO_BIBLE.md | mapa evento→som usando `EVENT_TYPES` de `src/core/events.ts`, presets ZzFX/Web Audio propostos, mixer e testes |
| P0-07b | 07 | aberta | — | docs/NARRATIVE.md, src/ui/strings.ts (só chaves novas) | tom, glossário, textos mínimos (tributo, sino, vitória, derrota) em pt-BR com chaves i18n |
| P0-08 | 08 | aberta | — | docs/BALANCE.md | hipóteses de economia/pesos, plano de simulação (estratégias aleatória, gananciosa, sinergia, conservadora), métricas; nenhum resultado inventado |
| P0-G | 00 + Rafael | aberta | P0-02a, P0-02c | docs/DECISIONS.md | contratos D001–D009 aprovados ou substituídos |
| P1-001 | 02 (Claude) | **feito (PR #6)** | D012 | package.json, tsconfig*.json, vite.config.ts, index.html, src/main.ts, src/ui/strings.ts, src/core/*, tests/* | `npm ci`, typecheck, 42 testes e build verdes |
| P1-002 | 02 | **feito (PR #6)** | P1-001 | src/core/resolve.ts, src/core/relics.ts, src/core/config.ts, tests/resolve.test.ts | resolvedor FIFO com log, limite de ativações, prévia pura |
| P1-003 | 02 | **feito (PR #6)** | P1-002 | idem | 12 relíquias; combo 60 como fixture (`tests/resolve.test.ts`) |
| P1-004 | 02 | **feito (PR #6)** | P1-003 | src/core/run.ts, tests/run.test.ts | mercado, tributo, maldição, recompensas, 5 noites, vitória/derrota, replay, sem duplicação |
| P1-005 | 02 | **feito (PR #6)**, revisão UX pendente | P1-002 | src/ui/app.ts, src/ui/style.css, src/ui/strings.ts | UI placeholder jogável, toque/teclado, prévia, log, velocidades; thread 05 revisa contra UX.md |
| P1-006 | 02 | **feito (PR #6)** | P1-004 | src/persistence/save.ts, tests/save.test.ts, src/ui/app.ts | save versionado em localStorage, validação de invariantes, backup de save danificado/incompatível, reload sem pagar duas vezes |
| P1-007 | 08 + 09 | parcial | P1-004 | tests/simulation.test.ts, docs/BALANCE.md | fumaça aleatória/gananciosa feita; faltam sinergia/conservadora, milhares de seeds e relatório |
| P1-008 | 09 + Rafael | aguardando | P1-005/006/007 | docs/PLAYTEST.md | playtest e E2E conforme ambiente |
| ALPHA-01 | 02 | **feito (PR #6)** | pedido do Rafael 2026-11-28 | src/core/*, tests/full-game.test.ts | 24 relíquias, contratos, penalidades, Auditoria, presságios (D028–D031) |
| ALPHA-02 | 02 | **feito (PR #6)** | ALPHA-01 | tests/sim/* | bot e relatório de balanceamento (D032) |
| ALPHA-03 | 02 | **feito (PR #6)** | ALPHA-01 | src/ui/*, src/audio/*, src/persistence/profile.ts, tests/profile.test.ts | menu, presságios, perfil/diário, desafio do dia, configurações, pt/en, tutorial, áudio |
| ALPHA-04 | Rafael | aguardando | ALPHA-03 | — | jogar o artefato e listar o que lapidar |
| JOGO-04 | thread "bancada e pedidos" | **feito (PR aberto)** | tela do balcão (etapas 1–2) | src/core/bench.ts, src/core/requests.ts, src/core/run.ts, src/core/config.ts, src/persistence/save.ts, src/ui/*, tests/bench-growth.test.ts, tests/requests.test.ts | bancada 3×3 que cresce, pedido da noite com gorjeta, testes e build verdes (D040–D042) |
| META-01 | Claude | **feito (PR)** | balcão + tela de título | src/core/meta.ts, src/persistence/*, src/ui/unlocks.ts, tests/meta.test.ts | desbloqueios, lembranças, melhorias, juros, save v2 (D050–D053); 180 testes |
| A03-02 | 02/05/09 (Claude, thread 00) | **feito (PR)** | baseline #13–#17 | src/core/run.ts, src/core/preview.ts, src/persistence/save.ts, src/persistence/profile.ts, src/ui/*, tests/alpha03.test.ts, scripts/e2e/* | REPRO-1/2 corrigidos com regressão; prévia e alcance expostos e na UI; 229 testes; E2E 16/16 |
| A03-08 | 08+01 (thread de regras e balanceamento) | em andamento | A03-02 | scripts/sim/*, docs (propostas) | harness sobre o motor real e propostas para aprovação; nada aplicado sem o Rafael |
| A04 | Rafael | aguardando | A03-02 | — | aprovar a Alpha 0.3 e as propostas antes da Alpha 0.4 |
| ART-01 | thread de arte | em andamento (PR #11) | — | public/assets/**, docs/ASSET_* | assets e UI com os IDs combinados |
| JOGO-03 | Claude (thread do guichê) | **feito (PR)** | etapa 1 (balcão) | src/ui/guiche.ts, src/ui/guiche.css, src/ui/tutorial.ts, src/ui/dialogue.ts | morto no guichê com falas e reações por noite; primeira noite guiada pela viúva (vela ao lado do crânio → sino → presente → penhores); dicas de primeira vez (presságio, maldição, destruição, última noite); retratos `char_customer_*` e `ui_tutorial_hand` entram sozinhos quando existirem em src/assets |

## Build de playtest
`npm run build:single` gera `dist-single/grave-credit.html` (build real, um arquivo). É o que está publicado como artefato para o Rafael. O sandbox HTML anterior foi removido: o jogo agora roda o motor de `src/core`.

## Paralelismo agora
Podem rodar ao mesmo tempo, em arquivos exclusivos: 01, 03, 05, 06, 07, 08, 09 (todas em docs próprios). 04 começa depois de um rascunho da 03. 02 segue em P1-007 com 08 (simulações) e no apoio ao playtest (P1-008). 08 e 09 já podem usar `src/core/run.ts` (`replay`, `previewNight`) para simulações e fixtures. Só a 02 altera `src/core/`; só a 00 altera STATE, TASKS e o status das decisões.

## Mensagens de inicialização (threads 01–09)
Base comum a todas: "Projeto Grave Credit, repositório N1T10B1/fiado-ate-a-morte. Leia primeiro `CLAUDE.md` e `docs/STATE.md`. Trabalhe só nos arquivos da sua tarefa em `docs/TASKS.md`, numa branch própria, e abra PR. Não aprove decisões: proponha. Termine com o relatório de 7 campos do CLAUDE.md."

| Thread | Lê | Mensagem |
|---|---|---|
| 01 — Game design | GDD, DECISIONS, ARCHITECTURE (contratos) | "Você é a thread de game design. Execute P0-02a: formalize gatilhos, ordem de efeitos, tags, raridades, preços e pesos das 12 relíquias e responda A01–A07 (incl. A01b) do GDD. Não amplie o catálogo. Leve ao Rafael só mudanças de mecânica." |
| 02 — Programação | ARCHITECTURE, DECISIONS (D001–D004, D008, D013, D019–D021), src/core | "Você é a thread de programação. P1-001 a P1-006 estão feitos; apoie P1-007/P1-008 e corrija defeitos do playtest. Única dona de src/core." |
| 03 — Direção de arte | GDD (seção UX/arte), seção 4 do Prompt Mestre Claude | "Você é a thread de direção de arte. Execute P0-04: escreva docs/ART_BIBLE.md (escala, luz, silhuetas, materiais, paleta, folha de referência, proibições). Não gere imagens." |
| 04 — Assets | ART_BIBLE (rascunho), ASSET_REQUESTS, seção 8.1 do Prompt Mestre Claude | "Você é a thread de assets. Execute P0-05: schema de docs/ASSET_MANIFEST.json, checklist de recepção e 3–5 pedidos de amostra em rascunho no formato do ASSET_REQUESTS. Nada é enviado ao ChatGPT antes do gate P1." |
| 05 — UX | GDD, ARCHITECTURE (contratos de grade e eventos) | "Você é a thread de UX. Execute P0-06: docs/UX.md com wireframes 360 px e desktop, fluxo toque/teclado, prévia, log, estados inválidos e acessibilidade. Placeholders apenas." |
| 06 — Áudio | seção 5 do Prompt Mestre Claude, src/core/events.ts | "Você é a thread de áudio. Execute P0-07a: docs/AUDIO_BIBLE.md com mapa evento→som, presets propostos, mixer, limites de vozes e plano de testes. Sem integrar código." |
| 07 — Narrativa | GDD (base herdada), seções 2 e 3.6 do Prompt Mestre Claude, src/ui/strings.ts | "Você é a thread de narrativa. Execute P0-07b: docs/NARRATIVE.md (tom, glossário, entidade, textos mínimos) e novas chaves pt-BR. Não revele toda a mitologia." |
| 08 — Balanceamento | GDD (P1 e catálogo), DECISIONS (D004–D006) | "Você é a thread de balanceamento. Execute P0-08: docs/BALANCE.md com hipóteses de economia e pesos e o plano de simulação. Não invente taxas de vitória; simulação real só após P1-004." |
| 09 — QA | GDD (resolução e maldição), ARCHITECTURE, DECISIONS, tests/ | "Você é a thread de QA. Execute P0-02c: docs/TEST_PLAN.md e fixtures em tests/fixtures/ com entrada e log esperado. Não mude regras; aponte conflitos à 00." |

Thread 10 (marketing) só depois do gate P1.
