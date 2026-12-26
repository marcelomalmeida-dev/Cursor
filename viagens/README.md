# Viagens

Notion Worker com quatro custom blocks para as viagens. Interface em português europeu.

Leitura de regras: [Soul](https://app.notion.com/p/40669d3ce30a817aae02d34f093cd68a).

## Blocos

**Próxima viagem** (`proxima-viagem`, chave `nextTrip`). O bloco principal, com todas as viagens em três vistas.

- **Próximas**: abre na próxima viagem com datas e, dentro da página de uma viagem, abre nessa. Foto e mapa em cima; por baixo, um quadro com uma coluna por dia: transportes, estadias a atravessar as noites e locais em cartões. O que falta (ida, volta, noites) aparece a tracejado e abre o formulário. Durante a viagem o quadro começa em hoje. Há também uma vista por cada `Categoria` com locais (Restauração, Atrações, etc.); aí o mapa mostra só esses.
- **Wishlist**: cartões com as linhas da Wishlist e os Destinos sem datas, com preço e preço por pessoa e noite. "Marcar viagem" põe as datas no Destino (cria-o se não existir) e liga-o em `Destino Planeado`.
- **Passadas**: um cartão por viagem, com dias e custo registado, e o mapa de todos os locais. Cada viagem abre no bloco.

A foto de cada viagem é a capa da página no Notion. Sem capa, usa a primeira foto dos locais; sem fotos, o mapa da zona. Se uma imagem não carregar, passa à seguinte.

Antes de mudar a interface, rever contra [How to unslop your UI](https://app.notion.com/p/44169d3ce30a8150a545eb1056825b71).

Cria linhas em Destinos, Estadias, Transportes, Locais a Visitar e Wishlist. Grava `Data`, `Visitado` e, ao criar, `Categoria` em Locais; `Destino`, `Data` e `Pessoas` em Destinos; `Estado` e `Destino Planeado` na Wishlist. Não apaga nada. Plano e decisões: `docs/superpowers/plans/2026-12-25-viagens-next-trip.md`.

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

Pré-visualização: `npm run preview`, `npm run preview:board` e `npm run preview:map`. `preview.html` em cada bloco. `?theme=dark`, `?trip=bordeus|lucerna|ongoing`. No `preview:next`: `?trip=vazia|meio|perto|durante|completa|passada|semdatas|sinal|wishlist|passadas|nenhuma`.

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
