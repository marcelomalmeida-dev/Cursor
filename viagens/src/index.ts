import { Worker } from "@notionhq/workers"

const worker = new Worker()
export default worker

const destinos = {
  name: "Destinos",
  description: "Viagem: título, datas, pessoas e mapa.",
  properties: {
    destino: { name: "Destino", type: "title" as const },
    data: { name: "Data", type: "date" as const },
    pessoas: { name: "Pessoas", type: "number" as const },
    mapa: { name: "Mapa", type: "place" as const },
  },
}

const estadias = {
  name: "Estadias",
  description: "Alojamento da viagem, com check-in, preço e estado.",
  properties: {
    name: { name: "Name", type: "title" as const },
    estadia: { name: "Check-in / Check-out", type: "date" as const },
    morada: { name: "Morada", type: "place" as const },
    precoTotal: { name: "Preço Total", type: "number" as const },
    pago: { name: "Pago", type: "number" as const },
    condicoes: { name: "Condições", type: "select" as const },
    estado: { name: "Estado", type: "status" as const },
    destinos: { name: "Destinos", type: "relation" as const },
  },
}

const transportes = {
  name: "Transportes",
  description: "Voos, carro e comboio da viagem.",
  properties: {
    transporte: { name: "Transporte", type: "title" as const },
    tipo: { name: "Tipo", type: "select" as const },
    custo: { name: "Custo", type: "number" as const },
    pago: { name: "Pago", type: "number" as const },
    destinos: { name: "Destinos", type: "relation" as const },
  },
}

const locais = {
  name: "Locais a Visitar",
  description: "Sítios planeados, com data, estado e Visitado.",
  properties: {
    name: { name: "Name", type: "title" as const },
    data: { name: "Data", type: "date" as const },
    estado: { name: "Estado", type: "select" as const },
    visitado: { name: "Visitado", type: "checkbox" as const },
    custo: { name: "Custo", type: "number" as const },
    categoria: { name: "Categoria", type: "select" as const },
    tipoTransporte: { name: "Tipo de Transporte", type: "select" as const },
    morada: { name: "Morada", type: "place" as const },
    destinos: { name: "Destinos", type: "relation" as const },
    areas: { name: "Áreas", type: "relation" as const },
  },
}

const areas = {
  name: "Áreas",
  description: "Zonas da viagem, para etiquetar locais.",
  properties: {
    area: { name: "Área", type: "title" as const },
    datas: { name: "Datas", type: "date" as const },
    destinos: { name: "Destinos", type: "relation" as const },
  },
}

worker.customBlock("tripHeader", {
  path: "./blocks/trip-header",
  command: "npx vite build",
  output: "dist",
  name: "Trip header",
  description:
    "Cabeçalho da viagem: contagem, estadia, locais e custos calculados a partir dos números em bruto.",
  slashCommand: "trip-header",
  version: 1,
  dataSources: {
    destinos,
    estadias,
    transportes,
    locais,
  },
  pages: {},
  grants: [
    {
      action: "page.read",
      resource: [
        "containing_page",
        "data_source:destinos",
        "data_source:estadias",
        "data_source:transportes",
        "data_source:locais",
      ],
    },
  ],
})

worker.customBlock("itineraryBoard", {
  path: "./blocks/itinerary-board",
  command: "npx vite build",
  output: "dist",
  name: "Itinerary board",
  description:
    "Quadro do itinerário: um dia por coluna, locais por agendar, e escrita só em Data e Visitado.",
  slashCommand: "itinerary-board",
  version: 1,
  dataSources: {
    destinos,
    locais,
    areas,
  },
  pages: {},
  grants: [
    {
      action: "page.read",
      resource: [
        "containing_page",
        "data_source:destinos",
        "data_source:locais",
        "data_source:areas",
      ],
    },
    {
      action: "page.update",
      resource: "data_source:locais",
    },
  ],
})
