# Casa · energia: design (dados de exemplo)

Pedido (Marcelo, 19 dez 2026): bloco com a planta da casa e os aparelhos, para ver o consumo de cada um e se estão a funcionar. Por agora com dados fictícios.

Aprovado: planta com uma bola por aparelho (cor = estado, tamanho = consumo no período), divisões com tom pelo consumo, lista "Quem gasta mais", ficha do aparelho ao clicar, estado "avariado" editável, comparação com a fatura nos 30 dias.

19 dez, 18:21: Marcelo enviou as plantas do projeto (cave, r/c, andar, 1/100). A planta passou a ser a real, um separador por piso, traçada em retângulos a ~98 unidades por metro.

Decisões do Claude (a confirmar): nomes Quarto 1 (trás), Quarto 2 e Quarto 3 (frente); varandas, escadas exteriores e quintal ficam de fora; 20 aparelhos de exemplo distribuídos pelas divisões reais com valores típicos; tarifa de exemplo 0,1658 €/kWh; estados A funcionar / Em espera / Sem sinal / Avariado; "A controlar" mostra avarias, tomadas sem sinal e consumo >30% acima dos mesmos dias da semana nas 3 semanas anteriores; alterações de estado guardadas no browser (localStorage) até haver base de dados.

Para dados reais: base Aparelhos (nome, divisão, x/y, potência, estado, última manutenção) + sync das tomadas. Só `useCasaData.ts` muda.
