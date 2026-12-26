import { emptySource, type SourceState } from "../../../shared/signal.ts"
import type { TransportRow, Trip, Wish } from "../../../shared/nextTrip.ts"
import type { StayRow } from "../../../shared/stay.ts"
import type { LinkedPlace, NextTripData, PastData, TripPlace, TripRows } from "./model.ts"

/** Everything here is invented, the drawings too. The repo is public: no real bookings, prices or addresses. */

export const SCENARIOS = [
  { id: "vazia", label: "Longe, vazia", now: "2026-12-25T09:40" },
  { id: "meio", label: "Longe, a meio", now: "2026-12-25T09:40" },
  { id: "perto", label: "Faltam 10 dias", now: "2027-04-26T09:40" },
  { id: "durante", label: "Durante", now: "2027-05-08T09:40" },
  { id: "vespera", label: "Véspera", now: "2027-05-05T18:00" },
  { id: "completa", label: "Completa", now: "2027-03-01T09:40" },
  { id: "passada", label: "Passada", now: "2027-06-01T09:40" },
  { id: "semdatas", label: "Sem datas", now: "2026-12-25T09:40" },
  { id: "sinal", label: "Sem sinal", now: "2026-12-25T09:40" },
  { id: "wishlist", label: "Wishlist", now: "2026-12-25T09:40" },
  { id: "passadas", label: "Passadas", now: "2026-12-25T09:40" },
  { id: "nenhuma", label: "Nenhuma marcada", now: "2028-01-01T09:40" },
] as const

export type ScenarioId = (typeof SCENARIOS)[number]["id"]

export function ready<T>(rows: T[]): SourceState<T> {
  return { rows, total: rows.length, capped: false, hasMore: false, status: "ready" }
}

