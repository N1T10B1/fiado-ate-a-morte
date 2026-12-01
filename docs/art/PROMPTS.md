# Grave Credit — prompts de imagem v2 (curtos, sem anexos)
2026-12-01 | substitui `docs/art/prompts/` e `grave-credit-todos-os-prompts.md` para uso no ChatGPT. Mesmos IDs e números.

## Como usar
1. Abra uma conversa nova no ChatGPT e cole o **Prompt inicial** abaixo. Ele responde "Pronto.".
2. Depois copie **um bloco por mensagem**, na ordem deste arquivo, e espere a imagem antes do próximo.
3. Não anexe nada. Cada bloco começa com o TIPO (RELÍQUIA, ÍCONE, UI, TEXTURA, FUNDO, CENA, MOCKUP), e o prompt inicial já diz ao ChatGPT as regras de cada tipo.
4. Para corrigir, responda na mesma conversa com uma frase curta: "Refaça a #07 sem letras na moeda."
5. Se as imagens começarem a fugir do estilo (é comum depois de umas 15 imagens na mesma conversa), abra uma conversa nova, cole de novo o prompt inicial e siga do ponto onde parou.
6. Salve cada imagem com o nome do ID (ex.: `relic_candle.png`) e me mande. Eu confiro, recorto e exporto.

---

## Prompt inicial (colar uma vez, no começo da conversa)

```text
Você vai gerar as artes do jogo Grave Credit, uma imagem por mensagem. Siga estas regras em TODAS as imagens desta conversa, mesmo que eu não as repita. Cada pedido começa com um TIPO: aplique as regras gerais e as daquele tipo. O pedido só descreve o conteúdo; formato, estilo, luz e paleta vêm daqui. Responda só com a imagem.

REGRAS GERAIS
- Técnica: pintura digital 2D com acabamento de gravura antiga. Massas de cor chapadas; contorno irregular em marrom muito escuro #16151C (nunca preto puro), mais grosso no lado da sombra; hachura fina só nas sombras; textura leve de impressão em papel. No máximo três valores por objeto (luz, meio-tom, sombra) e um brilho pontual.
- Luz: vela quente #E5B56B vindo de cima e da esquerda; sombras frias #51465B a #16151C caindo para baixo e para a direita.
- Paleta QUENTE (padrão de todos os tipos, menos FUNDO): #16151C preto, #342A27 madeira, #B49A65 latão, #E5B56B luz de vela, #DED0B5 pergaminho, #51465B cinza. Cores de destaque só quando o pedido mandar, e cada uma em no máximo 10% da área: #A34747 vermelho ritual, #8063A6 violeta, #85B6A7 verde espectral.
- Nunca: texto, letras, números, runas, símbolos, assinatura ou marca d'água; sangue escorrendo ou gore; fumaça, névoa, partículas, halo ou bloom (salvo se o pedido mandar); aparência 3D, plástico ou cromado; filigrana; moldura, vinheta ou cartão de fundo (salvo em UI); pessoas e rostos; bandeira ou estereótipos brasileiros; estilo de artista ou de jogo existente.
- Fundo transparente: PNG com alfa real. Se não conseguir, use fundo liso magenta #FF00FF, sem degradê, sem sombra e sem xadrez.

TIPOS
RELÍQUIA: 1024×1024, fundo transparente. Um único objeto em repouso, vista três-quartos com a câmera 20° acima, como pousado num balcão. Centralizado, ocupando 70–80% da maior dimensão, 10% de margem livre em volta, base a 85% da altura. Sem chão e sem sombra projetada. Silhueta reconhecível a 32 px. Todas as relíquias no mesmo tamanho visual, luz e traço.
ÍCONE: 1024×1024, fundo transparente. Carimbo de borracha antigo: forma única, grossa e simples, uma só cor #DED0B5 chapada, borda irregular com falhas de tinta, vista frontal plana. Ocupa 70% da altura, 15% de margem. Reconhecível a 20 px. Sem hachura, sombra ou volume.
UI: fundo transparente, vista frontal plana sem perspectiva, paleta quente. Toda área chamada de "lisa" fica uniforme e sem detalhe, porque vai receber texto ou ser esticada. Sem texto.
TEXTURA: 1024×1024, opaca, vista de cima plana, contraste baixo e uniforme, repetível lado a lado sem emenda, sem objetos e sem ponto de luz.
FUNDO: opaco, paleta FRIA no lugar da quente: #0D1317, #18222A, #26333A, #3B4A50, #5F6E72, #9AA4A6 (o mais claro); #B07A45 respingo de vela só na borda esquerda, até 10%; #5A3434 só em lacres, até 3%. Sem violeta e sem verde. Contorno fino #0D1317. Perspectiva frontal, ponto de fuga central e baixo, contraste baixo, clima de silêncio e umidade. Cenário fixo: armazém de fiado colado ao muro de um cemitério antigo; a parede do fundo é o muro de gavetas funerárias de pedra caiada usado como gaveteiro (algumas abertas com latas sem rótulo, vidros de bala e barbante; outras lacradas com uma nota de fiado em branco num prego); balcão de mármore cinza-escuro gasto, como lápide deitada; guichê de latão oxidado à direita; porta de ferro entreaberta à esquerda para a alameda do cemitério ao luar. Sem nomes ou datas, sem caveiras, cruzes grandes ou anjos, sem prateleiras de madeira marrom.
CENA: 1536×1024, opaca, paleta quente. Vista de quem está atrás do balcão; objetos sobre tampo de mármore cinza-escuro (#51465B com sombras #16151C). A cena ocupa 70% do quadro e as bordas se dissolvem em #16151C liso. Terço de baixo calmo.
MOCKUP: imagem de referência da tela do jogo, opaca, regras gerais; aqui pode haver texto pequeno em português.

Confirme respondendo só "Pronto." e aguarde o primeiro pedido.
```

