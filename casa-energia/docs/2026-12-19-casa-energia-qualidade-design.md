# Casa · energia: olhar, limpeza e desempenho

Pedido (Marcelo, 19 dez 2026): melhorias de qualidade no bloco já publicado, para o uso diário ficar mais fácil, o ecrã mais limpo e a maquete mais leve. Prioridade: uso, depois limpeza, depois desempenho.

Fora deste passo: ligar a base Equipamentos, leituras reais das tomadas, e partir o código 3D em carregamento separado.

## Olhar de abertura

Ao abrir, o bloco mostra o período, o consumo, o custo e a potência. A faixa «A controlar» fica logo abaixo, com os alertas atuais: consumo acima do normal, aparelho avariado e tomada sem sinal. Um clique no alerta abre o aparelho.

A casa fica a seguir. A cor de cada divisão continua a ser o consumo do período. Na etiqueta da divisão, na planta e na maquete, entra um LED de 7 px quando lá há um aparelho avariado ou sem sinal. Laranja (`--signal`) se houver avaria. Aço (`--heat`) se houver falta de sinal e nenhuma avaria. Sem LED quando a divisão está normal. A avaria ganha à falta de sinal.

A lista «Quem gasta mais» fica à direita, com o mesmo conteúdo e sem destaque novo.

Os dados continuam os do bloco, em `useCasaData.ts`.

## Planta e maquete

Na planta, os nomes dos aparelhos deixam de se sobrepor. Onde dois aparelhos partilham o sítio, os nomes ficam um por cima e outro por baixo. Se dois nomes de aparelhos diferentes ainda se cruzarem, o que aparece mais tarde na lista de aparelhos passa para baixo do seu marcador. Onde um nome sairia do quadro, o nome passa para dentro da divisão, com o texto alinhado para dentro.

Na maquete 3D, a etiqueta da divisão mostra o nome, o consumo e o mesmo LED de estado. A etiqueta do aparelho aparece só no aparelho escolhido ou sob o cursor.

O cartão, os separadores Consumo e Dados, e o símbolo da marca ficam como estão.

## Logótipos das marcas

No separador Dados, Bosch, LG e Beko mostram o logótipo oficial ao lado do nome. O ficheiro entra sem alteração de forma, cor ou proporção, e fica guardado no bloco. No tema claro usa-se a versão oficial para fundo claro. No tema escuro usa-se a versão oficial negativa ou branca da mesma origem, quando essa versão existir. Na maquete, o mesmo logótipo vai na frente do aparelho, pequeno. O logótipo aparece quando está escolhido um piso, ou quando esse aparelho está escolhido. Na vista da casa inteira o logótipo fica escondido, para não competir com os LEDs de estado.

Insuatherm e Alanol ficam só com o nome, salvo se Marcelo entregar o ficheiro oficial. Se o ficheiro oficial de Bosch, LG ou Beko não estiver disponível no momento da implementação, essa marca fica só com o nome. Sem logótipo, o aparelho 3D fica como está. A planta continua com o ponto de estado, sem logótipo.

Origens oficiais, verificadas a 19 dez 2026: Bosch em https://www.bosch-home.com/us/en/c/spotlight/blt291570c5b150eb00/brand-assets , LG em https://www.lg.com/global/our-identity/brand-assets/ , Beko em https://www.bekoeurope.com/press-room/logos/beko/ . Não se usam ficheiros de sítios de download livres, nem os SVG do Simple Icons.

## Desempenho

Ao escolher um aparelho, um período ou uma divisão, a maquete atualiza o anel de seleção, as etiquetas, o tom das divisões e o estado dos aparelhos. Paredes, lajes e mobília só se voltam a construir quando muda o piso, a vista da casa toda, ou o tema.

Se o browser não mostrar 3D, a mensagem atual mantém-se e a vista Planta continua disponível.

## Testes

Os testes atuais de `model.ts` mantêm-se. Acrescenta-se um teste para o estado da divisão:

- laranja quando há pelo menos um aparelho avariado, mesmo que outro esteja sem sinal
- aço quando há falta de sinal e nenhuma avaria
- nenhum estado quando todos os aparelhos estão a funcionar ou em espera

A verificação visual cobre a abertura, o LED laranja na Despensa (máquina de secar avariada), o LED aço na Sala (PS4 sem sinal), a planta sem nomes sobrepostos, o cartão Dados com logótipo Bosch, LG e Beko, e um clique num aparelho com as paredes e a mobília da maquete a manterem-se.
