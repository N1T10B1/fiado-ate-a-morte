# Registro de decisões — v0.3.0
D001–D009: abertura v0.1.0, todas PROPOSTA. D010–D016: v0.2.0. Status: APROVADA (diretor), PROPOSTA, HIPÓTESE (detalhe técnico reversível decidido pela coordenação) ou PENDENTE DIRETOR.

Na abertura v0.1.0 nenhuma decisão nova de gameplay foi aprovada explicitamente. Baseline herdada: Prompt Mestre v0.1 e mandato de iniciar P0. As propostas abaixo exigem revisão do diretor e threads 01/02/09. Status de todas: PROPOSTA.

| ID | Questão | Proposta para P1 | Evidência/critério |
|---|---|---|---|
| D001 | Gatilhos e duplicação | START apenas candle/feather/coin; despertar só trigger awake; reservar ativação ao enfileirar, evitar duplicatas; revalidar vivo na execução; sem reativadores no catálogo inicial | duas velas não duplicam skull; morto não ativa |
| D002 | FIFO e momento dos efeitos | processar ACTIVATE enfileirando efeitos em ordem da definição; bell percorre crânios em row/col/ID; ring escolhe alvo no DESTROY, gera moeda somente em sucesso; thread escolhe no evento de despertar e aplica +2 mesmo sem alvo (a confirmar) | log esperado, casos alvo desaparecido e sem alvo |
| D003 | Ganhos e cópia | mirror lê ganho-base estático de skull/coin/book, não gera maldição do livro nem copia tooth dinâmico/ring condicional; eye exclui a própria origem, cópia e repetição; olhos acumulam tokens FIFO, um token por ganho, sem multiplicadores empilhados; hourglass usa último ganho direto efetivamente creditado, incluindo bônus já aplicados, sem reaplicar | fixtures de ganho direto/cópia/repetição, ordem e múltiplos olhos; validar impacto |
| D004 | Ganho vs maldição e limites | efeitos book na ordem ganho depois maldição, derrota imediata ao processar 100; cap 256 eventos processados por noite, se houver 257º marcar erro de resolução sem pagamento/commit; saldo teto 1e9; bônus abyss floor(base × fator) antes de eye | fixtures 256/257, 99→100, overflow, 29/30 e demais faixas |
| D005 | Penalidades por faixa | congelar faixa no começo; implementar bônus e derrota primeiro; avaliar bloqueio/consumo antes de P2, com autorização explícita de adiamento; tag abyss candidata apenas book inicialmente | fronteiras e risco/recompensa verificáveis |
| D006 | Mercado e recompensas | ofertas de instância única por slot, duplicatas de definição permitidas; compra exige célula vazia e saldo; venda remove instância; reroll reinicia por noite; recompensas candidatas três relíquias gratuitas distintas quando espaço, recusa sempre, se não houver espaço nenhuma oferta; tabela de raridade/preço/pesos a formalizar por 01/08; iniciais colocados em posições didáticas por fixture | transações atômicas, sem arbitragem, grade cheia, primeira noite compreensível |
| D007 | Última noite | mestre pede modificador especial; proposta adiar regra especial para P2, P1 quinta noite usa tributo normal e vitória após pagamento; sem recompensa final | fluxo vitória testável; diretor decide se prefere modificador simples já em P1 |
| D008 | Contrato técnico (**parcialmente implementado em P1-001**, ver D013) | coordenadas base zero, ID sequencial, xorshift32 com seed zero normalizada, streams separados, estado/log tipado, checkpoint estável; nomes conforme arquitetura | vetor PRNG, mesmas ações/seed, nenhuma dependência de DOM |
| D009 | Undo e fronteiras | undo apenas posicionamentos desde última compra/venda/reroll, limpar histórico em transação e invocação; pagamento/recompensa idempotentes; reset preserva configurações | testes de duplicação e reload |

Pontos de revisão: D002/D003 precisam de fixture real do combo 60; se impossível, documentar e propor cadeia alternativa sem falsear resultado. D005 e D007 são adiamentos de escopo, não decisões tomadas. A tabela de preços/tags/pesos deve estar aprovada antes do gate. Nenhum número de sucesso de playtest foi medido. Nome comercial ainda não verificado.

## v0.2.0 — 2026-11-27