---

## Lote A — amostra (comece aqui)

### 01 · relic_candle
```text
RELÍQUIA — relic_candle (Vela funerária). Vela de cera amarelada, grossa e um pouco torta, com escorridos endurecidos, num castiçal baixo de latão gasto com alça em argola. Chama pequena e calma: núcleo #E5B56B, borda fina #85B6A7. Silhueta: haste vertical com ponta. Evitar: mais de uma vela, castiçal ornamentado.
```

### 02 · relic_mirror
```text
RELÍQUIA — relic_mirror (Espelho partido). Espelho de mão oval, moldura simples de latão escurecido, cabo reto de madeira escura, inclinado na diagonal. Prata manchada e uma única rachadura diagonal limpa; dentro, só um reflexo baço #51465B com leve #85B6A7 ao longo da rachadura. Silhueta: oval com cabo. Evitar: rosto ou figura no vidro, cacos soltos.
```

### 03 · relic_book
```text
RELÍQUIA — relic_book (Livro proibido). Livro-caixa grosso e fechado, couro escuro rachado, cantoneiras e fecho de latão com cadeado pequeno. Fita de marcador #A34747 saindo por baixo. Luz violeta fraca #8063A6 só nas frestas entre as páginas. Capa lisa. Silhueta: bloco horizontal com fecho. Evitar: livro aberto, símbolos na capa, olhos ou bocas.
```

### 04 · bg_shop_desktop
```text
FUNDO — bg_shop_desktop. 1536×1024. Interior do armazém visto de trás do balcão. Terço central = mármore do balcão, liso, escuro e vazio (o tabuleiro do jogo fica por cima). Faixa direita (25%) escura e calma, com o guichê. Nas laterais, poucos objetos pequenos: caderneta de fiado presa por corrente, recibos em branco num prego, balança de pratos. Nada importante perto das bordas de cima e de baixo (vou recortar para 16:9).
```

### 05 · ui_bell_button
```text
RELÍQUIA — ui_bell_button (Sino de invocar, botão principal). Sineta de balcão de armazém em latão gasto, base redonda de madeira escura, pequeno martelo de ferro no topo. Mancha fina #A34747 na borda inferior, como lacre. Ocupa 70% da altura, 15% de margem. Forma robusta, legível como botão a 48 px. Evitar: mão, ondas de som, violeta ou verde.
```

## Lote B — relíquias do jogo base

### 06 · relic_skull
```text
RELÍQUIA — relic_skull (Crânio sussurrante). Crânio humano pequeno de osso velho amarelado, mandíbula presa, dentes gastos e alguns faltando, virado um pouco para a esquerda como quem escuta. Rachadura fina na calota. Órbitas vazias #16151C; num fundo de órbita, um fiapo quase invisível de #85B6A7. Silhueta: bola com mandíbula. Evitar: caveira estilizada ou sorridente, ossos cruzados.
```

