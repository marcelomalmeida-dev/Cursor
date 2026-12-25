import type { PlaceCard } from "../../../shared/itinerary.ts"
import { emptySource, type SourceState } from "../../../shared/signal.ts"

export type ScenarioId = "bilbao" | "basileia" | "ongoing"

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

const bilbaoPlaces: PlaceCard[] = [
  {
    id: "p1",
    name: "Mercado de la Ribera",
    dateStart: "2027-04-21T18:30:00",
    dateEnd: null,
    status: "Confirmado",
    visited: false,
    cost: 0,
    category: "Mercado",
    transport: "A Pé",
    areaIds: ["a-bilbao"],
  },
  {
    id: "p2",
    name: "Guggenheim Bilbao",
    dateStart: "2027-04-22T10:00:00",
    dateEnd: "2027-04-22T13:00:00",
    status: "Confirmado",
    visited: false,
    cost: 18,
    category: "Atração",
    transport: "A Pé",
    areaIds: ["a-bilbao"],
  },
  {
    id: "p3",
    name: "Casco Viejo",
    dateStart: "2027-04-22",
    dateEnd: null,
    status: "Confirmado",
    visited: false,
    cost: null,
    category: "Vila/Cidade",
    transport: "A Pé",
    areaIds: ["a-bilbao"],
  },
  {
    id: "p4",
    name: "Pintxos em San Sebastián",
    dateStart: "2027-04-25T20:00:00",
    dateEnd: null,
    status: "Ideia",
    visited: false,
    cost: 45,
    category: "Comida",
    transport: "A Pé",
    areaIds: ["a-ss"],
  },
  {
    id: "p5",
    name: "Monte Igueldo",
    dateStart: null,
    dateEnd: null,
    status: "Ideia",
    visited: false,
    cost: 12,
    category: "Natureza",
    transport: "Autocarro",
    areaIds: ["a-ss"],
  },
  {
    id: "p6",
    name: "Praia de La Concha",
    dateStart: "2027-04-26",
    dateEnd: null,
    status: "Confirmado",
    visited: false,
    cost: null,
    category: "Natureza",
    transport: "A Pé",
    areaIds: ["a-ss"],
  },
  {
    id: "p7",
    name: "Almoço fora das datas",
    dateStart: "2027-04-20",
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
  if (scenario === "basileia") {
    return {
      trip: ready([
        {
          id: "basileia",
          title: "Basileia Carnaval 2027",
          start: "2027-02-14",
          end: "2027-02-17",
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
          id: "manchester",
          title: "Manchester & Liverpool",
          start: "2026-12-23",
          end: "2026-12-27",
        },
      ]),
      places: ready([
        {
          id: "m1",
          name: "Maison Café",
          dateStart: "2026-12-25T11:50:00",
          dateEnd: "2026-12-25T12:40:00",
          status: "Confirmado",
          visited: false,
          cost: null,
          category: "Comida",
          transport: "A Pé",
          areaIds: ["a-nq"],
        },
        {
          id: "m2",
          name: "Manchester Cathedral",
          dateStart: "2026-12-24",
          dateEnd: null,
          status: "Ideia",
          visited: true,
          cost: null,
          category: "Monumentos",
          transport: "A Pé",
          areaIds: ["a-nq"],
        },
        {
          id: "m3",
          name: "The Whitworth",
          dateStart: null,
          dateEnd: null,
          status: "Ideia",
          visited: false,
          cost: null,
          category: "Atração",
          transport: "A Pé",
          areaIds: ["a-ox"],
        },
      ]),
      areas: ready([
        { id: "a-nq", name: "Northern Quarter" },
        { id: "a-ox", name: "Oxford Road / Universidade" },
      ]),
    }
  }
  return {
    trip: ready([
      {
        id: "bilbao",
        title: "Bilbao & San Sebastián 2027",
        start: "2027-04-21",
        end: "2027-04-27",
      },
    ]),
    places: ready(bilbaoPlaces),
    areas: ready([
      { id: "a-bilbao", name: "Bilbao" },
      { id: "a-ss", name: "San Sebastián" },
    ]),
  }
}

export function loadingBoard(): BoardData {
  return { trip: emptySource(), places: emptySource(), areas: emptySource() }
}

export const SCENARIOS: Array<{ id: ScenarioId; label: string }> = [
  { id: "bilbao", label: "Bilbao 2027" },
  { id: "basileia", label: "Basileia vazio" },
  { id: "ongoing", label: "Em viagem" },
]
