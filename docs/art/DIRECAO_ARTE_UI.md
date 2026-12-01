# Direção de arte e UI — Grave Credit
v0.1 | 2026-11-28 | thread de pesquisa de arte | status: **proposta**, parte de `docs/ART_BIBLE.md` v0.1 (PR #7) e `docs/UX.md` v0.1 (PR #8)

Este documento não troca nenhuma regra da bíblia visual: ele a completa com a pesquisa de referências, a direção da interface e a lista de **todas** as imagens do jogo completo, cada uma com o seu prompt em `docs/art/prompts/` (um arquivo por imagem, prontos para colar no ChatGPT).

## 1. Resumo
- **Assets:** 66 imagens no total, em sete lotes (o lote F, interface completa, foi acrescentado em 2026-11-30). O lote A é a amostra que já existia (vela, espelho, livro, fundo da loja, sino). Os outros 53 são novos: as 21 relíquias que faltavam (o jogo completo tem 24, `src/core/relics.ts` no PR #6), 10 ícones, 7 peças de interface, 4 fundos, 3 ilustrações de fim de partida, 6 presságios, 2 telas do jogo completo (auditoria e escolha de contrato) e 1 opcional.
- **UI:** a interface continua feita em código (HTML/CSS). A arte entra onde um objeto pintado ajuda a leitura: relíquias, sino, etiquetas do mercado, lacre, molduras e fundos. Texto nunca vai dentro de imagem.
- **Conceito da interface:** *a tela é o balcão e a papelada da loja.* A régua do topo é o cabeçalho do livro-caixa; o mercado é uma fileira de etiquetas de preço com barbante; o livro-caixa é papel antigo; o sino é o único objeto que o jogador "toca".

## 2. Referências pesquisadas
Estudar, não copiar. Nenhuma referência abaixo entra num prompt pelo nome; os prompts descrevem só material, técnica e composição (bíblia, seção 2).

### 2.1 Cenário: o armazém brasileiro real
> **Atualização 2026-11-30 (ART_BIBLE v0.2, seção 8):** a pedido do Rafael, os fundos agora mostram o armazém de fiado colado ao muro de um cemitério, com a parede do fundo feita de gavetas funerárias, balcão de mármore e paleta fria própria (só nos fundos). Os prompts 04, 32, 33 e 37 seguem esse cenário. A pesquisa abaixo continua valendo para os objetos do ofício (caderneta, recibos no prego, balança, vidros de bala, barbante); as prateleiras de madeira e o ladrilho saíram dos fundos. Por coerência, a textura da bancada (28) virou mármore na paleta dos fundos, e as ilustrações de fim, presságios e telas (34–36, 51–58) mostram o balcão de mármore, mas continuam na paleta quente das relíquias e anexam relíquias como referência, não o fundo.

Matérias sobre vendas e mercearias antigas que ainda funcionam deram objetos concretos, que entraram nos prompts dos fundos:
- **Venda de Gaspar Lopes, perto de Alfenas (MG)**, citada como a mais antiga do Brasil em funcionamento: prateleiras abarrotadas em cômodos escuros, **notas e moedas pregadas no teto com taxinha**, sinos à venda, ferro de passar a carvão, lamparina, papel de embrulho, baleiro, garrafa de pinga com rolha e avisos como "fiado só amanhã" escritos no balcão ([Click Petróleo e Gás](https://clickpetroleoegas.com.br/a-venda-mais-antiga-do-brasil-ainda-funcionando-aberta-ha-quase-200-anos-em-minas-sem-reforma-cheia-de-reliquias-btl96/)).
- **Mercearias de Belém (PA)**: **caderninho de fiado aberto sobre o balcão**, crânio de búfalo usado para brincar com os fregueses, rádio a pilha empoeirado, **filtro de barro**, **baú de peroba** para farinha, charque vendido a retalho ([DOL](https://dol.com.br/especiais/868281/museus-secretos-veja-curiosidades-das-mercearias-de-belem); [DOL, mercearias atravessam o tempo](https://dol.com.br/especiais/868282/mercearias-atravessam-o-tempo-e-contam-a-historia-da-cidade?d=1)).
- Casas tombadas como a [Casa Godinho (SP)](https://capital.sp.gov.br/documents/d/cultura/fichas_selo_de_valor_cultural__casa-godinho) e o [Armazém Senado (RJ)](https://www.timeout.com/pt/rio-de-janeiro/bares/armazem-senado) servem para buscar fotos de balcão, prateleira até o teto e vidros de bala.

O que entrou nos prompts: filtro de barro, baú de madeira, rolo de papel de embrulho, caderneta de fiado, recibos no prego, notas pregadas numa viga, balança de pratos, vidros de bala, ladrilho hidráulico. O que ficou fora: avisos escritos (a imagem não pode ter texto; uma frase como "fiado só amanhã" pode virar texto do jogo, escrito pelo código) e crânio de animal (concorreria com o crânio da relíquia).

### 2.2 Técnica: gravura em jogo
- **Card Shark (Nerial)** mostra como um jogo chega a um visual de época: textura de papel envelhecido e tinta gasta, sombras duras imitando o traço do buril, bordas irregulares, e UI com molduras e tipografia serifada desenhadas junto com a arte ([foro3d](https://foro3d.com/en/2026/mayo/card-shark-estetica-dieciochesca-en-unity-con-photoshop.html)). Lição para nós: a textura de papel e a linha irregular fazem a maior parte do trabalho, e a UI precisa nascer do mesmo material que a arte.
- Kits de UI em estilo gravura no itch.io, como o [Retro Engrave UI kit](https://barely-games.itch.io/retro-engrave-uigui-kit), mostram que molduras e ícones com hachura funcionam em tamanho grande, mas ficam ruidosos em ícones pequenos. Por isso os ícones da régua e das famílias são **carimbo**, não gravura (seção 3.4).
- Vocabulário que funciona bem no ChatGPT: "acabamento de gravura antiga", "hachuras finas só nas sombras", "textura leve de impressão em papel", "massas de cor chapadas". Evitar nomes de artistas ou de jogos.

### 2.3 Geração no ChatGPT: o que costuma dar errado
Da documentação da OpenAI e de relatos no fórum oficial ([cookbook de imagens transparentes](https://developers.openai.com/cookbook/examples/multimodal/transparent-image-assets-for-campaigns-and-presentations); [fórum, fundos transparentes](https://community.openai.com/t/having-trouble-getting-transparent-backgrounds-in-chatgpt-images/1380143)):
- **Transparência:** o modelo consegue gerar PNG com alfa real, mas falha com frequência. O erro mais comum é um **xadrez cinza e branco pintado nos pixels**, que parece transparente e não é. Descrever um fundo ou um cenário no prompt anula o pedido de transparência.
- **Halos e franjas:** recortar o fundo depois deixa contorno claro ou resto de cor.
- **Tamanhos:** só 1024×1024, 1536×1024 e 1024×1536. Os tamanhos finais saem por recorte e redimensionamento.
- **Consistência:** nada garante que duas conversas saiam no mesmo estilo; o que mais ajuda é repetir o mesmo bloco de estilo em todo prompt e anexar uma imagem já aprovada.

Como os prompts lidam com isso:
1. Todo prompt de objeto pede alfa real **e** dá um plano B: "se não conseguir, fundo liso magenta #FF00FF". Magenta não existe na paleta, então eu removo o fundo sem comer o objeto, e confiro o contorno.
2. O bloco de estilo (técnica, paleta, luz, câmera, enquadramento, proibições) é o mesmo texto em todos os prompts do mesmo tipo.
3. A partir da segunda imagem, cada prompt diz qual imagem aprovada anexar.
4. Uma conversa nova por imagem; correções na mesma conversa daquela imagem.

## 3. Direção da interface
### 3.1 Camadas
| Camada | Feita por | Exemplos |
|---|---|---|
| Fundo | imagem (`bg_*`) | loja no computador, loja no celular, fachada no título |
| Superfícies | textura em baixa opacidade + cor lisa da paleta | mármore da bancada, papel do livro-caixa |
| Molduras | imagem 9-slice (`ui_panel_frame`) ou borda CSS | painéis do mercado e do livro-caixa, diálogos |
| Objetos | imagem (`relic_*`, `ui_bell_button`, `ui_price_tag`, `ui_wax_seal`) | relíquias, sino, etiquetas, lacre |
| Ícones | imagem monocromática recolorida por CSS (`icon_*`) | óbolos, tributo, maldição, noite, famílias |
| Texto, números, estados | código | nomes, preços, prévia, foco, seleção, alvo, destruição |

### 3.2 Tipografia (já no código, mantida)
O protótipo usa três fontes livres (licença OFL, Google Fonts) que combinam com a gravura. Recomendo manter:
- **IM Fell English SC** para títulos e o nome do jogo: é a recriação digital de tipos de impressão antigos, o par natural da gravura.
- **Spectral** para texto corrido e descrições.
- **IBM Plex Mono** com algarismos tabulares para todos os números (óbolos, tributo, maldição), para os valores não "dançarem" quando mudam.

O nome "Grave Credit" na tela de título é escrito com IM Fell sobre o emblema `ui_emblem_title`, nunca gerado na imagem (o ChatGPT erra letras e a bíblia proíbe texto em asset).

### 3.3 Cores e estados
Mantém os tokens da bíblia (seções 3 e 7). Seleção em luz de vela, alvo em verde espectral, bloqueio em vermelho ritual, sempre com ícone ou texto junto. Tons de texto `#D97B7B` e `#B39AD6` só na UI, nunca nos prompts.

### 3.4 Ícones em estilo carimbo
Ícones de 20 a 32 px com hachura viram mancha. Proposta: ícones como **carimbo de borracha** de uma cor só, forma grossa, bordas com falhas de tinta. Combinam com o tema burocrático (carimbo de cartório, livro-caixa), leem a 20 px e o código pinta cada um com a cor do estado (`mask-image` no CSS). Eu vetorizo cada um para SVG depois de aprovado.

### 3.5 Movimento
Pouco e lento, sempre desligável (`prefers-reduced-motion` e a chave de Configurações, UX A11Y-08):
- chama da vela no fundo: oscilação de brilho de 2–3%, sem piscar;
- relíquia que ativa: realce em luz de vela que sobe e desce em 150 ms;
- lacre de cera: aparece "carimbado" (escala 1,1 → 1,0 em 120 ms) no pagamento;
- troca do fundo normal para o amaldiçoado (P3): transição de 1–2 s entre noites, nunca durante a resolução.

### 3.6 Celular
O celular usa o mesmo conjunto de imagens, com um fundo próprio (`bg_shop_mobile`) e as relíquias a 128 px. A régua do topo e a barra de botões do rodapé ficam sobre faixas lisas e escuras do fundo, previstas no prompt.

## 4. Inventário completo
Ordem de geração. O índice com links está em [`prompts/INDICE.md`](prompts/INDICE.md).

| Lote | Quando | Imagens |
|---|---|---|
| **A — amostra** | primeiro; define o padrão | 01 vela, 02 espelho, 03 livro, 04 fundo da loja (computador), 05 sino de invocar |
| **B — relíquias** | depois da amostra aprovada | 06 crânio, 07 moeda, 08 pena, 09 sino dos mortos, 10 fio, 11 dente, 12 olho, 13 ampulheta, 14 anel |
| **C — interface** | em paralelo com o B | 15–18 ícones da régua (óbolos, tributo, maldição, noite), 19–24 ícones de família, 25 etiqueta de preço, 26 lacre, 27 moldura 9-slice, 28 textura de mármore do balcão, 29 textura de papel, 30 ícone do app, 31 emblema do título |
| **B2 — relíquias do jogo completo** | logo depois do B | 39 lanterna de cemitério, 40 pá de coveiro, 41 prisma de lágrimas, 42 cálice negro, 43 contrato em sangue, 44 sal grosso, 45 terço de ossos, 46 água benta, 47 boca do porão, 48 urna funerária, 49 relógio parado, 50 calendário rasgado |
| **D — telas** | depois das relíquias | 32 fundo da loja (celular), 33 fachada do título, 34 vitória, 35 derrota por maldição, 36 derrota por dívida, 37 loja amaldiçoada (P3, opcional), 38 mão do proprietário (opcional, depende de decisão) |
| **E — presságios e telas do jogo completo** | por último | 51–56 presságios entre noites (a vela que não apaga, credor impaciente, confessionário, leilão de ossos, mercador de rumores, o assoalho tem fome), 57 auditoria do proprietário, 58 escolha de contrato |
| **F — interface completa** | junto com o C, depois da amostra | 59–60 telas de referência da partida (computador e celular; só para conferir o conjunto, não entram no jogo), 61 medidor de maldição, 62 casa da bancada, 63 placa de botão (9-slice), 64 recibo dos diálogos, 65 ficha do mercado, 66 folha de ícones de ação |

A numeração segue a ordem em que os itens foram pedidos, não a de geração: gere o B2 logo depois do B. As silhuetas das 24 relíquias foram escolhidas para não se repetirem (por exemplo: a pá fica na diagonal oposta à pena, o cálice tem haste fina e a urna é bojuda, o relógio tem argola e tampa e a moeda não). Os seis ícones de família já cobrem todas as 24.

Ordem dentro do lote A (igual à de `arte/prompts-amostra-chatgpt.md`): a vela sozinha primeiro; quando ela estiver boa, as outras quatro com a vela anexada.

Os prompts 01–05 são os mesmos da amostra, com duas mudanças: o plano B do fundo magenta e o bloco de estilo padronizado (o mesmo texto em todas as relíquias).

## 5. Fluxo com o Rafael
> **v2 (2026-12-01, pedido do Rafael):** sem imagens de referência anexadas. Usar [`PROMPTS.md`](PROMPTS.md): um prompt inicial com as regras fixas por tipo (RELÍQUIA, ÍCONE, UI, TEXTURA, FUNDO, CENA, MOCKUP), colado uma vez no começo da conversa, e depois um prompt curto por imagem, na ordem do arquivo. Os passos abaixo valem para a versão antiga.

1. Abrir o arquivo da imagem em `docs/art/prompts/`, colar o bloco `text` numa conversa nova do ChatGPT, anexando o que a tabela do arquivo pede.
2. Conferir os três a cinco itens da lista do arquivo.
3. Anexar a imagem no projeto dizendo o ID. Eu confiro (bíblia, seção 12), recorto o fundo se vier magenta, exporto WebP nos tamanhos certos e registro no manifesto.
4. Se eu pedir correção, voltar na mesma conversa do ChatGPT com a frase de correção que eu mandar.

## 6. Decisões para o Rafael
- **Mão do proprietário (38):** mostrar só a mão da entidade no painel de recompensa? A bíblia permite "no máximo uma mão ou sombra". Recomendo sim, depois que o resto estiver pronto, porque dá rosto ao "proprietário" sem mostrar a entidade. Mãos são onde o ChatGPT mais erra; pode levar várias tentativas.
- **Ícones em carimbo (15–24):** em vez de gravura. Recomendo sim (seção 3.4).
- **Loja amaldiçoada (37):** fica para o P3, quando a maldição alta tiver consequência visual. Pode ser pulada no primeiro jogo completo.
- Continuam pendentes da bíblia: técnica única de gravura, luz da esquerda com câmera a 20°, e uma imagem por relíquia com estados no código.