### 07 · relic_coin
```text
RELÍQUIA — relic_coin (Moeda de velório). Moeda antiga e grande de latão escurecido, em pé e inclinada em três-quartos, mostrando face e espessura. Furo redondo no centro. Na face, só o relevo gasto de uma pequena chama. Borda serrilhada gasta, pátina nas reentrâncias. Sem cores de destaque. Silhueta: elipse com furo. Evitar: letras, data ou rosto na moeda, pilha de moedas.
```

### 08 · relic_feather
```text
RELÍQUIA — relic_feather (Pena angelical). Uma pena longa de ave grande, cor #DED0B5, em curva suave da esquerda-baixo para a direita-cima, cálamo de osso amarelado, barbas um pouco separadas na ponta. A borda iluminada é a área mais clara da imagem, sem brilho próprio. Sem cores de destaque. Silhueta: traço longo em S na diagonal. Evitar: asas, auréola, pena de escrever.
```

### 09 · relic_bell
```text
RELÍQUIA — relic_bell (Sino dos mortos). Sino de mão de bronze escurecido, boca larga em trapézio, cabo de madeira escura torneada no topo, badalo de ferro aparecendo embaixo. Tira estreita de tecido preto de luto amarrada no cabo. Pátina marrom, não verde. Silhueta: sino clássico com cabo em cima. Evitar: sineta de balcão com base, ondas de som.
```

### 10 · relic_thread
```text
RELÍQUIA — relic_thread (Fio de mortalha). Carretel antigo de madeira escura, de pé, com linha grossa de linho cru #DED0B5. A ponta solta cai numa curva longa para a direita e termina numa agulha de ferro deitada. Só o último terço da linha solta tem leve #85B6A7. Silhueta: carretel com rabo de linha. Evitar: novelo, tesoura, tecido.
```

### 11 · relic_tooth
```text
RELÍQUIA — relic_tooth (Dente do devorador). Uma presa grande, curva e pontuda, de osso amarelado com raiz escurecida e rachada, deitada com a ponta para cima e à direita. Na raiz, um anel de ouro sujo a prende como amuleto, com um cordão fino #A34747. Silhueta: gancho curvo. Evitar: sangue, gengiva, mais de um dente.
```

### 12 · relic_eye
```text
RELÍQUIA — relic_eye (Olho do abismo). Esfera de vidro escuro do tamanho de um punho sobre suporte baixo de latão com três garras e pé redondo. Uma tampa curva de latão cobre a metade de cima, como pálpebra mecânica semicerrada. Na metade visível, íris #8063A6 lisa com pupila escura, como olho de vidro de boneca, olhando um pouco para a esquerda. Silhueta: círculo sobre um pé. Evitar: olho realista, veias, cílios, pele.
```

### 13 · relic_hourglass
```text
RELÍQUIA — relic_hourglass (Ampulheta invertida). Ampulheta antiga de madeira escura e latão, vidro baço, de pé. A areia #DED0B5 está quase toda no bulbo de CIMA, e um fio fino de areia SOBE do bulbo de baixo, contra a gravidade; só esses grãos que sobem têm leve #85B6A7. Silhueta: ampulheta. Evitar: areia caindo para baixo, relógio ou números.
```

### 14 · relic_ring
```text
RELÍQUIA — relic_ring (Anel de sacrifício). Anel grosso e pesado de ouro sujo, visto inclinado. Pedra grande em cabochão liso #A34747, presa por garras pontudas que lembram pequenos dentes. Aro com riscos e mossas, um reflexo quente na pedra. Silhueta: argola com ponto grande em cima. Evitar: dedo, várias pedras, caixa de joia.
```

## Lote B2 — relíquias do jogo completo

### 39 · relic_lantern
```text
RELÍQUIA — relic_lantern (Lanterna de cemitério). Lanterna de ferro fundido escurecido, corpo quadrado com quatro vidros baços, teto em pirâmide baixa, argola no topo. Dentro, chama pequena e imóvel: núcleo #E5B56B, borda #85B6A7. Ferrugem escura nas quinas. Silhueta: casinha quadrada com teto em ponta e argola. Evitar: lampião moderno, cruz no topo.
```

