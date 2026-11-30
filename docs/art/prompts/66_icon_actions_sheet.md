# 66. Folha de ícones de ação — `icon_actions_sheet`

| | |
|---|---|
| Lote | F (interface completa) |
| Onde aparece | Ícones dos botões: desfazer, vender, renovar ofertas, velocidade, configurações e ajuda. Eu recorto, vetorizo em SVG e o código pinta cada um. |
| Tamanho para gerar | 1536×1024, fundo transparente |
| Arquivo final (eu exporto) | `public/assets/ui/icons/icon_undo.svg`, `icon_sell.svg`, `icon_reroll.svg`, `icon_speed.svg`, `icon_settings.svg`, `icon_help.svg` |
| Anexar no ChatGPT | Anexe o ícone aprovado `icon_obol` e acrescente no fim: "Use a imagem anexada como referência exata do estilo de carimbo." |

Abra uma conversa nova no ChatGPT, cole o bloco abaixo inteiro e mande. Se precisar refazer, peça só a correção na mesma conversa (por exemplo "mesma imagem, mas sem a fumaça").

```text
Gere uma imagem paisagem 1536×1024. Fundo transparente de verdade (PNG com canal alfa), sem sombra projetada. Se não conseguir transparência real, use um fundo liso de uma cor só, magenta puro #FF00FF, sem degradê, sem sombra, sem xadrez e sem magenta no objeto.

Uma folha com seis ícones separados, dispostos em grade de 3 colunas por 2 linhas, com bastante espaço vazio entre eles. Todos no estilo de carimbo de borracha antigo: uma única forma grossa e simples, cor única pergaminho #DED0B5 chapada, sem degradê, sem hachura fina, bordas levemente irregulares como tinta de carimbo em papel, pequenas falhas de tinta. Vista frontal e plana. Os seis, na ordem de leitura:
1. desfazer: uma seta grossa curva voltando para a esquerda;
2. vender: uma mão aberta recebendo uma moeda furada (só a palma e a moeda, forma simples);
3. renovar ofertas: duas setas grossas formando um círculo;
4. velocidade: dois triângulos grossos apontando para a direita, um encostado no outro;
5. configurações: uma chave de fenda antiga cruzada com uma chave de boca;
6. ajuda: um ponto de interrogação grosso dentro de uma etiqueta de papel com furo.
Cada ícone precisa ser reconhecível a 20 pixels: no máximo dois ou três elementos, espaços internos largos. Todos com a mesma espessura de traço e o mesmo tamanho visual.

Enquadramento: cada ícone ocupa cerca de 22% da altura e fica centralizado na sua célula da grade; nenhum ícone encosta em outro nem na borda.

Não inclua: texto, letras ou números (exceto a forma do ponto de interrogação); mais de uma cor; sombra, brilho, volume 3D; moldura, círculo ou quadrado de fundo atrás dos ícones; engrenagem genérica de aplicativo.
```

## Antes de me mandar, confira
- [ ] seis ícones separados, sem encostar
- [ ] mesma espessura de traço em todos
- [ ] uma cor só

Depois anexe a imagem no projeto dizendo o ID (`icon_actions_sheet`). Eu confiro tamanho, transparência, cores e silhueta antes de aprovar.
