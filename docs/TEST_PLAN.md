# Plano de testes e matriz de regressão — Alpha 0.3

Comandos: `npm ci` · `npm run typecheck` · `npm test` · `SIM_FULL=300 npx vitest run tests/sim/balance.test.ts` · `npm run build:single` · `node scripts/e2e/alpha03.cjs "$PWD/dist-single/grave-credit.html" e2e <pasta>`.

Legenda: ✅ coberto e passando em 2026-12-03 · ⚠️ parcial · ❌ não executado (motivo).

## Motor
| Área | Onde | Estado |
|---|---|---|
| Grade, bordas, vizinhança N/L/S/O, sem diagonal (exceto Lanterna) | tests/grid.test.ts, tests/resolve.test.ts | ✅ |
| Ordem de ativação FIFO, reserva, uma ativação por noite, Relógio | tests/resolve.test.ts, tests/qa-fixtures.test.ts | ✅ |
| Cópia (Espelho, Prisma), repetição (Ampulheta), multiplicador (Olho) | tests/resolve.test.ts | ✅ |
| Destruição (Anel, Bocarra), contador de destruídos | tests/resolve.test.ts, tests/full-game.test.ts | ✅ |
| Combo 60 (fixture) | tests/resolve.test.ts | ✅ |
| Limite de 256 eventos, overflow de saldo | tests/resolve.test.ts, tests/run.test.ts | ✅ |
| Determinismo (mesma seed + ações ⇒ mesmo estado) | tests/run.test.ts (replay), tests/rng.test.ts | ✅ |
| Prévia pura (não muta estado nem PRNG; igual ao sino) | tests/alpha03.test.ts | ✅ (4 partidas inteiras) |
| Maldição 29/30, 59/60, 89/90, 99/100 (faixa, bônus congelado, derrota) | tests/alpha03.test.ts, tests/full-game.test.ts | ✅ |
| Maldição 100: sem gorjeta, multa, tributo, recompensa, nova noite (REPRO-1) | tests/alpha03.test.ts | ✅ |
| Pagamento exato, insuficiência, déficit real (REPRO-2) | tests/run.test.ts, tests/alpha03.test.ts | ✅ |
| Gorjeta e pedidos (8 tipos) | tests/requests.test.ts | ✅ |
| Recompensa, presságios, vitória, derrota, reinício | tests/run.test.ts, tests/full-game.test.ts | ✅ |
| Nada é aceito depois da derrota (sem pagamento/recompensa em dobro) | tests/alpha03.test.ts | ✅ |
| Alcance exposto = geometria do motor | tests/alpha03.test.ts (400 bancadas) | ✅ |
| Save: invariantes, corrupção, migração v1→v2, acerto de contas opcional | tests/save.test.ts, tests/alpha03.test.ts | ✅ |
| Metaprogressão: lembranças só por noite paga | tests/meta.test.ts, tests/alpha03.test.ts | ✅ |
| Balanceamento não mudou | SIM_FULL=300: curto 63,3%, completo 18,0% (igual a D042) | ✅ |

## Interface (Chromium headless, viewport emulado)
| Área | Onde | Estado |
|---|---|---|
| Prévia mostra derrota por maldição com dívida coberta | e2e #1 | ✅ |
| Bolsa na tela = saldo real após derrota | e2e #1 | ✅ |
| Prévia no celular mostra "Faltam N" = déficit do motor = carimbo | e2e #2 (390×844, toque) | ✅ |
| Prévia atualiza ao mover e ao desfazer | e2e #3 | ✅ |
| Foco do teclado e hover mostram alcance | e2e #3 | ✅ |
| Olhar prévia/alcance não muda o save | e2e #3 | ✅ |
| Reload depois do sino não paga duas vezes | e2e #3 | ⚠️ passa; o próprio harness às vezes perde o localStorage do `file://` no reload (acontece igual na baseline) |
| Prévia desligada nas configurações | e2e #4 | ✅ |
| Sem rolagem horizontal, sem erro de console: 360×800, 390×844, 1366×768, 1920×1080 | captura | ✅ |
| Casa da bancada ≥ 44 px no celular | captura: 53 px (360×800), 57 px (390×844) | ✅ |
| Safari/iOS, aparelho físico | — | ❌ sem Safari nem aparelho no ambiente |
| Áudio (escuta humana) | — | ❌ sem escuta humana; áudio não foi alterado |
| Sem rede / fontes alternativas | — | ❌ não testado nesta rodada (build único já embute os assets; fontes do Google ficam para a Alpha 0.4) |

## Playtest humano (preparado, não realizado)
Perguntas: entendeu o primeiro combo sem ajuda? a prévia ajudou ou tirou a graça? leu o risco de maldição antes de tocar o sino? alguma decisão pareceu óbvia demais? quis jogar de novo? Não há participantes nem resultados registrados.