### 40 · relic_shovel
```text
RELÍQUIA — relic_shovel (Pá de coveiro). Pá curta de coveiro, deitada na diagonal: lâmina de ferro estreita e arredondada embaixo à direita, com terra escura seca na ponta; cabo de madeira gasta subindo para a esquerda e terminando em empunhadura em T. Sem cores de destaque. Silhueta: cabo diagonal com T e lâmina larga. Evitar: enxada, pá moderna, ossos, cova.
```

### 41 · relic_prism
```text
RELÍQUIA — relic_prism (Prisma de lágrimas). Prisma triangular de vidro grosso e baço, de pé sobre base baixa de latão. Dentro do vidro, uma única gota em forma de lágrima presa como bolha. Arestas com reflexo fino #85B6A7. Silhueta: triângulo sobre base. Evitar: arco-íris, cristal de joia, rosto na gota.
```

### 42 · relic_chalice
```text
RELÍQUIA — relic_chalice (Cálice negro). Cálice de metal escurecido quase preto, copa funda, haste alta e fina com um nó no meio, pé largo; toques de latão nos relevos gastos. Cheio de líquido escuro parado com reflexo #8063A6 só na superfície. Silhueta: taça alta de haste fina. Evitar: líquido derramado, sangue vermelho, pedras, cruz.
```

### 43 · relic_pact
```text
RELÍQUIA — relic_pact (Contrato em sangue). Pergaminho amarelado meio enrolado: rolo em cima, parte aberta caindo na diagonal, amarrado por fita fina escura. Na parte aberta, só linhas onduladas borradas, sem nenhuma letra. Embaixo, uma impressão digital #A34747 no lugar da assinatura, com leve #8063A6 no papel em volta dela. Silhueta: rolo com folha caindo na diagonal. Evitar: letras ou assinatura legível, pena, mão.
```

### 44 · relic_salt
```text
RELÍQUIA — relic_salt (Sal grosso). Tigela rasa e larga de barro cozido, borda lascada num ponto, com monte baixo de sal grosso em cristais irregulares #DED0B5; alguns grãos soltos na borda. Os cristais só refletem a vela, sem brilho próprio. Sem cores de destaque. Silhueta: tigela baixa com monte arredondado. Evitar: saleiro, colher, brilho.
```

### 45 · relic_rosary
```text
RELÍQUIA — relic_rosary (Terço de ossos). Terço de contas pequenas de osso amarelado num cordão escuro, caído formando uma volta em gota; das pontas unidas embaixo pende uma medalha oval de latão gasto, lisa. Contas com desgaste e tamanhos levemente diferentes. Sem cores de destaque. Silhueta: laço em gota com medalha. Evitar: crucifixo, santo na medalha, crânios nas contas.
```

### 46 · relic_holywater
```text
RELÍQUIA — relic_holywater (Água benta). Ampola de vidro de corpo arredondado e pescoço longo e fino, rolha de cortiça com lacre de cera #DED0B5, barbante amarrado no pescoço. Água clara, levemente amarelada pela luz, um reflexo quente no vidro. Sem cores de destaque. Silhueta: frasco redondo de pescoço longo. Evitar: cruz ou rótulo, água azul, raios de luz.
```

### 47 · relic_maw
```text
RELÍQUIA — relic_maw (Boca do porão). Pequeno alçapão quadrado de tábuas escuras numa moldura de ferro, tampa levantada uns 30° com argola de ferro. Pela fresta, só escuridão #16151C. Na borda da abertura, fileira de pregos tortos e enferrujados apontando para dentro como dentes; ponta de um prego com toque #A34747. Silhueta: caixa quadrada com tampa erguida na diagonal. Evitar: língua, olhos, carne, mão saindo.
```

### 48 · relic_urn
```text
RELÍQUIA — relic_urn (Urna funerária). Urna de cerâmica escura vitrificada, corpo bojudo, ombros largos, duas alças pequenas, tampa de latão em cúpula baixa com puxador, faixa de latão lisa no ombro. Rachadura fina com um pouco de cinza clara escapando. Sem cores de destaque. Silhueta: vaso bojudo com tampa e duas alças. Evitar: nomes ou símbolos, flores, pintura decorativa.
```

