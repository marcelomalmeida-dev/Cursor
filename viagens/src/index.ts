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

worker.customBlock("placesMap", {
  path: "./blocks/places-map",
  command: "npx vite build",
  output: "dist",
  name: "Places map",
  description:
    "Mapa de todos os locais, com pinos, imagens e filtro por ano, incluindo as viagens anteriores.",
  slashCommand: "places-map",
  version: 1,
  dataSources: {
    destinos: {
      name: "Destinos",
      description: "Viagem: título e datas, para o ano de cada local.",
      properties: {
        destino: { name: "Destino", type: "title" as const },
        data: { name: "Data", type: "date" as const },
      },
    },
    locais: {
      name: "Locais a Visitar",
      description: "Sítios com morada, imagem, data e Visitado.",
      properties: {
        name: { name: "Name", type: "title" as const },
        data: { name: "Data", type: "date" as const },
        categoria: { name: "Categoria", type: "select" as const },
        visitado: { name: "Visitado", type: "checkbox" as const },
        morada: { name: "Morada", type: "place" as const },
        imagem: { name: "Imagem", type: "files" as const },
        destinos: { name: "Destinos", type: "relation" as const },
      },
    },
  },
  pages: {},
  grants: [
    {
      action: "page.read",
      resource: ["data_source:destinos", "data_source:locais"],
    },
    { action: "network.fetch", resource: "https://tile.openstreetmap.org" },
    { action: "network.fetch", resource: "https://upload.wikimedia.org" },
    { action: "network.fetch", resource: "https://dynamic-media-cdn.tripadvisor.com" },
    { action: "network.fetch", resource: "https://assets.simpleviewinc.com" },
    { action: "network.fetch", resource: "https://2f1a7f9478.visitscotland.net" },
    { action: "network.fetch", resource: "https://cdn-eidpp.nitrocdn.com" },
    { action: "network.fetch", resource: "https://swtdmsmedia.newmindmedia.com" },
    { action: "network.fetch", resource: "https://cdn.sanity.io" },
    { action: "network.fetch", resource: "https://hips.hearstapps.com" },
    { action: "network.fetch", resource: "https://i2-prod.bristolpost.co.uk" },
    { action: "network.fetch", resource: "https://img1.oastatic.com" },
    { action: "network.fetch", resource: "https://ivycollection.com" },
    { action: "network.fetch", resource: "https://offloadmedia.feverup.com" },
    { action: "network.fetch", resource: "https://theoutdoorguide.co.uk" },
    { action: "network.fetch", resource: "https://www.alderking.com" },
    { action: "network.fetch", resource: "https://www.crerarhotels.com" },
    { action: "network.fetch", resource: "https://www.gigglingsquid.com" },
    { action: "network.fetch", resource: "https://www.ice.org.uk" },
    { action: "network.fetch", resource: "https://www.islesofglencoe.co.uk" },
    { action: "network.fetch", resource: "https://www.planningpotential.co.uk" },
    { action: "network.fetch", resource: "https://www.romanbaths.co.uk" },
    { action: "network.fetch", resource: "https://www.royalcrescent.co.uk" },
    { action: "network.fetch", resource: "https://www.walkhighlands.co.uk" },
    { action: "network.fetch", resource: "https://avccxlqtlq.cloudimg.io" },
    { action: "network.fetch", resource: "https://bristol-barkers.co.uk" },
    { action: "network.fetch", resource: "https://cdn.myvegantown.org.uk" },
  ],
})

const wishlist = {
  name: "Wishlist de Destinos",
  description: "Ideias de viagem, com datas e preços vistos.",
  properties: {
    destino: { name: "Destino", type: "title" as const },
    estado: { name: "Estado", type: "select" as const },
    data: { name: "Data", type: "date" as const },
    voos: { name: "Voos", type: "number" as const },
    estadia: { name: "Estadia", type: "number" as const },
    destinoPlaneado: { name: "Destino Planeado", type: "relation" as const },
  },
}

worker.customBlock("nextTrip", {
  path: "./blocks/next-trip",
  command: "npx vite build",
  output: "dist",
  name: "Próxima viagem",
  description:
    "Abre na próxima viagem: o que falta, dia a dia, custos, estadia e mapa. Junta transportes, estadias e locais.",
  slashCommand: "proxima-viagem",
  version: 1,
  dataSources: {
    destinos,
    estadias,
    transportes: {
      ...transportes,
      properties: {
        ...transportes.properties,
        data: { name: "Data", type: "date" as const },
      },
    },
    locais: {
      name: locais.name,
      description: locais.description,
      properties: {
        name: locais.properties.name,
        data: locais.properties.data,
        estado: locais.properties.estado,
        visitado: locais.properties.visitado,
        custo: locais.properties.custo,
        categoria: locais.properties.categoria,
        morada: locais.properties.morada,
        destinos: locais.properties.destinos,
      },
    },
    wishlist,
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
        "data_source:wishlist",
      ],
    },
    {
      action: "page.insert",
      resource: ["data_source:estadias", "data_source:transportes", "data_source:locais"],
    },
    {
      action: "page.update",
      resource: ["data_source:destinos", "data_source:locais"],
    },
    { action: "network.fetch", resource: "https://tile.openstreetmap.org" },
  ],
})