| ID | Status | Decisão | Origem / evidência |
|---|---|---|---|
| D010 | APROVADA | Nome do jogo passa a ser **Grave Credit** em docs, código e título. "Fiado até a Morte" vira título de trabalho histórico. Repositório não é renomeado. Verificação comercial/marca ainda pendente antes de publicar. | Rafael, 2026-11-27 |
| D011 | APROVADA | Claude (Claude Code) é o implementador principal; Codex deixa de ser dependência. ChatGPT gera as imagens finais a partir de pedidos em `docs/ASSET_REQUESTS.md`. | Prompt Mestre Claude 1.0 enviado por Rafael |
| D012 | APROVADA | P1-001 (fundação: grade, PRNG, fila) executado antes do gate P0, pois não depende de D001–D009. Resolvedor de relíquias (P1-002) segue aguardando D001–D004. | Pedido do Rafael para iniciar implementação |
| D013 | HIPÓTESE | PRNG xorshift32 (13/17/5), estado `{s: uint32}`; seed 0 (mod 2³²) → 0x9E3779B9; seed textual por FNV-1a 32 sobre UTF-8; fluxos gameplay/cosmético derivados por mistura splitmix32 com sal 1/2; inteiros por rejeição sem viés. Coordenadas base zero `{row,col}`; IDs inteiros ≥ 0. Grade imutável, operações devolvem `Result`. `swap` aceita uma célula vazia; `move` exige destino vazio. | `tests/rng.test.ts`, `tests/grid.test.ts` |
| D014 | APROVADA | Só **Grave Credit** em todos os idiomas, inclusive pt-BR. "Fiado até a Morte" fica apenas como histórico. | Rafael, 2026-11-27 |
| D015 | HIPÓTESE | Toolchain: Node ≥ 22.12, Vite 8.4.0, Vitest 5.1.2, TypeScript 5.9.3 (não a 7.x, por estabilidade), versões exatas no lockfile. `tsconfig.core.json` sem lib DOM impede DOM no core em tempo de compilação. | `npm run typecheck` |
| D016 | HIPÓTESE | Branch de trabalho do ambiente Claude: `claude/<thread>`; prefixos feature/fix/art/docs continuam valendo para threads manuais. | Restrição do ambiente |

| D017 | APROVADA | D005 (escopo): em P1, maldição implementa só os bônus por faixa e a derrota em 100; bloqueio de célula (60–89) e consumo de relíquia (90–99) ficam para P2. | Rafael, 2026-11-27 |
| D018 | APROVADA | D007 (escopo): em P1, a quinta noite usa tributo normal (100), vitória após o pagamento, sem modificador especial e sem recompensa final. Modificador da última noite volta em P2. | Rafael, 2026-11-27 |

## v0.3.0 — 2026-11-27 (P1-002 a P1-005)
Implementação seguiu as propostas D001–D004/D006/D009 como hipóteses; os pontos abaixo são as escolhas concretas feitas no código. Todas HIPÓTESE até revisão das threads 01/09.

| ID | Status | Decisão | Evidência |
|---|---|---|---|
| D019 | HIPÓTESE | Log ganha dois tipos informativos: `ARM_MULTIPLIER` (olho preparado) e `NO_EFFECT` (relíquia ativou sem alvo). O limite de 256 conta ativações processadas, não linhas do log; ao exceder, a noite termina com `outcome: truncated`. | `src/core/events.ts`, `tests/resolve.test.ts` |
| D020 | HIPÓTESE | Espelho copia o ganho-base estático (crânio 10, moeda 4, livro 18) da célula à esquerda mesmo que ela não tenha ativado; não copia maldição nem bônus, não consome olho. Ampulheta repete o último ganho **direto** creditado já com bônus e olho. Anel escolhe o primeiro vizinho vivo N/E/S/O, inclusive relíquia já ativada. Dente conta destruídas da partida inteira, incluindo as desta noite. Bônus abissal só no livro. | fixtures em `tests/resolve.test.ts` |
| D021 | HIPÓTESE | Compra vai para a célula vazia escolhida ou a primeira livre em ordem de leitura; recompensa escolhida vai para a primeira livre. Desfazer cobre só movimentos desde a última compra, venda, renovação ou noite. Venda credita `max(1, floor(preço/2))`. Preços: comuns 3–5, incomuns 7–8, raras 11–13; pesos 60/30/10. | `src/core/run.ts`, `src/core/relics.ts` |
| A08 | APROVADA | Anel mantido como está (= D025): destrói o primeiro vizinho ocupado em N/L/S/O, inclusive a vela que o despertou; no P1 sempre tem alvo. Rafael escolheu manter em 2026-11-28. Código não muda. | `tests/resolve.test.ts` ("anel sempre tem alvo") |
| D026 | HIPÓTESE | Achados C-01…C-06 do QA: log já cobre olho preparado, sem efeito, valor da cópia e resultado da noite; `maxEvents` é parâmetro. Saldo nunca é truncado: se saldo + ganho passar de 1e9, a noite termina com `balance_overflow` e `ring` é recusado sem gravar; venda acima do teto é recusada. Noite truncada também é recusada (`resolution_truncated`), estado fica como antes do sino (QA-Q02). Compra em célula ocupada é recusada (`cell_occupied`). | `tests/qa-fixtures.test.ts`: as 46 fixtures de resolução do QA passam contra `src/core` |
| D027 | HIPÓTESE | Save: envelope `{schemaVersion: 1, rulesVersion, state}` em localStorage (`grave-credit.run`), gravado após cada ação aceita. Como `ring` já grava o resultado da noite no estado antes da animação, não existe estado intermediário a salvar. Versão de regras diferente não é migrada no P1: o save vai para backup e a partida recomeça com aviso. O laboratório não é salvo. | `tests/save.test.ts` |