### 49 · relic_clock
```text
RELÍQUIA — relic_clock (Relógio parado). Relógio de bolso de latão gasto, aberto, tampa levantada para trás, argola com pedaço curto de corrente no topo. Mostrador #DED0B5 liso com doze traços curtos e nenhum número; dois ponteiros de ferro parados juntos apontando para cima. Vidro trincado num canto, com fio #85B6A7 na trinca. Silhueta: disco com argola e tampa aberta atrás. Evitar: números ou algarismos romanos, engrenagens.
```

### 50 · relic_calendar
```text
RELÍQUIA — relic_calendar (Calendário rasgado). Bloco de calendário de parede pendurado num prego, folhas #DED0B5 presas numa tira de papelão escuro; várias folhas arrancadas deixando tiras rasgadas no alto. A folha da frente tem só uma grade de quadradinhos vazios, sem números; um quadrado riscado com um X #A34747. Ponta de baixo enrolando. Silhueta: retângulo vertical com borda rasgada e prego. Evitar: números, meses, parede atrás.
```

## Lote C — ícones e peças de interface

### 15 · icon_obol
```text
ÍCONE — icon_obol (óbolos). Moeda vista de frente: círculo grosso, furo redondo no centro, borda dupla simples.
```

### 16 · icon_tribute
```text
ÍCONE — icon_tribute (tributo). Balança de pratos de frente: haste vertical, trave horizontal, dois pratos rasos pendurados; o da direita um pouco mais baixo.
```

### 17 · icon_curse
```text
ÍCONE — icon_curse (maldição). Uma chama de vela inclinada com força para a direita, sobre um pavio curto, sem vela embaixo.
```

### 18 · icon_night
```text
ÍCONE — icon_night (noite). Lua crescente fina com a abertura virada para a direita.
```

### 19 · icon_family_necromancia
```text
ÍCONE — icon_family_necromancia. Um osso longo simples (tíbia) deitado na diagonal, pontas arredondadas.
```

### 20 · icon_family_reflexao
```text
ÍCONE — icon_family_reflexao. Losango vertical como caco de espelho, atravessado por uma rachadura em zigue-zague.
```

### 21 · icon_family_abismo
```text
ÍCONE — icon_family_abismo. Olho em amêndoa semicerrado, pupila redonda cheia, pálpebra de cima reta, sem cílios.
```

### 22 · icon_family_purificacao
```text
ÍCONE — icon_family_purificacao. Gota d'água simples com um traço curvo vazado no lado esquerdo.
```

### 23 · icon_family_devoracao
```text
ÍCONE — icon_family_devoracao. Presa curva e pontuda como gancho, raiz larga embaixo.
```

### 24 · icon_family_temporal
```text
ÍCONE — icon_family_temporal. Ampulheta simples: dois triângulos se tocando pela ponta, trave reta em cima e embaixo.
```

### 66 · icon_actions_sheet
```text
ÍCONE — icon_actions_sheet. Exceção de formato: 1536×1024 com seis ícones separados em grade 3×2, espaço largo entre eles, cada um com 22% da altura e mesma espessura de traço. Ordem: 1 desfazer (seta grossa curva voltando à esquerda); 2 vender (palma aberta recebendo moeda furada); 3 renovar (duas setas grossas em círculo); 4 velocidade (dois triângulos para a direita, encostados); 5 configurações (chave de fenda antiga cruzada com chave de boca); 6 ajuda (ponto de interrogação grosso dentro de uma etiqueta com furo).
```

### 25 · ui_price_tag
```text
UI — ui_price_tag. 1536×1024. Etiqueta de preço de papel pardo de embrulho (#B49A65 escurecendo para #342A27 nas bordas), horizontal, canto esquerdo cortado em ponta com ilhós de latão e um pedaço curto de barbante cru saindo para a esquerda. Ocupa 80% da largura. Miolo (60% central) liso.
```

### 26 · ui_wax_seal
```text
UI — ui_wax_seal. 1024×1024. Lacre de cera #A34747 visto de cima, redondo e irregular, bordas achatadas e escorridas. No centro, a marca funda de um sinete com uma chama de vela dentro de um círculo. Ocupa 70% da altura. Sem letras no sinete.
```

