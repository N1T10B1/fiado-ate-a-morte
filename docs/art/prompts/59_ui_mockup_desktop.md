# 59. Tela da partida no computador (referência) — `ui_mockup_desktop`

| | |
|---|---|
| Lote | F (interface completa) |
| Onde aparece | Referência visual da tela principal no computador (docs/UX.md 3.1). Não é exportada. |
| Tamanho para gerar | 1536×1024, opaco |
| Arquivo final (eu exporto) | nenhum (fica em `assets_src/reference/`) |
| Anexar no ChatGPT | Anexe o fundo aprovado `bg_shop_desktop` e 2 ou 3 relíquias aprovadas (vela, espelho, livro) e acrescente no fim: "Use as imagens anexadas como referência: o fundo é o cenário atrás da interface e as relíquias são os objetos sobre a bancada." |

> **Imagem de referência, não vai para o jogo.** Serve para você aprovar o visual da tela inteira antes de eu montar a interface em código. Os textos que o ChatGPT escrever podem sair tortos; o que importa é disposição, peso e cor.

Abra uma conversa nova no ChatGPT, cole o bloco abaixo inteiro e mande. Se precisar refazer, peça só a correção na mesma conversa (por exemplo "mesma imagem, mas sem a fumaça").

```text
Gere uma imagem paisagem 1536×1024. Fundo opaco.

Captura de tela da interface de um jogo de puzzle para computador, vista de frente e plana, como um mockup de interface final. Ao fundo, cobrindo a tela inteira, o interior noturno de um armazém de fiado colado ao muro de um cemitério, em tons frios escuros (#0D1317, #18222A, #26333A), com a parede de gavetas funerárias desfocada e escurecida para não competir. Por cima, a interface em três colunas:
- Topo: uma régua horizontal fina, faixa lisa #16151C com borda de latão #B49A65, com quatro valores lado a lado, cada um com um pequeno ícone em carimbo: noite (lua), óbolos (moeda furada), tributo (balança) e maldição (uma barra estreita vermelho-escura #A34747 parcialmente cheia).
- Centro: a bancada, um tabuleiro 5×5 de casas quadradas sobre o mármore escuro do balcão, com casas de borda fina de latão gasto; quatro casas ocupadas por relíquias pintadas (uma vela, um crânio, um espelho rachado, um livro com cadeado), uma casa com contorno de luz de vela #E5B56B (selecionada) e duas casas vizinhas com contorno tracejado verde espectral #85B6A7 (alcance). Abaixo da bancada, uma linha de prévia em texto pequeno pergaminho #DED0B5 e, centralizado, um grande botão de sineta de latão de balcão sobre uma placa de madeira escura, o elemento mais chamativo da tela.
- Esquerda: o livro-caixa, um painel estreito de papel pergaminho #DED0B5 levemente manchado, emoldurado por madeira escura #342A27 com cantoneiras de latão, com linhas curtas manuscritas em tinta marrom.
- Direita: o mercado, painel igual com quatro fichas de papel pardo presas por barbante, cada uma com um pequeno desenho de relíquia e uma etiqueta de preço; um botão pequeno de latão embaixo.
Estilo: Pintura digital 2D com acabamento de gravura antiga: massas de cor chapadas, contorno irregular controlado em marrom muito escuro (#16151C), nunca preto puro, mais grosso no lado da sombra; hachuras finas só nas sombras; textura leve de impressão em papel. Paleta restrita: #16151C, #342A27, #B49A65, #E5B56B, #DED0B5, #51465B. Os painéis e botões têm o mesmo acabamento de gravura. Luz quente vinda da esquerda sobre a interface; fundo frio. Texto pequeno, curto, em português, poucas palavras; nada de texto grande além dos números.

Enquadramento: 16:9 depois de recortar faixas de cima e de baixo; régua no topo, bancada exatamente no centro, livro-caixa à esquerda (~22% da largura), mercado à direita (~22%).

Não inclua: logotipo ou nome de jogo; personagens, mãos ou rostos; janelas de sistema operacional, cursor ou barra do navegador; brilho neon, vidro fosco, gradientes modernos ou estilo flat de aplicativo; mais de um botão grande; violeta; névoa, fumaça, raios de luz.
```

## Antes de me mandar, confira
- [ ] bancada no centro e sino como destaque principal
- [ ] livro-caixa à esquerda e mercado à direita
- [ ] fundo frio e interface quente, sem competir

Depois anexe a imagem no projeto dizendo o ID (`ui_mockup_desktop`). Eu confiro tamanho, transparência, cores e silhueta antes de aprovar.