## v0.4.0 — 2026-11-28 (jogo completo alpha)
Pedido do Rafael: jogo completo com placeholders, lapidar depois do playtest. Detalhes em `docs/FULL_GAME.md`.

| ID | Status | Decisão | Evidência |
|---|---|---|---|
| D028 | HIPÓTESE | 12 relíquias novas, duas ou três por arquétipo (lanterna, pá, prisma, cálice, pacto, sal, terço, água benta, boca do porão, urna, relógio, calendário), só no contrato completo. Eventos `ARM_WARD`, `CURSE_BLOCKED`, `REACTIVATE`. Relógio permite no máximo 2 ativações por instância por noite. Cálice e pacto recebem o bônus abissal. | `tests/full-game.test.ts` |
| D029 | HIPÓTESE | No contrato completo, as penalidades adiadas em D017 entram: tormenta bloqueia a primeira célula livre na próxima noite; abismo consome a última relíquia em ordem de leitura. Faixa congelada na abertura; nada na última noite. O contrato curto continua sem penalidades. | `tests/full-game.test.ts` |
| D030 | HIPÓTESE | Auditoria: na última noite do contrato completo, multa de 5 por relíquia que não ativou, cobrada com o tributo. | `tests/full-game.test.ts` |
| D031 | HIPÓTESE | Seis presságios entre noites (50% de chance, da noite 2 até a penúltima), sempre recusáveis, sorteados pelo PRNG de gameplay. | `tests/full-game.test.ts` |
| D032 | HIPÓTESE | Curva do completo 10/22/38/58/85/120/165/220; cálice comum 5 (+12/+6); calendário comum 5 (+2 por noite passada). Bot com 300 seeds: curto 56%, completo 22,7%. Calendário e cálice dominam as bancadas vencedoras: revisar no playtest. | `tests/sim/balance.test.ts` (`SIM_FULL=300`) |
| D050 | HIPÓTESE | Metaprogressão (etapa 6): no contrato completo, 4 relíquias novas começam liberadas (lanterna, sal, cálice, terço) e 8 abrem por marcos: calendário (1ª partida), boca do porão (2 destruídas numa partida), pá (10 noites pagas), pacto (terminar com maldição 40+), água benta (perder pela maldição), relógio (noite 5 do completo), prisma (vencer o curto), urna (12 destruídas no total). Trancadas não aparecem no mercado, recompensas nem presságios. O curto e o desafio do dia não mudam. Numeração D050+ para não colidir com threads paralelas. | `tests/meta.test.ts` |
| D051 | HIPÓTESE | Lembranças: 1 por noite paga, +4 ao vencer o curto, +8 ao vencer o completo, +2 por nível de juros na vitória. | `tests/meta.test.ts` |
| D052 | HIPÓTESE | Melhorias compradas com lembranças, permanentes, valem da próxima partida em diante e nunca no desafio do dia: cofre de reserva (6, +3 óbolos iniciais), freguesia fiel (10, primeira renovação grátis), sino de bronze (16, +1 opção de recompensa). | `tests/meta.test.ts` |
| D053 | HIPÓTESE | Juros: níveis 1–5 do contrato completo, liberados ao vencer o nível mais alto atual; cada nível aumenta os tributos em 8% (arredonda para cima). Bot (150 seeds, tudo liberado + melhorias): 0 → 22,7%, 1 → 15,3%, 2 → 9,3%, 3 → 4%, 5 → 3,3%. Recorde de saldo só conta sem juros. Travar relíquias não reduziu a vitória do bot (só iniciais 20,7% vs. tudo 16%). | `tests/sim/meta-balance.test.ts` (`SIM_META=150`) |
| D033 | HIPÓTESE | A tela da partida deixa de mostrar a prévia exata (ganho, maldição e saldo antes do sino), para o sino ter suspense. `forecastNight`/`previewNight` continuam no motor (laboratório, testes, bots). Reverter é só voltar a desenhar a prévia. Pedido do Rafael em 2026-12-01 ("cara de jogo"). | `src/ui/app.ts` |

