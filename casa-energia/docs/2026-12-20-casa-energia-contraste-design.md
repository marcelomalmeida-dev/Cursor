# Casa · energia: contraste e visibilidade

Pedido (Marcelo, 20 dez 2026): o cinzento igual em todos os blocos deixa o ecrã plano. Os cartões, a planta e o texto precisam de mais contraste, sem sair da marca.

Fora deste passo: mudar o layout, ligar Equipamentos, e alterar logótipos, LEDs ou a reconstrução da maquete.

## Superfícies

O fundo do bloco continua transparente, para assentar na página do Notion.

Entram dois tokens novos. `--card` é a superfície dos módulos de leitura. `--field` é o campo da planta e da maquete.

| Token | Claro | Escuro |
| --- | --- | --- |
| `--card` | `#fbfaf8` | `#2a2a27` |
| `--field` | `#ece8e1` | `#21211f` |

Os números do topo, a faixa «A controlar» e o cartão do aparelho usam `--card`, com contorno `1px` em `--ring` (`#cdc8bf` claro, `#44433e` escuro). A planta e a maquete usam `--field`, com o mesmo contorno. O contorno separa o módulo da página e do vizinho.

Os controlos de período, piso e vista mantêm o fundo transparente. O sublinhado laranja do controlo ativo fica.

## Texto e cor da divisão

Na planta, o nome da divisão passa a `--text`. O consumo da divisão passa a `--muted`. Os nomes dos aparelhos mantêm `--text`.

A cor de consumo de cada divisão continua a misturar `--heat`, agora com `--field`. O máximo da mistura passa de 28% para 40%, para a divisão que mais gasta se ler à primeira. A divisão com consumo zero fica em `--field`.

No tema escuro aplicam-se os mesmos papéis, com os valores escuros da marca.

## O que não muda

Tipografia, símbolo, LEDs de 7 px, logótipos, etiquetas da planta e comportamento da maquete ficam como estão. O laranja continua reservado ao estado ativo, à avaria e ao símbolo.

## Verificação

`npm test` e `npm run check` continuam a passar. Na pré-visualização, em claro e em escuro, os cartões distinguem-se da planta, o contorno lê-se, e o nome e o consumo da divisão leem-se sem esforço. A largura de 390 px mantém os controlos visíveis.