### 27 · ui_panel_frame
```text
UI — ui_panel_frame. 1024×1024. Moldura retangular de tábuas estreitas de madeira escura envernizada, cantoneira de latão gasto com dois pregos em cada canto, os quatro cantos iguais. Espessura igual nos quatro lados (8% do lado), encostando a 2% das bordas. Miolo totalmente vazio e transparente. Laterais retas e lisas no meio (serão repetidas).
```

### 28 · tex_marble_counter
```text
TEXTURA — tex_marble_counter. Tampo de mármore cinza-escuro antigo e gasto, como lápide deitada: veios finos irregulares, manchas foscas de uso, marcas de copo muito apagadas. Exceção de paleta: só #0D1317, #18222A, #26333A e veios #3B4A50. Sem brilho de polimento, sem veios claros fortes.
```

### 29 · tex_paper
```text
TEXTURA — tex_paper. Papel de livro-caixa antigo, envelhecido, de #DED0B5 a #B49A65, fibras visíveis, manchas de umidade muito suaves e espalhadas por igual. Sem pauta, sem linhas, sem bordas de folha.
```

### 30 · app_icon
```text
UI — app_icon. Exceção: 1024×1024 opaco com fundo liso #16151C. Uma vela funerária grossa e curta de cera #DED0B5, de frente, chama grande e simples #E5B56B com borda fina #85B6A7. Vela e chama ocupam 70% da altura, centralizadas. Formas grandes, contorno grosso, quase sem hachura: precisa ler a 16 px. Sem castiçal detalhado, sem cantos arredondados.
```

### 31 · ui_emblem_title
```text
UI — ui_emblem_title. 1024×1024. Emblema simétrico de frente: vela funerária acesa ao centro, de pé sobre uma caderneta de fiado fechada e deitada, com uma moeda furada encostada de cada lado; atrás, um arco fino de latão em meia-lua. Chama com borda #85B6A7. Ocupa 75% da largura, base reta (o nome do jogo vai embaixo, escrito pelo código). Sem letras, faixas, brasão ou coroa.
```

### 61 · ui_curse_meter
```text
UI — ui_curse_meter. 1536×1024. Moldura longa e estreita de barra de progresso, como termômetro antigo deitado: tubo de vidro baço vazio, duas abraçadeiras de latão, montado numa tira de madeira escura. Na ponta esquerda, bulbo de vidro com lacre #A34747 apagado. Três marcas de latão sem número em 30%, 60% e 90% do comprimento. Ocupa 85% da largura e 15% da altura. Interior do tubo vazio e transparente.
```

### 62 · ui_bench_slot
```text
UI — ui_bench_slot. 1024×1024, vista de cima. Casa quadrada: rebaixo raso num tampo de mármore cinza-escuro (#26333A com veios discretos #3B4A50), com borda fina de latão embutida e um preguinho em cada canto. Miolo liso e escuro. Ocupa 92% do quadro, borda de latão com 4% do lado. Sem contorno colorido.
```

### 63 · ui_button_plate
```text
UI — ui_button_plate. 1536×1024. Plaqueta horizontal de latão gasto de gaveteiro antigo, cantos levemente arredondados, um parafuso de fenda em cada ponta, pátina escura nas bordas. Ocupa 85% da largura e 30% da altura. Meio (60% central) liso e fosco, sem risco ou reflexo.
```

### 64 · ui_receipt_dialog
```text
UI — ui_receipt_dialog. 1024×1536. Recibo antigo de papel #DED0B5, vertical, borda de cima picotada como destacada de talão, borda de baixo reta, um prego de ferro atravessando o centro do topo. Bordas gastas, mancha discreta de umidade num canto inferior. Ocupa 75% da largura e 88% da altura. Miolo (20% a 80% da altura) liso, sem pauta.
```

### 65 · ui_market_card
```text
UI — ui_market_card. 1536×1024. Ficha horizontal de cartolina parda envelhecida (#B49A65 escurecido, bordas #342A27), presa por barbante cru que passa por dois furos no topo e sobe para fora do quadro. À esquerda, um quadrado mais escuro e rebaixado (lugar da relíquia); à direita, área lisa (lugar do texto). Ocupa 85% da largura e 45% da altura. Sem desenho de relíquia, sem clipes.
```

## Lote D — fundos e fins de partida

