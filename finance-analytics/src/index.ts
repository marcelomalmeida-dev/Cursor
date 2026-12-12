import { Worker } from "@notionhq/workers"

const worker = new Worker()
export default worker

worker.customBlock("financeAnalytics", {
  path: "./blocks/finance-analytics",
  command: "npx vite build",
  output: "dist",
  name: "Finance analytics",
  description:
    "Resumo de entradas/saídas com filtro de período (mês, trimestre, ano, intervalo).",
  slashCommand: "finance-analytics",
  version: 1,
  dataSources: {
    gastos: {
      name: "Gastos",
      description: "Despesas (saídas) com Data, Valor e Categoria.",
      properties: {
        descricao: { name: "Descrição", type: "title" },
        valor: { name: "Valor", type: "number" },
        data: { name: "Data", type: "date" },
        categoria: { name: "Categoria", type: "select" },
        conta: { name: "Conta (seleção)", type: "select" },
        categoriaRel: { name: "Categorias", type: "relation" },
        mes: { name: "Mês", type: "relation" },
      },
    },
    entradas: {
      name: "Entradas",
      description: "Receitas com Data, Valor e Fonte.",
      properties: {
        descricao: { name: "Descrição", type: "title" },
        valor: { name: "Valor", type: "number" },
        data: { name: "Data", type: "date" },
        fonte: { name: "Fonte", type: "select" },
      },
    },
    categorias: {
      name: "Categorias",
      description: "Categorias de gasto com Objectivo Mensal.",
      properties: {
        nome: { name: "Categoria", type: "title" },
        objectivoMensal: { name: "Objectivo Mensal", type: "number" },
      },
    },
    meses: {
      name: "Meses",
      description: "Linhas mensais com Data e Orçamento global.",
      properties: {
        mes: { name: "Mês", type: "title" },
        data: { name: "Data", type: "date" },
        orcamento: { name: "Orçamento", type: "number" },
      },
    },
  },
  pages: {},
  grants: [
    {
      action: "page.read",
      resource: [
        "data_source:gastos",
        "data_source:entradas",
        "data_source:categorias",
        "data_source:meses",
      ],
    },
    {
      action: "page.update",
      resource: [
        "data_source:categorias",
        "data_source:meses",
        "data_source:gastos",
      ],
    },
    {
      action: "page.insert",
      resource: "data_source:gastos",
    },
  ],
})
