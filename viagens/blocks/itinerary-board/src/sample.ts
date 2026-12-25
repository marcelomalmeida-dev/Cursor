import type { PlaceCard } from "../../../shared/itinerary.ts"
import { emptySource, type SourceState } from "../../../shared/signal.ts"

export type ScenarioId = "bordeus" | "lucerna" | "ongoing"

export type AreaRow = { id: string; name: string }

export type BoardTrip = {
  id: string
  title: string
  start: string | null
  end: string | null
}

export type BoardData = {
  trip: SourceState<BoardTrip>
  places: SourceState<PlaceCard>
  areas: SourceState<AreaRow>
}

function ready<T>(rows: T[]): SourceState<T> {
  return { rows, total: rows.length, capped: false, hasMore: false, status: "ready" }
}

const bordeusPlaces: PlaceCard[] = [
  {
    id: "p1",
    name: "Mercado dos Capuchinhos",
    dateStart: "2027-05-06T18:30:00",
    dateEnd: null,
    status: "Confirmado",
    visited: false,
    cost: 0,
    category: "Mercado",
    transport: "A Pé",
    areaIds: ["a-bordeus"],
  },
  {
    id: "p2",
    name: "Cité du Vin",
    dateStart: "2027-05-07T10:00:00",
    dateEnd: "2027-05-07T13:00:00",
    status: "Confirmado",
    visited: false,
    cost: 18,
    category: "Atração",
    transport: "A Pé",
    areaIds: ["a-bordeus"],
  },
  {
    id: "p3",
    name: "Porta Cailhau",
    dateStart: "2027-05-07",
    dateEnd: null,
    status: "Confirmado",
    visited: false,
    cost: null,
    category: "Vila/Cidade",
    transport: "A Pé",
    areaIds: ["a-bordeus"],
  },
  {
    id: "p4",
    name: "Jantar em Baiona",
    dateStart: "2027-05-10T20:00:00",
    dateEnd: null,
    status: "Ideia",
    visited: false,
    cost: 45,
    category: "Comida",
    transport: "A Pé",
    areaIds: ["a-baiona"],
  },
  {
    id: "p5",
    name: "Muralhas de Baiona",
    dateStart: null,
    dateEnd: null,
    status: "Ideia",
    visited: false,
    cost: 12,
    category: "Natureza",
    transport: "Autocarro",
    areaIds: ["a-baiona"],
  },
  {
    id: "p6",
    name: "Grande Praia",
    dateStart: "2027-05-11",
    dateEnd: null,
    status: "Confirmado",
    visited: false,
    cost: null,
    category: "Natureza",
    transport: "A Pé",
    areaIds: ["a-baiona"],
  },
  {
    id: "p7",
    name: "Almoço fora das datas",
    dateStart: "2027-05-05",
    dateEnd: null,
    status: "Ideia",
    visited: false,
    cost: 20,
    category: "Comida",
    transport: "Carro",
    areaIds: [],
  },
]

export function sampleBoard(scenario: ScenarioId): BoardData {
  if (scenario === "lucerna") {
    return {
      trip: ready([
        {
          id: "lucerna",
          title: "Lucerna 2027",
          start: "2027-02-09",
          end: "2027-02-12",
        },
      ]),
      places: ready([]),
      areas: ready([]),
    }
  }
  if (scenario === "ongoing") {
    return {
      trip: ready([
        {
          id: "praga",
          title: "Praga & Brno",
          start: "2026-12-23",
          end: "2026-12-27",
        },
      ]),
      places: ready([
        {
          id: "m1",
          name: "Café Exemplo",
          dateStart: "2026-12-25T11:50:00",
          dateEnd: "2026-12-25T12:40:00",
          status: "Confirmado",
          visited: false,
          cost: null,
          category: "Comida",
          transport: "A Pé",
          areaIds: ["a-velha"],
        },
        {
          id: "m2",
          name: "Ponte Carlos",
          dateStart: "2026-12-24",
          dateEnd: null,
          status: "Ideia",
          visited: true,
          cost: null,
          category: "Monumentos",
          transport: "A Pé",
          areaIds: ["a-velha"],
        },
        {
          id: "m3",
          name: "Museu Nacional",
          dateStart: null,
          dateEnd: null,
          status: "Ideia",
          visited: false,
          cost: null,
          category: "Atração",
          transport: "A Pé",
          areaIds: ["a-vino"],
        },
      ]),
      areas: ready([
        { id: "a-velha", name: "Cidade Velha" },
        { id: "a-vino", name: "Vinohrady" },
      ]),
    }
  }
  return {
    trip: ready([
      {
        id: "bordeus",
        title: "Bordéus & Baiona 2027",
        start: "2027-05-06",
        end: "2027-05-12",
      },
    ]),
    places: ready(bordeusPlaces),
    areas: ready([
      { id: "a-bordeus", name: "Bordéus" },
      { id: "a-baiona", name: "Baiona" },
    ]),
  }
}

export function loadingBoard(): BoardData {
  return { trip: emptySource(), places: emptySource(), areas: emptySource() }
}

export const SCENARIOS: Array<{ id: ScenarioId; label: string }> = [
  { id: "bordeus", label: "Bordéus 2027" },
  { id: "lucerna", label: "Lucerna vazio" },
  { id: "ongoing", label: "Em viagem" },
]