### 32 · bg_shop_mobile
```text
FUNDO — bg_shop_mobile. 1024×1536, vertical. O armazém do cenário fixo, recomposto em retrato: parede de gavetas em cima, porta entreaberta na borda esquerda. Faixa do topo (8%) escura e lisa. Da altura 12% a 60%, mármore do balcão liso, escuro e vazio. Faixa de baixo (15%) escura e lisa. Sem porta no centro.
```

### 33 · bg_title
```text
FUNDO — bg_title. 1536×1024. Fachada do armazém à noite vista do outro lado da rua: sobrado baixo de cal descascada colado ao muro do cemitério (o muro de gavetas continua para a direita), porta dupla de ferro entreaberta com bandeira de vidro, vitrine suja com a luz de uma vela dentro (#B07A45, núcleo #E5B56B pequeno) mostrando o balcão. Tabuleta de madeira lisa em branco sobre a porta. Paralelepípedos molhados ao luar. Loja e muro na metade direita; metade esquerda escura e lisa (menu). Deve aceitar também um recorte vertical centrado na porta. Sem postes, carros, fios ou lua grande.
```

### 34 · end_victory
```text
CENA — end_victory (vitória). Exceção de formato: 1024×1024. Caderneta de fiado fechada e amarrada com barbante, lacre #A34747 intacto sobre o nó; ao lado, pequena pilha de moedas furadas de latão e a vela funerária acesa, de chama calma. Alívio contido. Sem letras nas moedas ou na caderneta.
```

### 35 · end_defeat_curse
```text
CENA — end_defeat_curse (derrota por maldição). Exceção de formato: 1024×1024. Vela funerária recém-apagada, pavio preto com brasa #8063A6 na ponta e um único fio fino de fumaça curvando para a esquerda; cera escorrida sobre o castiçal. Ao lado, o livro proibido fechado com luz #8063A6 vazando das frestas (no máximo 15% da área). Sem névoa, sem chama.
```

### 36 · end_defeat_debt
```text
CENA — end_defeat_debt (derrota por dívida). Exceção de formato: 1024×1024. Balança de pratos de latão totalmente desequilibrada: prato esquerdo vazio lá em cima, o direito encostado no mármore com duas moedas furadas. Na frente, caderneta de fiado aberta com riscos ondulados sem nenhuma letra e uma linha riscada em #A34747.
```

### 37 · bg_shop_desktop_cursed (P3, opcional)
```text
FUNDO — bg_shop_desktop_cursed. 1536×1024. O armazém do cenário fixo, com a composição do computador (terço central = mármore do balcão liso e vazio, guichê na faixa direita, porta entreaberta à esquerda), depois de muitas noites de maldição: várias gavetas abertas sozinhas e escuras por dentro, lacres rompidos, umidade escorrendo pela cal, recibos enrolados, porta mais aberta, luar mais fraco. Exceção de paleta: #8063A6 só nas sombras mais fundas, até 10%. Mármore do centro e faixa direita continuam calmos. Sem olhos ou rostos nas gavetas.
```

### 38 · char_owner_hand (opcional, só se você aprovar)
```text
UI — char_owner_hand. 1536×1024. Exceção: pode mostrar uma mão. Uma única mão direita, magra e muito longa, pele acinzentada (#51465B com luzes #DED0B5), unhas longas e limpas, entrando pela borda direita a partir de uma manga escura de casaca. Palma para cima, oferecendo; entre polegar e indicador, um recibo dobrado sem escrita. Cinco dedos, anatomia correta. A mão ocupa os 60% da direita; os 40% da esquerda vazios. Sem rosto, corpo, garras ou anéis.
```

## Lote E — presságios e telas do jogo completo

### 51 · omen_candle_gift
```text
CENA — omen_candle_gift (A vela que não apaga). A vela funerária acesa no castiçal de latão, chama alta, reta e calma com borda #85B6A7, cera intacta como nova; em volta, três tocos de vela apagados e frios, pavio preto.
```

### 52 · omen_creditor
```text
CENA — omen_creditor (Credor impaciente). Exceção: pode mostrar uma sombra. Porta de ferro da loja vista de dentro, com janelinha de vidro sujo e gradeado; atrás do vidro, desfocada, a sombra alta de alguém de chapéu e casaca, sem rosto, com o nó de uma mão encostado no vidro como quem bate. No chão, um envelope de cobrança empurrado por baixo da porta, lacrado em #A34747. Sem texto no envelope.
```