## v0.5.0 — 2026-12-02 (etapa 4 do plano "cara de jogo": bancada que cresce e pedido da noite)
Pedido do Rafael (2026-12-01): implementar o plano do diagnóstico, separado em threads. Números são hipóteses para o playtest. `RULES_VERSION` sobe para `alpha-0.2` (saves antigos vão para backup, como em D027).

| ID | Status | Decisão | Evidência |
|---|---|---|---|
| D040 | HIPÓTESE | Bancada que cresce: a grade continua 5×5, mas a partida começa com o 3×3 central liberado. Casa nova se compra na própria bancada, só encostada (N, L, S, O) numa casa liberada, por 3 + 2 × casas já compradas (3, 5, 7…; as 16 custam 288). Casas trancadas ficam sempre vazias, então o resolvedor não muda. Compra de relíquia, movimento, recompensa, presságios e o bloqueio da tormenta só usam casas liberadas. Comprar casa é transação (limpa o desfazer). Vale nos dois contratos. A pena inicial vai de (0,4) para (1,3). | `src/core/bench.ts`, `tests/bench-growth.test.ts` |
| D041 | HIPÓTESE | Pedido da noite: a cada noite o morto faz um pedido; cumprir paga gorjeta de 30% do tributo (mínimo 3), que entra antes do tributo. Oito tipos: preferida (paga de novo o que a relíquia X render, até 2× a gorjeta), aversão (se X acordar: sem gorjeta e +6 de maldição; X é sempre uma relíquia de despertar da bancada), movimento (≥ 3 + noite/2 ativações), silêncio (1 a 3 ativações), nada parado (toda relíquia ativa, com ≥ 3), variedade (3 famílias), alma leve (maldição termina menor; só com maldição ≥ 10), oferenda (algo destruído; gorjeta em dobro; só com Anel ou Bocarra). Noite 1: pedido fixo "movimento, 2 ativações". O sorteio usa seed própria (seed, noite) e não consome o PRNG de gameplay: mercado, recompensas e presságios saem iguais. | `src/core/requests.ts`, `tests/requests.test.ts` |
| D042 | HIPÓTESE | Balanceamento com D040 e D041 (bot com 300 seeds, que compra casa só quando a bancada enche e não persegue pedidos): curto 63,3% (antes 56%), completo 18,0% (antes 22,7%). O completo ficou mais duro; revisar no playtest antes de mexer na curva. | `tests/sim/balance.test.ts` (`SIM_FULL=300`) |

## v0.6.0 — 2026-12-03 (Alpha 0.3: correções de resolução e prévia)
Pedido do Rafael (2026-12-03, Prompt Mestre de Otimização §7). Nenhum número de balanceamento mudou.

| ID | Status | Decisão | Evidência |
|---|---|---|---|
| D060 | CORREÇÃO | Maldição 100 encerra a noite antes do acerto: sem gorjeta do pedido, sem multa, sem tributo, sem penalidade, sem recompensa, sem nova noite. A produção feita até a maldição fica na bolsa (nada é pago). `requestOutcome` da noite fica `{fulfilled:false, tip:0}`. `RULES_VERSION` continua `alpha-0.2`: só muda o saldo de uma partida já perdida, e subir a versão mandaria saves em andamento para o backup. | `tests/alpha03.test.ts` (REPRO-1) |
| D061 | CORREÇÃO | Acerto de contas único (`settle` em `src/core/run.ts`), usado pelo sino e pela prévia. Saldo nunca fica negativo; o que falta é `deficit = tributo + multa − (bolsa + produção + gorjeta)`. `NightSummary.settlement` é opcional no save (saves antigos continuam válidos, sem subir `SCHEMA_VERSION`) e validado quando existe. `forecastNight.balanceAfter` continua para os bots. | `tests/alpha03.test.ts` (REPRO-2) |
| D062 | PROPOSTA (reverte D033, revogável) | A prévia do sino volta à mesa, como pede o Prompt Mestre de Otimização (§05): produção, gorjeta, multa, dívida, sobra/déficit e maldição antes/depois, atualizada a cada ação. Ligada por padrão, com opção "Mostrar prévia do sino" nas configurações para quem prefere o suspense de D033. Rafael decide se fica ligada por padrão. | `src/ui/app.ts` `renderForecast` |
| D063 | HIPÓTESE (UI) | Linguagem de estados da bancada: alcance com símbolo por tipo (✧ acorda, ⧉ copia, ✕ destrói, ↻ reativa), contorno pontilhado para "só o primeiro", sólido no alvo previsto; número da ordem de ação; "z" e cinza para parada; tracejado vermelho para quem será destruída. Forma + texto (aria-label), nunca só cor. | `src/ui/style.css` (bloco ALPHA 0.3) |

