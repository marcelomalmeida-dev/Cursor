import { Worker } from "@notionhq/workers"

const worker = new Worker()
export default worker

worker.customBlock("financeAnalytics", {
  path: "./blocks/finance-analytics",
  command: "npx vite build",
  output: "dist",
  name: "Finance analytics",
  description:
    "Finanças: resumo e orçamento, investimentos, juros, contas, objetivos e subscrições.",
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
        subscricao: { name: "Subscrição", type: "relation" },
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
        objetivoInvestimento: {
          name: "Objetivo de investimento",
          type: "number",
        },
      },
    },
    contas: {
      name: "Contas",
      description: "Contas bancárias, com Tipo, Titular e Ativa.",
      properties: {
        nome: { name: "Conta", type: "title" },
        tipo: { name: "Tipo", type: "select" },
        titular: { name: "Titular", type: "select" },
        ativa: { name: "Ativa", type: "checkbox" },
      },
    },
    saldos: {
      name: "Saldos das Contas",
      description: "Saldo de cada conta por rubrica, registado por data.",
      properties: {
        registo: { name: "Registo", type: "title" },
        valor: { name: "Valor", type: "number" },
        data: { name: "Data", type: "date" },
        rubrica: { name: "Rubrica", type: "select" },
        conta: { name: "Conta", type: "relation" },
      },
    },
    investimentos: {
      name: "Investimentos",
      description: "Ativos com Classe, Preço de compra e Em carteira.",
      properties: {
        ativo: { name: "Ativo", type: "title" },
        classe: { name: "Classe", type: "select" },
        compra: { name: "Preço de compra", type: "number" },
        emCarteira: { name: "Em carteira", type: "checkbox" },
        conta: { name: "Conta de custódia", type: "relation" },
      },
    },
    avaliacoes: {
      name: "Avaliações de Investimentos",
      description: "Valor total de cada ativo por data (fecho, compra, venda).",
      properties: {
        registo: { name: "Registo", type: "title" },
        valor: { name: "Valor total", type: "number" },
        data: { name: "Data", type: "date" },
        tipo: { name: "Tipo de registo", type: "select" },
        investimento: { name: "Investimento", type: "relation" },
        conta: { name: "Conta", type: "relation" },
      },
    },
    juros: {
      name: "Juros de Poupança",
      description: "Rendimentos de poupança com imposto e comissões.",
      properties: {
        registo: { name: "Registo", type: "title" },
        data: { name: "Data", type: "date" },
        bruto: { name: "Rendimento bruto", type: "number" },
        imposto: { name: "Imposto retido", type: "number" },
        comissoes: { name: "Comissões", type: "number" },
        taxa: { name: "Taxa anual", type: "number" },
        rubrica: { name: "Rubrica", type: "select" },
        tipo: { name: "Tipo", type: "select" },
        conta: { name: "Conta", type: "relation" },
      },
    },
    subscricoes: {
      name: "Subscrições",
      description: "Subscrições e despesas recorrentes.",
      properties: {
        nome: { name: "Nome", type: "title" },
        valor: { name: "Valor", type: "number" },
        ciclo: { name: "Ciclo", type: "select" },
        estado: { name: "Estado", type: "select" },
        tipo: { name: "Tipo", type: "select" },
        proxima: { name: "Próxima renovação", type: "date" },
        ultimo: { name: "Último débito", type: "date" },
        precoAnterior: { name: "Preço anterior", type: "number" },
        conta: { name: "Conta", type: "relation" },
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
        "data_source:contas",
        "data_source:saldos",
        "data_source:investimentos",
        "data_source:avaliacoes",
        "data_source:juros",
        "data_source:subscricoes",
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
