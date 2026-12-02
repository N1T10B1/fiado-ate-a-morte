# Jogo completo (alpha) — design em hipótese
Pedido do Rafael em 2026-11-28: desenvolver o jogo completo com placeholders, arte e UI numa thread separada, e lapidar depois de jogar. Tudo aqui é **HIPÓTESE** (D028–D032) até o Rafael testar. Números ficam em `src/core/relics.ts` (`RELICS`, `EFFECT`), `src/core/config.ts` (`FULL_CONFIG`) e `src/core/omens.ts` (`OMEN`).

## Contratos
| | Curto | Completo |
|---|---|---|
| Noites | 5 (tributos 10/22/40/65/100) | 8 (10/22/38/58/85/120/165/220) |
| Relíquias | 12 do P1 | 24 |
| Penalidades da maldição | não (D017) | sim (D029) |
| Presságios | não | 50% de chance entre noites, da noite 2 até a penúltima (D031) |
| Auditoria final | não | multa de 5 por relíquia que não ativa na última noite (D030) |

O contrato curto mantém as regras do P1 sem mudança (fixtures do QA continuam valendo). `RULES_VERSION` passou a `alpha-0.1`, então saves do P1 vão para backup.

## Seis arquétipos e as 12 relíquias novas (D028)
| Arquétipo | P1 | Novas |
|---|---|---|
| Necromancia (despertar) | vela, crânio, sino, fio | **lanterna** (início, desperta diagonais), **pá** (desperta a coluna) |
| Reflexo (cópia) | espelho | **prisma** (copia ganho-base de cima e de baixo) |
| Abismo (maldição como recurso) | livro, olho | **cálice** (+12 abissal, +6 maldição), **pacto** (ganha metade da maldição atual, abissal) |
| Purificação | pena, moeda | **sal** (início, −3), **terço** (−8 maldição, +4), **água benta** (bloqueia o próximo aumento de maldição da noite) |
| Devoração | anel, dente | **boca do porão** (devora o 1º vizinho, ganha 2× o preço), **urna** (+6 por destruída na partida) |
| Tempo | ampulheta | **relógio** (o 1º vizinho que já ativou uma vez ativa de novo; máximo 2 ativações por noite; não afeta relógios), **calendário** (início, +2 por noite passada) |

Novos eventos de log: `ARM_WARD`, `CURSE_BLOCKED`, `REACTIVATE`. Novos motivos de `NO_EFFECT`: `no_curse`, `no_destroyed`, `no_prior_night`, `no_reactivation_target`.

## Penalidades da maldição (D029, só no completo)
A faixa é congelada na abertura da noite (a mesma que dá o bônus abissal). Se a noite for paga e não for a última:
- **Tormenta (60–89):** a primeira célula livre da bancada fica bloqueada durante a próxima noite (não aceita compra, recompensa nem movimento).
- **Abismo (90–99):** a última relíquia em ordem de leitura é consumida (conta como destruída para dente e urna).
A prévia avisa qual célula ou relíquia será afetada.

## Auditoria (D030)
Na última noite do contrato completo, cada relíquia que não ativou paga 5 de multa, cobrada junto com o tributo. A prévia mostra a multa.

## Presságios (D031)
Seis dilemas, sempre recusáveis: vela na soleira (vela grátis, +5 maldição), credor (−6 agora, próximo tributo −15), confessionário (−8, −12 maldição), leilão de ossos (rara grátis, +8 maldição), boato (próxima renovação grátis), assoalho com fome (devora a relíquia mais barata e paga 3× o preço).

## Fora do motor
- **Perfil** (`src/persistence/profile.ts`), separado do save: relíquias e presságios vistos, finais vistos, partidas, vitórias, recordes e configurações.
- **Desafio do dia:** contrato completo com seed `diario-AAAA-MM-DD` pela data local.
- **Configurações:** idioma (pt/en), volumes geral/música/ambiente/efeitos, mudo, velocidade da resolução, reduzir movimento.
- **Tutorial** de 3 passos (posicionar, observar alcance, invocar) na primeira partida, revisível no menu.
- **Áudio** sintetizado com Web Audio (`src/audio/`): três buses, desbloqueio no primeiro gesto, suspensão com a aba oculta. Placeholder até a trilha aprovada.

## Metaprogressão (etapa 6, D050–D053)
Código em `src/core/meta.ts` (puro) e `src/persistence/profile.ts` (campo `meta` do perfil); tela em `src/ui/unlocks.ts` ("Livro de desbloqueios" no menu).
- **Relíquias trancadas:** o contrato completo começa com as 12 base + lanterna, sal, cálice e terço. As outras 8 abrem por marcos (D050). A partida guarda o pool com que começou (`RunState.mods`), então desbloquear algo no meio não muda uma partida salva.
- **Lembranças:** moeda entre partidas (D051), mostrada no fim da partida junto com o que foi liberado.
- **Melhorias da loja:** três, compradas uma vez (D052).
- **Juros:** dificuldade do completo, escolhida na página de contrato depois da primeira vitória nele (D053). Aparece no título da noite.
- **Desafio do dia** ignora tudo isso (todas as relíquias, sem juros, sem melhorias).
- Save foi para `schemaVersion` 2 (migração da v1 com modificadores neutros). Perfil antigo herda partidas, vitórias por contrato e derrota por maldição.

## Arte e UI
Placeholders. Os IDs combinados com a thread de arte (PR #11) já estão como classes/molduras na UI: `relic_<id>`, `omen_<id>`, `bg_title`, `screen_contract_select`, `screen_audit`, `end_victory`, `end_defeat_curse`, `end_defeat_debt`. Nada de arte é desenhado por código.

## Balanceamento (D032)
Bot ganancioso com busca local (`tests/sim/bots.ts`, `SIM_FULL=300 npx vitest run tests/sim`), 300 seeds: **curto 56%, completo 22,7%** de vitórias; nenhuma derrota por maldição. Risco conhecido: calendário e cálice aparecem em quase todas as bancadas vencedoras (65 e 63 de 68). É o primeiro ponto a revisar no playtest.
