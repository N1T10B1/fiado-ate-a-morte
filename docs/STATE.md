# Estado do projeto — v0.4.0
Data: 2026-11-28 | Fase: jogo completo alpha com placeholders em PR (#6), aguardando playtest do Rafael | Coordenação: thread 00 (Claude)

## Estado verificável
- Nome oficial do jogo: **Grave Credit** (D010, decisão do diretor em 2026-11-27). Repositório mantém o nome `fiado-ate-a-morte`.
- Referência ativa: Prompt Mestre Claude 1.0 (`FIADO_ATE_A_MORTE_Prompt_Mestre_Claude.md`, sha256 7e74bb834abb…). O mestre v0.1 original (`FIADO_ATE_A_MORTE_Prompt_Mestre.md`, f84fd2fd9fa2…) fica como histórico. Implementação agora é feita pelo Claude (D011); Codex não é mais dependência.
- P0 da v0.1.1 já estava na main (PR #1). Nada foi apagado; `tasks/THREADS.md` e `tasks/CODEX-001.md` foram substituídos por `docs/TASKS.md` e mantidos como histórico.
- **P1-001 implementado** na branch `claude/project-thread-uw8i40`: Vite 8.4 + TypeScript 5.9 estrito + Vitest 5.1; `src/core/` com grade 5×5, PRNG xorshift32 serializável, fila FIFO persistente e tipos do log. Node 22.23.5, npm 10.9.9.
- Evidência (2026-11-27): `npm ci` ok; `npm run typecheck` ok (3 configs); `npm test` 4 arquivos / 42 testes passando; `npm run build` ok (JS 3,27 kB). Página de fundação renderizada em Chromium headless a 360 px sem erros nem rolagem horizontal.
- **P1-002 a P1-005 implementados** (mesma branch/PR #6, autorizado pelo Rafael em 2026-11-27): `src/core/resolve.ts` (resolvedor FIFO das 12 relíquias), `src/core/run.ts` (partida de 5 noites: mercado, renovação, venda, desfazer, tributo, maldição, recompensas, vitória/derrota, replay), `src/core/relics.ts` e `config.ts` (dados e números em configuração), `src/ui/app.ts` (UI placeholder com prévia, log animado 1×/2×/instantâneo, toque e teclado, laboratório de combos).
- Evidência (2026-11-27): typecheck ok; **105 testes** passando (resolvedor 37, partida 20, simulação 2, núcleo 46); build ok (JS 30 kB, 11,5 kB gzip). Teste de fumaça no Chromium headless a 360 px e 1280 px: mover/desfazer, teclado, sino com animação, recompensa, noite 2 e combo 60 no laboratório; sem erros de console nem rolagem horizontal.
- Build de playtest publicado como artefato (claude.ai/artifact/NUhhmpxfiSHUzzaSo7HKow), gerado por `npm run build:single`.
- Simulação de fumaça (150 seeds cada, não é balanceamento): estratégia aleatória perde 100% (139 na noite 2); gananciosa vence 28/150 (19%), derrotas nas noites 2–5. Nenhuma derrota por maldição. Ver tests/simulation.test.ts (SIM_REPORT=1).
- **P1-006 feito**: `src/persistence/save.ts` grava a partida após cada ação aceita (fronteira estável), valida invariantes ao carregar e guarda save danificado ou de outra versão em `grave-credit.run.corrupt` antes de recomeçar. Verificado no navegador: recarregar no meio da animação do sino retoma o pós-noite sem pagar duas vezes. 117 testes no total.
- Não existe ainda: simulação com estratégias de sinergia/conservadora (P1-007), E2E Playwright versionado, áudio, arte. Nenhum asset solicitado.

- **Jogo completo alpha (v0.4.0, 2026-11-28)**, pedido do Rafael: contratos curto (regras do P1) e completo (8 noites, 24 relíquias, penalidades da maldição, presságios, Auditoria), menu, desafio do dia, diário/perfil, configurações (idioma pt/en, volumes, mudo, velocidade, movimento), tutorial de 3 passos e áudio sintetizado. Design em `docs/FULL_GAME.md`, decisões D028–D032 (hipóteses).
- Evidência (2026-11-28): typecheck ok; **156 testes** passando (+2 de simulação longa opcionais); build ok. Fumaça no Chromium headless: menu, partida completa até a derrota, presságio aceito e reload, configurações em inglês, laboratório e 390 px sem rolagem horizontal, sem erros de console.
- Balanceamento por bot (300 seeds): curto 56%, completo 22,7%. Risco: calendário e cálice dominam as bancadas vencedoras.
- Arte e UI final: thread separada (PR #11). A UI já usa os IDs combinados como molduras placeholder.

- **Bancada que cresce e pedido da noite (2026-12-02, etapa 4 do plano "cara de jogo")**: a bancada começa 3×3 e o jogador compra casas vizinhas (D040); cada noite o morto faz um pedido que paga gorjeta ou, na aversão, ofende e soma maldição (D041). Motor em `src/core/bench.ts` e `src/core/requests.ts`; na tela do balcão, casas trancadas mostram o preço (dois toques compram) e a ficha "Pedido do morto" fica na coluna esquerda, com a gorjeta voando para a bolsa no acerto de contas. `RULES_VERSION` = `alpha-0.2`. Evidência: typecheck ok; **183 testes** passando; build ok; fumaça no Chromium a 1366×768 e 390×844 (comprar casa, noite 1 com gorjeta, recompensa).
- **Metaprogressão (2026-12-02, etapa 6 do plano "cara de jogo")**: relíquias do completo trancadas por marcos, lembranças, 3 melhorias da loja e 5 níveis de juros (D050–D053, hipóteses). Evidência: typecheck ok, **180 testes** passando, build ok; Chromium headless no computador e a 390 px: livro de desbloqueios, seletor de juros e ganhos no fim da partida, sem erros de console. Arte integrada em 2026-12-02: `icon_memento`, ícones das melhorias e dos juros (`icon_perks_sheet`) e fundo `bg_unlocks` (prompts 88–90).
- **Mesa de jogo (2026-12-01, PR da branch `claude/project-thread-anuwiz`)**: Rafael achou o jogo com "cara de projeto de IA". A partida virou uma mesa em tela cheia (parede com noite e calendário de dívidas e `#guiche` reservado ao cliente morto; balcão com moedas, recibo da dívida, maldição, bancada, penhores como objetos com etiqueta e sino grande), arrastar e soltar, ficha curta das relíquias, livro-caixa e pausa em modais, laboratório só por `#lab`. Sem prévia exata (D033). A noite é animada (fio de luz, +N, moedas voando, contador do ganho, carimbo Pago). Ganchos `gc:render`, `gc:night-start`, `gc:night-end` em `#stage`. Etapas seguintes em threads próprias: cliente e tutorial, bancada que cresce e pedidos, menu de título, metaprogressão, prompts de arte nova.
- **Etapa 3 do plano "cara de jogo" (2026-12-02)**: o cliente morto aparece no `#guiche` (6 clientes, 1ª noite sempre a viúva, os outros pela seed, cosmético), cobra a dívida, assiste à noite e reage (pagou bem, no aperto, não pagou, maldição, destruição); presságio e presente apresentados por ele. O tutorial de 3 caixas virou a primeira noite guiada (a partida guiada começa com a vela a uma casa do crânio, `tutorialConfig`; sem mudar regras). Gancho `gc:request` em #stage para o pedido da noite (etapa 4). Arte aprovada dos clientes, moldura, balão e mão integrada em 2026-12-02 (prompts 74–83, ASSET_MANIFEST).

## Gates
- P0-G (contratos D001–D009 e dados): aberto. P1-001 não dependia deles (D012).
- P1-G: não iniciado.

## Próxima revisão
1. Rafael: jogar o artefato do jogo completo e dizer o que lapidar; revisar/mesclar o PR #6.
2. Threads 01/09 conferem a semântica implementada (D001–D004, D019–D021) contra suas propostas; divergência vira decisão, não ajuste silencioso.
3. Próximo código: correções do playtest, integrar a arte aprovada da thread de arte (PR #11) e revisar a dominância de calendário/cálice.

## Handoff incremental
Após cada integração: ID da tarefa, commit/PR, arquivos, testes, decisões, riscos e próximo ID. Histórico completo no Git e em CHANGELOG.
