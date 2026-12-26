# Viagens

Notion Worker com um custom block, o Travel hub, para todas as viagens. Interface em português europeu.

Leitura de regras: [Soul](https://app.notion.com/p/40669d3ce30a817aae02d34f093cd68a).

## Bloco

**Travel hub** (`travel-hub`, chave `nextTrip`). Todas as viagens em quatro vistas. A chave ficou do nome antigo, para o bloco já colocado continuar a funcionar.

- **Próximas**: abre na próxima viagem com datas e, dentro da página de uma viagem, abre nessa. Foto e mapa em cima; por baixo, dois cartões que abrem, Transporte e Estadia, e um quadro com uma coluna por dia, só com os locais. Fechados, os cartões dizem o essencial e o que falta (ida, volta, noites); abertos, cada linha abre a reserva e cada falta abre o formulário. Os locais sem dia ficam num terceiro cartão, "Por agendar", logo acima dos dias: aberto, arrastam-se para um dia e de volta, ou escolhe-se o dia nas opções. O "⋯" de cada local abre as opções: abrir no Notion, direções, tirar do dia (limpa a `Data`, hora incluída) e arquivar a página no Notion; ambos com "Anular" (no quadro, no cartão "Por agendar"; nos separadores, no lugar do cartão arquivado). Em ecrãs táteis, onde não se arrasta, o mesmo menu escolhe o dia. Cada local tem uma caixa para marcar `Visitado`. Em "Dias" e em cada tipo, um filtro mostra todos, só os por ver ou só os vistos. No quadro, traz também uma etiqueta com o que é (Comida, Atração, Mercado). Durante a viagem o quadro começa em hoje. Há também uma vista por cada `Categoria` com locais (Restauração, Atrações, etc.); aí o mapa mostra só esses, e a Restauração filtra por `Cozinha`. O separador **Gastos**, ao lado de "Dias", dá o total, o valor por pessoa e quatro somas: Transportes, Estadia, Restauração (Comida e Mercado) e Atividades e outros. Junta as linhas de Gastos com a relação `Viagem` preenchida, agrupadas por `Tipo de viagem`; sem tipo, conta a `Categoria` (Restauração e Mercearia em Restauração, o resto em Atividades e outros), exceto `Viagens`, que pode ser tudo: fica fora da soma e o separador diz quanto é. O preço de uma reserva e o gasto que a paga não se somam: vale o maior. O `Custo` de um local é uma estimativa: vale até haver mais gasto do que isso ou até a viagem acabar. Cada soma diz o que falta pagar e que reservas não têm preço.
- **Hoje**: tudo o que um dia da viagem tem, por ordem: transportes, check-in e check-out, e locais, com hora ou sem ela. Diz o que vem a seguir, esbate o que já passou ou foi visto, e ao lado mostra o mapa do dia, onde se dorme e até três restaurantes guardados sem data, a menos de 2 km. Uma linha com os dias da viagem mostra qualquer outro. Fora de uma viagem, abre no primeiro dia da próxima. Desde a véspera até ao último dia, o bloco abre aqui.
- **Wishlist**: cartões com as linhas da Wishlist e os Destinos sem datas, com preço e preço por pessoa e noite. "Marcar viagem" põe as datas no Destino (cria-o se não existir) e liga-o em `Destino Planeado`.
- **Passadas**: um cartão por viagem, com dias e custo registado, e um mapa com um ponto por viagem, com o nome. O cartão e o ponto abrem a viagem no bloco.

A foto de cada viagem é a capa da página no Notion. Sem capa, usa a primeira foto dos locais; sem fotos, o mapa da zona. Se uma imagem não carregar, passa à seguinte.

O símbolo e "Viagens", em cima, voltam ao início: Hoje durante uma viagem, senão a próxima. As quatro vistas ficam no menu ao lado e "Nova viagem" à direita.

O bloco abre com as últimas linhas lidas, guardadas neste browser (`localStorage`), e troca-as pelas do Notion quando chegam. As fotos pequenas ficam no Cache Storage, quando o servidor da imagem deixa ler o ficheiro. As fotos carregadas no Notion não deixam: dessas fica o endereço assinado enquanto vale, cerca de uma hora. O Notion assina esses endereços dez a dez, numa só fila para todo o bloco, e só depois entrega as linhas, por isso ler todos os locais atrasa a viagem aberta: faz-se uma vez, e as Passadas leem só os locais com preço. Se a forma de uma linha mudar, muda o número da chave em `kept.ts`.

Antes de mudar a interface, rever contra [How to unslop your UI](https://app.notion.com/p/44169d3ce30a8150a545eb1056825b71).

Cria linhas em Destinos, Estadias, Transportes, Locais a Visitar e Wishlist. Grava `Data`, `Visitado` e, ao criar, `Categoria` em Locais; `Destino`, `Data` e `Pessoas` em Destinos; `Estado` e `Destino Planeado` na Wishlist. Arquivar um local arquiva a página em Locais a Visitar (`page.archive`); os blocos não conseguem mover páginas para o lixo, por isso recupera-se no arquivo do Notion. Não apaga mais nada. Plano e decisões: `docs/superpowers/plans/2026-12-25-viagens-next-trip.md`.

Um transporte só conta para a ida ou para a volta se tiver `Data`. Um bilhete de ida e volta é uma linha com início e fim.

"Direções" abre o Google Maps com as coordenadas do local, ou com a morada se não houver. O Notion pede confirmação de cada vez.

O total diz quantas reservas não têm preço, e quais.

## Dados

Filtro das consultas: `relation: { contains }` no Destino da página. IDs normalizados sem hífenes. Consultas com `subscribe`, tecto de 999, no máximo 3 em voo, prazo de 8 s. Um refresh com `items: []` e erro é falta de sinal, nunca “zero linhas”.

Horas: cada uma aparece como no bilhete, no fuso com que foi gravada, e não no do leitor. Ao gravar, a ida (voo ou comboio no primeiro dia) conta como hora de Portugal e o resto como hora do destino, tirada do mapa da viagem. O Notion guarda um só fuso por data, por isso um bilhete de ida e volta fica no fuso do destino e a ida é lida de volta em hora de Portugal. Ver `shared/zones.ts`.

## Develop

```bash
npm install
npm run check
npm test
npm run preview
```

Pré-visualização: `/preview.html` na porta 5177. `?theme=dark`, `?contrast=high`, `?trip=vazia|meio|perto|vespera|durante|completa|passada|semdatas|sinal|wishlist|passadas|nenhuma`. Os dados são inventados. `?slow` mostra a página a carregar por passos, para ver se alguma coisa salta.

## Deploy

Não fazer deploy a partir desta VM: não há autenticação Notion.

Na máquina com `ntn` autenticado, a partir desta pasta:

1. Confirmar que não há tag `live/viagens-*` nem deploy mais recente do que esta base.
2. Primeiro deploy: `env -u NOTION_API_TOKEN ntn workers deploy --name viagens`. Actualizações seguintes: `env -u NOTION_API_TOKEN ntn workers deploy` (sem `--name`).
3. Antes de confirmar, `env -u NOTION_API_TOKEN ntn workers databases list` e comparar com Destinos, Estadias, Transportes, Locais a Visitar, Áreas, Wishlist de Destinos e Gastos. Não passar `--yes` às cegas.
4. Mapear as sete fontes do bloco e aprovar as origens externas (mosaicos, imagens e `www.google.com`).
5. Etiquetar o commit: `git tag -a live/viagens-YYYY-MM-DDx` e enviar a tag.
6. Recarregar a página depois do deploy. Confirmar as bindings do bloco.