### 53 · omen_confession
```text
CENA — omen_confession (Confessionário). Canto escuro da loja: confessionário estreito de madeira escura com janelinha de treliça fina e cortina pesada meio fechada; luz de vela fraca atrás da treliça desenha um quadriculado no chão; genuflexório vazio à frente. Ninguém visível. Sem cruz grande, santos ou vitrais.
```

### 54 · omen_bone_auction
```text
CENA — omen_bone_auction (Leilão de ossos). Ossos velhos e amarelados enfileirados como mercadoria (um fêmur, uma costela, ossinhos de dedos em fila), cada um com etiqueta de papel pardo em branco amarrada por barbante; à frente, martelo de leiloeiro de madeira escura sobre base redonda. Sem crânio, sem números nas etiquetas.
```

### 55 · omen_rumor
```text
CENA — omen_rumor (Mercador de rumores). Perto da borda do balcão, bilhete de papel dobrado em quatro preso por uma moeda furada; ao lado, xícara de louça lascada com um único fio fino de vapor. Ao fundo, a porta de ferro entreaberta mostra a alameda do cemitério à noite, chão de pedra molhado. Ninguém na cena. Bilhete fechado, sem texto.
```

### 56 · omen_hungry_floor
```text
CENA — omen_hungry_floor (O assoalho tem fome). Exceção: em vez do balcão, o piso de tábuas velhas visto de cima e de lado, com tábuas afundadas formando uma fenda escura; na borda, pregos tortos apontando para dentro como dentes; uma moeda furada caindo para dentro, a meio caminho. Fundo da fenda com #8063A6 muito fraco. Sem boca, língua ou olhos.
```

### 57 · screen_audit
```text
CENA — screen_audit (Auditoria do Proprietário). Exceção: pode mostrar uma sombra. Livro-caixa enorme aberto, páginas com colunas de traços e riscos sem nenhum número ou letra; ao lado, pena de escrever num tinteiro de vidro e a vela funerária quase no fim. Na parede atrás, a sombra enorme e difusa de alguém sentado do outro lado do balcão, inclinado sobre o livro, sem rosto; toque de #8063A6 só no fundo da sombra.
```

### 58 · screen_contract_select
```text
CENA — screen_contract_select (Escolha de contrato). Dois contratos de pergaminho lado a lado com espaço entre eles: à esquerda, uma folha curta dobrada uma vez; à direita, um rolo longo que se desenrola e cai pela borda do balcão. Ambos só com linhas onduladas borradas, sem letras, e um pequeno lacre #A34747 embaixo. Uma pena de escrever deitada entre os dois. Espaço livre acima de cada documento.
```

## Lote F — telas de referência (opcional, por último)
Servem só para ver o conjunto montado; não entram no jogo. O ChatGPT pode inventar textos errados aqui, e tudo bem.

### 59 · ui_mockup_desktop
```text
MOCKUP — ui_mockup_desktop. 1536×1024. Tela de um jogo de puzzle no computador, vista plana. Fundo: o armazém do cenário fixo, escurecido. Topo: régua fina #16151C com borda de latão e quatro valores com ícones de carimbo (lua, moeda furada, balança, barra de maldição #A34747). Centro: tabuleiro 5×5 de casas de mármore com borda de latão; quatro casas com relíquias (vela, crânio, espelho rachado, livro com cadeado); uma casa com contorno #E5B56B e duas com contorno tracejado #85B6A7. Abaixo, uma linha de texto pequeno e a sineta de latão grande, o elemento mais chamativo. Esquerda (22%): painel de papel pergaminho com linhas manuscritas curtas, moldura de madeira escura e cantoneiras de latão. Direita (22%): mesmo painel com quatro fichas pardas presas por barbante, cada uma com relíquia e etiqueta de preço. Sem logotipo, cursor ou janela do sistema; nada de estilo flat ou neon.
```

### 60 · ui_mockup_mobile
```text
MOCKUP — ui_mockup_mobile. 1024×1536. A mesma interface do ui_mockup_desktop numa coluna de celular: régua fina no topo; tabuleiro 5×5 logo abaixo, quase na largura toda; uma linha curta de prévia; topo do mercado aparecendo parcialmente (duas fichas); rodapé fixo escuro com três plaquetas de latão pequenas e, à direita, a sineta de latão maior. Sem moldura de celular nem barra de status.
```
