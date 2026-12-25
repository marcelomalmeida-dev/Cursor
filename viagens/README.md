# Viagens

Notion Worker com quatro custom blocks para as viagens. Interface em português europeu.

Leitura de regras: [Soul](https://app.notion.com/p/40669d3ce30a817aae02d34f093cd68a).

## Blocos

**Próxima viagem** (`proxima-viagem`, chave `nextTrip`). O bloco principal. Abre na próxima viagem com datas e, dentro da página de uma viagem, abre nessa. Longe da partida começa pelo que falta; nos últimos 14 dias começa pelo dia a dia; durante a viagem começa por hoje e pela estadia desta noite. Cria linhas em Estadias, Transportes e Locais a Visitar, já ligadas à viagem. Grava `Data` e `Visitado` em Locais e `Pessoas` em Destinos. Não altera nem apaga mais nada. Plano e decisões: `docs/superpowers/plans/2026-12-25-viagens-next-trip.md`.

Um transporte só conta para a ida ou para a volta se tiver `Data`. Um bilhete de ida e volta é uma linha com início e fim.

**Trip header** (`trip-header`). Só leitura. Contagem da viagem, estadia, locais e custos. Os totais saem dos números em bruto de Estadias, Transportes e Locais a Visitar. Não usa rollups nem fórmulas de Destinos.

**Itinerary board** (`itinerary-board`). Um dia por coluna, mais Por agendar. Arrastar um cartão ou escolher o dia grava `Data`. O visto grava `Visitado`. Não escreve mais nada.

**Places map** (`places-map`). Só leitura. Mapa de todos os locais, com pinos, imagem e filtro por ano. Inclui as viagens anteriores. O ano sai da data do local e, se faltar, da data da viagem.

## Dados

Filtro das consultas: `relation: { contains }` no Destino da página. IDs normalizados sem hífenes. Consultas com `subscribe`, tecto de 999, no máximo 3 em voo, prazo de 8 s. Um refresh com `items: []` e erro é falta de sinal, nunca “zero linhas”.

## Develop

```bash
npm install
npm run check
npm test
npm run preview
npm run preview:board
npm run preview:map
npm run preview:next
```

Pré-visualização: `npm run preview`, `npm run preview:board` e `npm run preview:map`. `preview.html` em cada bloco. `?theme=dark`, `?trip=bilbao|basileia|ongoing`. No `preview:next`: `?trip=vazia|meio|perto|durante|completa|passada|semdatas|sinal|nenhuma`.

## Deploy

Não fazer deploy a partir desta VM: não há autenticação Notion.

Na máquina com `ntn` autenticado, a partir desta pasta:

1. Confirmar que não há tag `live/viagens-*` nem deploy mais recente do que esta base.
2. Primeiro deploy: `env -u NOTION_API_TOKEN ntn workers deploy --name viagens`. Actualizações seguintes: `env -u NOTION_API_TOKEN ntn workers deploy` (sem `--name`).
3. Antes de confirmar, `env -u NOTION_API_TOKEN ntn workers databases list` e comparar com Destinos, Estadias, Transportes, Locais a Visitar, Áreas e Wishlist de Destinos. Não passar `--yes` às cegas.
4. `ntn workers customblocks make --key tripHeader`, `--key itineraryBoard`, `--key placesMap` e `--key nextTrip`. Mapear as fontes. O mapa pede os mosaicos e as imagens externas; aprovar essas origens no workspace.
5. Etiquetar o commit: `git tag -a live/viagens-YYYY-MM-DDx` e enviar a tag.
6. Colocar o cabeçalho e o itinerário, já mapeados, no modelo por omissão de Destinos. Depois Duplicate e Move para as viagens novas. O mapa fica numa página de visão geral.
7. Recarregar a página depois do deploy. Confirmar as bindings de cada instância.
