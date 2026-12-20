import type { Alerta, Estado, Piso } from "./model"

export type Lang = "pt" | "en"

export const LANGS: { id: Lang; label: string }[] = [
  { id: "pt", label: "PT" },
  { id: "en", label: "EN" },
]

const PISO: Record<Lang, Record<Piso, string>> = {
  pt: { cave: "Cave", rc: "R/C", andar: "1.º andar" },
  en: { cave: "Basement", rc: "Ground floor", andar: "1st floor" },
}

const ESTADO: Record<Lang, Record<Estado, string>> = {
  pt: { ligado: "A funcionar", espera: "Em espera", "sem-sinal": "Sem sinal", avariado: "Avariado" },
  en: { ligado: "Running", espera: "Standby", "sem-sinal": "No signal", avariado: "Broken" },
}

const DIVISAO_EN: Record<string, string> = {
  arrumos: "Storage",
  "cave-esc": "Stairs",
  "cave-wc": "Plant room",
  cozinha: "Kitchen",
  despensa: "Pantry",
  "rc-wc": "WC",
  "rc-esc": "Stairs",
  "rc-circ": "Corridor",
  sala: "Living room",
  hall: "Hall",
  quarto1: "Main bedroom",
  banho: "Bathroom",
  "andar-esc": "Stairs",
  "andar-circ": "Corridor",
  quarto2: "Office",
  quarto3: "Lídia's room",
}

const APARELHO_EN: Record<string, string> = {
  placa: "Hob",
  exaustor: "Extractor",
  forno: "Oven",
  microondas: "Microwave",
  loica: "Dishwasher",
  frigorifico: "Fridge",
  "tv-cozinha": "TV",
  roupa: "Washing machine",
  secar: "Tumble dryer",
  "ac-sala": "Air conditioner",
  "tv-sala": "TV",
  ps4: "PS4",
  "ac-principal": "Air conditioner",
  "tv-principal": "TV",
  "ac-quarto": "Air conditioner",
  "ac-escritorio": "Air conditioner",
  "bomba-calor": "Heat pump (hot water)",
  "bomba-agua": "Water pump",
  monitor: "Monitor",
  "frigo-escritorio": "Fridge",
}

const NOTA_EN: Record<string, string> = {
  placa: "Induction.",
  forno: "About 0.9 kWh per cook.",
  loica: "About 0.9 kWh per wash.",
  frigorifico: "Integrated fridge-freezer A++, about 225 kWh/year.",
  secar: "Heat-pump dryer, 8 kg.",
  ps4: "About 7 years old.",
  "bomba-calor": "COP 2.98; lower output in winter.",
  "bomba-agua": "200 L pressure vessel.",
}

export function pisoNome(lang: Lang, piso: Piso): string {
  return PISO[lang][piso]
}

export function estadoNome(lang: Lang, estado: Estado): string {
  return ESTADO[lang][estado]
}

export function divisaoNome(lang: Lang, id: string, nome: string): string {
  return lang === "en" ? (DIVISAO_EN[id] ?? nome) : nome
}

export function aparelhoNome(lang: Lang, id: string, nome: string): string {
  return lang === "en" ? (APARELHO_EN[id] ?? nome) : nome
}

export function notaTexto(lang: Lang, id: string, nota?: string): string | undefined {
  if (!nota) return undefined
  return lang === "en" ? (NOTA_EN[id] ?? nota) : nota
}

export function alertaTexto(lang: Lang, al: Alerta): string {
  if (lang === "pt") {
    if (al.codigo === "avariado-dias") return `avariado, sem consumo há ${al.dias} dias`
    if (al.codigo === "avariado") return "marcado como avariado"
    if (al.codigo === "sem-sinal") return "a tomada não responde"
    return `consumo ${al.pct}% acima do normal nos últimos 3 dias`
  }
  if (al.codigo === "avariado-dias") return `broken, no use for ${al.dias} days`
  if (al.codigo === "avariado") return "marked as broken"
  if (al.codigo === "sem-sinal") return "the plug is not responding"
  return `use ${al.pct}% above normal over the last 3 days`
}