/** Stands in for a photo: sky, hill and ground in flat tones. */
function drawing(sky: string, hill: string, ground: string): string {
  return `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="900" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice"><path fill="${sky}" d="M0 0h400v300H0z"/><path fill="${hill}" d="M0 190 90 110l70 60 80-95 160 120v105H0z"/><path fill="${ground}" d="M0 230q200-45 400 0v70H0z"/></svg>`,
  )}`
}

const LAKE = drawing("#b9c7cf", "#5d7383", "#3b5b76")
const COAST = drawing("#d9d2c3", "#8c8b74", "#2e6f52")
const CITY = drawing("#cfc6bd", "#94786a", "#5a4d46")

const FAR = "sample-lucerna"
const BUSY = "sample-bordeus"

export const TRIPS: Trip[] = [
  { id: FAR, title: "Lucerna", start: "2027-02-09", end: "2027-02-12", people: null, lat: 47.0502, lon: 8.3093, cover: LAKE },
  { id: BUSY, title: "Bordéus e Baiona", start: "2027-05-06", end: "2027-05-12", people: 3, lat: 44.0, lon: -1.0, cover: COAST },
  { id: "sample-porto", title: "Porto", start: "2026-06-10", end: "2026-06-12", people: 2, lat: 41.15, lon: -8.61, cover: CITY },
  { id: "sample-berlim", title: "Berlim", start: "2026-03-03", end: null, people: null, lat: 52.52, lon: 13.4, cover: null },
  { id: "sample-sevilha", title: "Sevilha", start: "2025-05-01", end: "2025-05-04", people: 2, lat: 37.39, lon: -5.99, cover: COAST },
  { id: "sample-copenhaga", title: "Copenhaga", start: null, end: null, people: null, lat: null, lon: null, cover: null },
  { id: "sample-napoles", title: "Nápoles", start: null, end: null, people: null, lat: null, lon: null, cover: CITY },
]

function wish(id: string, name: string, status: string, more: Partial<Wish> = {}): Wish {
  return { id, name, status, start: null, end: null, flights: null, stay: null, people: null, board: null, notes: null, tripIds: [], cover: null, ...more }
}

const WISHES: Wish[] = [
  wish("wish-napoles", "Napoles", "Em Análise", { start: "2027-10-01", end: "2027-10-04", flights: 180, stay: 240, people: 2, board: "Pequeno-almoço", notes: "Voo direto" }),
  wish("wish-costa", "Costa Brava", "Ideia", { start: "2027-08-21", end: "2027-08-29", flights: 195, cover: COAST }),
  wish("wish-ilha", "Ilha Terceira, São Jorge e Pico", "Ideia", { start: "2026-09-10", end: "2026-09-17", flights: 160, stay: 520, people: 2, board: "Casa" }),
  wish("wish-lucerna", "Lucerna", "Reservado", { flights: 100, tripIds: [FAR] }),
  wish("wish-fora", "Reiquiavique", "Descartado", { notes: "Caro no verão" }),
]

function stay(id: string, name: string, checkIn: string, checkOut: string, price: number, paid: number): StayRow {
  return { id, name, address: "Rua de exemplo, 1", checkIn, checkOut, conditions: "Só Quarto", status: "Cancelamento Gratuito", price, paid }
}

function ride(id: string, name: string, kind: string, start: string | null, end: string | null, cost: number | null, paid: number | null): TransportRow {
  return { id, name, kind, start, end, cost, paid }
}

const PLACE_NAMES = [
  "Praça da Bolsa", "Espelho de Água", "Mercado dos Capuchinhos", "Cité du Vin", "Ponte de Pedra",
  "Catedral de Santo André", "Porta Cailhau", "Jardim Público", "Rua Sainte-Catherine", "Grande Teatro",
  "Duna do Pilat", "Arcachon", "Saint-Émilion", "Museu de Aquitânia", "Darwin", "Base Submarina",
  "Catedral de Baiona", "Museu Basco", "Muralhas de Baiona", "Halles de Baiona", "Biarritz, farol",
  "Rochedo da Virgem", "Grande Praia", "Porto dos Pescadores", "Espelette", "Saint-Jean-de-Luz",
  "Côte des Basques", "Guéthary",
]
const CATEGORIES = ["Atração", "Vila/Cidade", "Comida", "Natureza", "Monumentos", "Mercado"]

const CUISINES = ["Tapas", "Pequeno-almoço / Café", "Asiático"]

const pad = (day: number) => String(day).padStart(2, "0")

function places(count: number): TripPlace[] {
  return PLACE_NAMES.slice(0, count).map((name, index) => {
    const day = 6 + Math.floor(index / 4)
    const firm = index % 4 === 0
    const west = day < 9
    return {
      id: `place-${index}`,
      name,
      dateStart: index >= count - 4 ? null : firm ? `2027-05-${pad(day)}T10:30:00` : `2027-05-${pad(day)}`,
      dateEnd: null,
      status: firm || index % 7 === 1 ? "Confirmado" : "Ideia",
      visited: false,
      cost: index % 5 === 0 ? 15 : null,
      category: CATEGORIES[index % CATEGORIES.length]!,
      transport: null,
      areaIds: index % 3 === 0 ? [west ? "area-bordeus" : "area-baiona"] : [],
      lat: index % 9 === 8 ? null : (west ? 44.838 : 43.492) + ((index * 7) % 10) / 1000,
      lon: index % 9 === 8 ? null : (west ? -0.575 : -1.476) + ((index * 3) % 10) / 700,
      address: "Morada de exemplo",
      image: index % 2 ? null : [LAKE, COAST, CITY][index % 3]!,
      cuisines: index % CATEGORIES.length === 2 ? [CUISINES[index % CUISINES.length]!] : [],
    }
  })
}

/** Saved to try some day, close to the first stay. */
function saved(name: string, index: number): TripPlace {
  return {
    ...places(28)[2]!,
    id: `saved-${index}`,
    name,
    dateStart: null,
    status: "Ideia",
    lat: 44.84 + index / 500,
    lon: -0.572,
    image: index % 2 ? COAST : null,
    cuisines: [CUISINES[index % CUISINES.length]!],
  }
}

const busy: TripRows = {
  stays: ready([
    stay("stay-1", "Apartamento Exemplo", "2027-05-06T15:00:00", "2027-05-09T11:00:00", 300, 300),
    stay("stay-2", "Hotel Exemplo", "2027-05-09T14:00:00", "2027-05-12T11:00:00", 360, 100),
  ]),
  transports: ready([ride("ride-1", "Voo de ida", "Voos", "2027-05-06T07:30:00", null, 150, 150)]),
  places: ready([...places(28), ...["Tasca do Cais", "Café Exemplo", "Cantina da Ponte"].map(saved)]),
}

const EMPTY: TripRows = { stays: ready([]), transports: ready([]), places: ready([]) }

const ROWS: Record<ScenarioId, { chosen: string | null; rows: TripRows }> = {
  vazia: { chosen: null, rows: EMPTY },
  meio: {
    chosen: BUSY,
    rows: {
      stays: ready([stay("stay-1", "Apartamento Exemplo", "2027-05-07", "2027-05-09", 200, 50)]),
      transports: ready([ride("ride-0", "Voos ida e volta", "Voos", null, null, 150, 150), ride("ride-2", "Comboio regional", "Comboio", "2027-05-10", null, null, null)]),
      places: ready(places(5)),
    },
  },
  perto: { chosen: null, rows: busy },
  durante: { chosen: null, rows: busy },
  vespera: { chosen: null, rows: busy },
  completa: {
    chosen: BUSY,
    rows: {
      ...busy,
      stays: ready(busy.stays.rows.map((row) => ({ ...row, paid: row.price }))),
      transports: ready([ride("ride-1", "Voos ida e volta", "Voos", "2027-05-06T07:30:00", "2027-05-12T18:10:00", 300, 300)]),
    },
  },
  passada: { chosen: BUSY, rows: busy },
  semdatas: { chosen: "sample-copenhaga", rows: EMPTY },
  sinal: {
    chosen: null,
    rows: { stays: { ...emptySource(), status: "no-signal" }, transports: ready([]), places: ready([]) },
  },
  wishlist: { chosen: null, rows: EMPTY },
  passadas: { chosen: null, rows: EMPTY },
  nenhuma: { chosen: null, rows: EMPTY },
}

export function sampleRows(scenario: ScenarioId): TripRows {
  return ROWS[scenario].rows
}

export function sampleChosen(scenario: ScenarioId): string | null {
  return ROWS[scenario].chosen
}

export function sampleData(scenario: ScenarioId): NextTripData {
  return {
    trips: ready(TRIPS),
    containingId: null,
    rows: ROWS[scenario].rows,
    expenses:
      scenario === "sinal"
        ? { ...emptySource(), status: "no-signal" }
        : ready(
            ["durante", "passada"].includes(scenario)
              ? [
                  { amount: 74.5, type: "Restauração", category: "Viagens" },
                  { amount: 21, type: null, category: "Mercearia" },
                  { amount: 360, type: "Estadia", category: "Viagens" },
                  { amount: 18, type: "Atividades e outros", category: "Outros" },
                  { amount: 9.5, type: null, category: "Viagens" },
                ]
              : [],
          ),
    wishes: ready(WISHES),
    areas: new Map([["area-bordeus", "Bordéus"], ["area-baiona", "País Basco"]]),
    past: PAST,
  }
}

const ALL_PLACES: LinkedPlace[] = places(28).map((place, index) => ({
  id: `all-${index}`,
  name: place.name,
  trip: index % 2 ? "Porto" : "Sevilha",
  tripIds: [index % 2 ? "sample-porto" : "sample-sevilha"],
  cost: place.cost,
  year: index % 2 ? "2026" : "2025",
  date: index % 2 ? "2026-06-11" : "2025-05-02",
  category: place.category,
  visited: index % 3 !== 0,
  lat: (index % 2 ? 41.145 : 37.385) + (index % 5) / 300,
  lon: (index % 2 ? -8.615 : -5.995) + (index % 7) / 300,
  address: null,
  image: null,
}))

const PAST: PastData = {
  stays: ready([
    { tripIds: ["sample-porto"], amount: 140 },
    { tripIds: ["sample-sevilha"], amount: 310 },
  ]),
  transports: ready([{ tripIds: ["sample-porto"], amount: 62.5 }]),
  places: ready(ALL_PLACES),
  expenses: ready([{ tripIds: ["sample-porto"], amount: 84, type: null, category: "Restauração" }]),
}
