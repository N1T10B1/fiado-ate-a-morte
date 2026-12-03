# Alpha 0.3 — relatório de integração (thread 00)

```text
Thread / tarefa / versão-base: 00 (+02, 05, 09) / Alpha 0.3, Prompt Mestre de Otimização §7 / PRs #13–#17 integrados (build v12, sha256 94ba17db…5b7b9a)
Status: concluída (aguarda aprovação do Rafael para a Alpha 0.4)
Mudanças efetivamente realizadas:
  - Motor: settle() único para sino e prévia; maldição 100 sem gorjeta/multa/pagamento/recompensa (D060);
    déficit real e saldo nunca negativo, NightSummary.settlement (D061).
  - Contratos para UI: src/core/preview.ts (productionPreview, reachOf/reachAt, relicTrace).
  - UI: prévia do sino com veredito por ícone+texto e opção de desligar (D062); maldição prevista na barra;
    alcance por tipo, alvo previsto, ordem de ação, relíquia parada e "será destruída" na bancada (D063);
    linha "Nesta noite" na ficha; hover = foco = toque = arrasto; carimbo e tela de fim com o déficit certo;
    mercado do celular com nomes e alvos de 44 px; ficha cortada no notebook (B008); iPhone 13 sem rolagem e balão sem cobrir a etiqueta da noite (B009).
Arquivos e/ou patch entregue: branch claude/project-thread-a30oqm (PR para a main, sem mesclar);
  build /mnt/project-files/testes/builds/grave-credit-alpha-0.3.html
Testes executados (comandos, resultados, evidências):
  - npm run typecheck: ok (3 configs)
  - npm test: 229 passando, 10 opcionais pulados (eram 210 na baseline; 19 novos em tests/alpha03.test.ts)
  - SIM_FULL=300 npx vitest run tests/sim/balance.test.ts: curto 63,3%, completo 18,0% (idêntico à baseline/D042)
  - npm run build:single: ok
  - node scripts/e2e/alpha03.cjs: 16/16 no Chromium headless (1366×768 mouse/teclado; 390×844 toque)
  - capturas 360×800, 390×844, 1366×768, 1920×1080: sem rolagem horizontal, sem erro de console;
    casa da bancada 53 px (360×800) e 57 px (390×844)
Testes não executados e motivo: Safari/iOS e aparelho físico (indisponíveis); escuta humana (áudio não mudou);
  carregamento sem rede/fontes locais (fica para a 0.4); playtest humano (preparado em docs/TEST_PLAN.md).
Decisões tomadas e suposições: D060–D063. RULES_VERSION e SCHEMA_VERSION mantidos (saves em andamento continuam).
  A prévia volta ligada por padrão porque o Prompt Mestre de Otimização pede; D033 vira opção.
Riscos, pendências e aprovações necessárias: ver "Para o Rafael decidir".
Dependências / próxima tarefa: Alpha 0.4 (balanceamento) só depois da aprovação.
```

## Reproduções (antes da correção, na baseline)
- **REPRO-1**: seed `maldito`, maldição 97, crânio trocado por livro, saldo 1000, pedido "2 ativações". Prévia e sino: `curse_defeat`, gorjeta 3 creditada, saldo final 1039 (devia ser 1036).
- **REPRO-2**: seed `pobre`, crânio vendido, saldo 0. Prévia `balanceAfter = −7`; jogo termina com saldo 3 e nenhum campo diz que faltaram 7. Com Auditoria, carimbo e tela de fim somavam a multa duas vezes (`tributo + multa − saldo já sem a multa`).
A thread de regras e balanceamento reproduziu os mesmos dois defeitos de forma independente.

## Divergências GDD 0.2.0 × jogo atual (registro, sem mudança)
- GDD: bancada 5×5 inteira. Jogo: começa 3×3 e cresce (D040).
- GDD: sem gorjeta/pedidos. Jogo: pedido da noite com gorjeta (D041).
- GDD: prévia como fase própria. Jogo 0.2: sem prévia (D033). Alpha 0.3: prévia contínua, opcional (D062).
- GDD: progressão sem vantagens permanentes. Jogo: melhorias e juros (D052–D053). Avaliação com a thread 01/08.
- GDD: maldição 100 encerra antes de pagamento e recompensas. Jogo 0.2 pagava gorjeta depois: corrigido (D060).

## Organização por threads (briefs)
Paralelismo real nesta rodada: a thread **"Propor ajustes de regras e balanceamento"** (01+08) roda em paralelo, só lê `src/core` e escreve em `scripts/sim/` e propostas; não edita o motor. Integração em série por esta thread (00). As demais ficam como briefs para abrir quando o Rafael aprovar a fase:

| ID | Objetivo nesta fase | Arquivos permitidos | Não objetivos | Aceitação |
|---|---|---|---|---|
| 01 GDD | Matriz das 6 famílias e 24 relíquias; pedidos que puxem decisões espaciais | docs/GDD.md, docs/DECISIONS.md (só propostas) | editar src/ | propostas com critério e evidência |
| 03 Arte | Adendo da bíblia visual para os estados da D063 (alcance, alvo, parada, perigo) | docs/ART_BIBLE.md | gerar assets em massa | lista mínima de ajustes, forma além de cor |
| 05 UX | Tutorial em 3 passos usando a prévia (posicionar, ver alcance, tocar) | src/ui/tutorial.ts, src/ui/dialogue.ts | mudar regra | primeira noite sem bloco de texto |
| 06 Áudio | Mapa evento→som sobre o log atual | docs/AUDIO_BIBLE.md, src/audio/* | mexer no motor | respeita mudo, velocidade, movimento reduzido |
| 07 Narrativa | Textos dos pedidos/presságios com consequência clara antes da decisão | src/ui/strings.ts (só textos) | mudar regras de pedido | tabela por ID pt/en |
| 08 Balanceamento | Harness sobre o motor real, 1.000 seeds por política, propostas | scripts/sim/*, docs/BALANCE.md | aplicar números | CSV/JSON + relatório; A/B com seeds iguais |
| 09 QA | Manter docs/TEST_PLAN.md e scripts/e2e/* a cada integração | tests/*, scripts/e2e/* | corrigir código em paralelo | parecer por gate |

## Para o Rafael decidir (antes da Alpha 0.4)
1. **Prévia do sino** ligada por padrão (D062) ou desligada, como no suspense de D033?
2. **Maldição, mercado, curva de tributos e progressão**: as propostas com números vêm da thread de regras e balanceamento, com simulação no motor real. Nada foi aplicado.
3. **Vantagens permanentes** (melhorias e juros) divergem do GDD inicial: manter, trocar por progressão horizontal, ou decidir depois do playtest?