export const COPY = {
  pt: {
    titulo: "Casa · energia",
    idioma: "Idioma",
    periodo: "Período",
    hoje: "Hoje",
    dias7: "7 dias",
    dias30: "30 dias",
    hojeTexto: "hoje",
    dias7Texto: "7 dias",
    dias30Texto: "30 dias",
    ontem: "ontem",
    antes7: "7 dias antes",
    antes30: "30 dias antes",
    semComparacao: "sem comparação",
    vs: "vs",
    consumo: "Consumo",
    custo: "Custo estimado",
    tarifa: (v: string) => `tarifa EDP, ${v} €/kWh sem IVA`,
    potencia: "Potência agora",
    ligados: (n: number, total: number) => `${n} de ${total} aparelhos a funcionar`,
    controlar: "A controlar",
    piso: "Piso",
    casaToda: "Casa toda",
    vista: "Vista",
    planta: "Planta",
    plantaAria: "Planta da casa",
    corDivisao: "Cor da divisão = consumo",
    tamanhoConsumo: "Tamanho = consumo no período · cor da divisão = consumo",
    arrasta: "Arrasta para rodar · roda para zoom",
    sem3d: "Este browser não mostra 3D. Usa a vista Planta.",
    alpendre: "Alpendre",
    quemGasta: "Quem gasta mais",
    verCasa: "Ver a casa toda",
    mostrarMenos: "Mostrar menos",
    verTodos: (n: number) => `Ver todos (${n})`,
    totalDivisao: "Total da divisão",
    soma: "Soma dos aparelhos",
    contador: "Contador, novembro",
    semTomada: "Sem tomada medida",
    abaConsumo: "Consumo",
    abaAnalise: "Análise",
    consumoCasa: "Consumo da casa",
    porPiso: "Por piso",
    porDivisao: "Por divisão",
    uteis: "Dias úteis",
    fimSemana: "Fim de semana",
    mediaDia: "Média por dia, últimos 30 dias",
    maiorSubida: "Maior subida",
    semSubida: "Nenhum aparelho subiu face ao período anterior.",
    faceAnterior: "face ao período anterior",
    voltar: "← Todos os aparelhos",
    ficha: "Ficha do aparelho",
    dados: "Dados",
    agora: "Agora",
    nominal: "Potência nominal",
    custoPeriodo: "Custo",
    media: "Média por dia",
    manutencao: "Última manutenção",
    spark: "Consumo nos últimos 30 dias",
    ha30: "há 30 dias",
    marca: "Marca",
    modelo: "Modelo",
    serie: "Número de série",
    reparado: "Marcar como reparado",
    avariado: "Marcar como avariado",
  },
  en: {
    titulo: "House · energy",
    idioma: "Language",
    periodo: "Period",
    hoje: "Today",
    dias7: "7 days",
    dias30: "30 days",
    hojeTexto: "today",
    dias7Texto: "7 days",
    dias30Texto: "30 days",
    ontem: "yesterday",
    antes7: "the 7 days before",
    antes30: "the 30 days before",
    semComparacao: "no comparison",
    vs: "vs",
    consumo: "Use",
    custo: "Estimated cost",
    tarifa: (v: string) => `EDP tariff, €${v}/kWh excl. VAT`,
    potencia: "Power now",
    ligados: (n: number, total: number) => `${n} of ${total} appliances running`,
    controlar: "Watch",
    piso: "Floor",
    casaToda: "Whole house",
    vista: "View",
    planta: "Plan",
    plantaAria: "House plan",
    corDivisao: "Room colour = use",
    tamanhoConsumo: "Size = use in the period · room colour = use",
    arrasta: "Drag to rotate · scroll to zoom",
    sem3d: "This browser cannot show 3D. Use the Plan view.",
    alpendre: "Porch",
    quemGasta: "Highest use",
    verCasa: "Show the whole house",
    mostrarMenos: "Show less",
    verTodos: (n: number) => `Show all (${n})`,
    totalDivisao: "Room total",
    soma: "Appliance total",
    contador: "Meter, November",
    semTomada: "Not measured at a plug",
    abaConsumo: "Use",
    abaAnalise: "Analytics",
    consumoCasa: "House use",
    porPiso: "By floor",
    porDivisao: "By room",
    uteis: "Weekdays",
    fimSemana: "Weekend",
    mediaDia: "Daily average, last 30 days",
    maiorSubida: "Largest rise",
    semSubida: "No appliance rose against the previous period.",
    faceAnterior: "against the previous period",
    voltar: "← All appliances",
    ficha: "Appliance card",
    dados: "Details",
    agora: "Now",
    nominal: "Rated power",
    custoPeriodo: "Cost",
    media: "Daily average",
    manutencao: "Last service",
    spark: "Use over the last 30 days",
    ha30: "30 days ago",
    marca: "Brand",
    modelo: "Model",
    serie: "Serial number",
    reparado: "Mark as repaired",
    avariado: "Mark as broken",
  },
} as const

export function idsDivisao(): string[] {
  return Object.keys(DIVISAO_EN)
}

export function idsAparelho(): string[] {
  return Object.keys(APARELHO_EN)
}
