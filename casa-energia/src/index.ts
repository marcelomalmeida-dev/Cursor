import { Worker } from "@notionhq/workers"

const worker = new Worker()
export default worker

// Por agora o bloco não lê nenhuma base de dados.
// Quando houver tomadas inteligentes, entra aqui a fonte Equipamentos
// (e uma sync de leituras) e o useCasaData passa a lê-las.
worker.customBlock("casaEnergia", {
  path: "./blocks/casa-energia",
  command: "npx vite build",
  output: "dist",
  name: "Casa · energia",
  description: "Planta da casa com os aparelhos, o consumo de cada um e o estado.",
  slashCommand: "casa-energia",
  version: 1,
  grants: [],
})
