# 27. Moldura de painel (9-slice) — `ui_panel_frame`

| | |
|---|---|
| Lote | C (interface) |
| Onde aparece | Borda dos painéis (mercado, livro-caixa, diálogos). O código estica o miolo e repete as laterais; os quatro cantos ficam fixos. |
| Tamanho para gerar | 1024×1024, fundo transparente |
| Arquivo final (eu exporto) | `public/assets/ui/ui_panel_frame.webp` com fatias de 96 px |
| Anexar no ChatGPT | Anexe a imagem aprovada da vela (`relic_candle`) e acrescente no fim: "Use a imagem anexada como referência de luz, traço, hachura e ângulo de câmera." |

Abra uma conversa nova no ChatGPT, cole o bloco abaixo inteiro e mande. Se precisar refazer, peça só a correção na mesma conversa (por exemplo "mesma imagem, mas sem a fumaça").

```text
Gere uma imagem quadrada 1024×1024. Fundo transparente de verdade (PNG com canal alfa), sem sombra projetada. Se não conseguir transparência real, use um fundo liso de uma cor só, magenta puro #FF00FF, sem degradê, sem sombra, sem xadrez e sem magenta no objeto.

Uma moldura retangular vista de frente, plana: tábuas estreitas de madeira escura envernizada (#342A27) formando o quadro, com uma cantoneira de latão gasto (#B49A65) em cada um dos quatro cantos, presa por dois pregos de cabeça redonda. As quatro cantoneiras são iguais. A espessura da madeira é a mesma nos quatro lados, cerca de 8% do lado da imagem. O miolo, dentro da moldura, é completamente vazio e transparente. Pintura digital 2D com acabamento de gravura antiga: massas de cor chapadas, contorno irregular controlado em marrom muito escuro (#16151C), nunca preto puro, mais grosso no lado da sombra; hachuras finas só nas sombras; textura leve de impressão em papel. Paleta restrita: #16151C, #342A27, #B49A65, #E5B56B, #DED0B5, #51465B. Luz quente vinda de cima e da esquerda, igual em todo o quadro. Vista frontal, sem perspectiva.

Enquadramento: a moldura encosta a 2% das bordas da imagem; laterais retas e uniformes, sem nó, rachadura ou detalhe único no meio das laterais (elas serão repetidas).

Não inclua: texto; ornamentos, entalhes ou filigrana; nada dentro do miolo; vidro; sombra; fundo; cantos diferentes entre si.
```

## Antes de me mandar, confira
- [ ] miolo realmente vazio
- [ ] quatro cantos iguais
- [ ] meio das laterais sem detalhe único (vai ser repetido)

Depois anexe a imagem no projeto dizendo o ID (`ui_panel_frame`). Eu confiro tamanho, transparência, cores e silhueta antes de aprovar.
