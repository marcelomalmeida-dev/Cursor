import { emptySource, type SourceState } from "../../../shared/signal.ts"
import type { StayRow } from "../../../shared/stay.ts"
import type { HeaderData, PlaceRow, TransportRow, TripPage } from "./model.ts"

export type ScenarioId = "bordeus" | "lucerna" | "ongoing" | "past" | "nodate"

function ready<T>(rows: T[]): SourceState<T> {
  return { rows, total: rows.length, capped: false, hasMore: false, status: "ready" }
}

const bordeusTrip: TripPage = {
  id: "sample-bordeus",
  title: "Bordéus & Baiona 2027",
  start: "2027-05-06",
  end: "2027-05-12",
  people: 3,
}

const bordeusStays: StayRow[] = [
  {
    id: "stay-bordeus",
    name: "Apartamento Exemplo",
    address: "Rua de exemplo, 1, Bordéus",
    checkIn: "2027-05-06T15:00:00",
    checkOut: "2027-05-09T11:00:00",
    conditions: "Casa",
    status: "Reservado",
    price: 480,
    paid: 150,
  },
  {
    id: "stay-baiona",
    name: "Hotel Exemplo",
    address: "Rua de exemplo, 2, Baiona",
    checkIn: "2027-05-09T14:00:00",
    checkOut: "2027-05-12T11:00:00",
    conditions: "Pequeno-almoço",
    status: "Cancelamento Gratuito",
    price: 600,
    paid: 0,
  },
]

const bordeusTransports: TransportRow[] = [
  { id: "tr-out", name: "Voo de ida", cost: 200, paid: 200 },
  { id: "tr-back", name: "Voo de volta", cost: 200, paid: 0 },
  { id: "tr-train", name: "Comboio Bordéus → Baiona", cost: 30, paid: 30 },
]

const bordeusPlaces: PlaceRow[] = [
  { id: "p1", name: "Mercado dos Capuchinhos", status: "Confirmado", visited: false, cost: 0 },
  { id: "p2", name: "Cité du Vin", status: "Confirmado", visited: false, cost: 18 },
  { id: "p3", name: "Porta Cailhau", status: "Confirmado", visited: false, cost: null },
  { id: "p4", name: "Jantar em Baiona", status: "Ideia", visited: false, cost: 45 },
  { id: "p5", name: "Muralhas de Baiona", status: "Ideia", visited: false, cost: 12 },
  { id: "p6", name: "Grande Praia", status: "Confirmado", visited: false, cost: null },
]

const lucernaTrip: TripPage = {
  id: "sample-lucerna",
  title: "Lucerna 2027",
  start: "2027-02-09",
  end: "2027-02-12",
  people: null,
}

export function sampleHeader(scenario: ScenarioId): HeaderData {
  if (scenario === "lucerna") {
    return {
      trip: ready([lucernaTrip]),
      stays: ready([]),
      transports: ready([]),
      places: ready([]),
    }
  }
  if (scenario === "ongoing") {
    return {
      trip: ready([
        {
          id: "trip-ongoing",
          title: "Praga & Brno",
          start: "2026-12-23",
          end: "2026-12-27",
          people: 3,
        },
      ]),
      stays: ready([
        {
          id: "stay-pra",
          name: "Apartamento Exemplo",
          address: "Rua de exemplo, 3, Praga",
          checkIn: "2026-12-23T13:30:00",
          checkOut: "2026-12-27T11:00:00",
          conditions: "Casa",
          status: "Cancelamento Gratuito",
          price: 500,
          paid: 500,
        },
      ]),
      transports: ready([
        { id: "tr-pra", name: "Voos ida e volta", cost: 300, paid: 300 },
      ]),
      places: ready([
        { id: "m1", name: "Café Exemplo", status: "Confirmado", visited: true, cost: null },
        { id: "m2", name: "Restaurante Exemplo", status: "Confirmado", visited: true, cost: 42 },
        { id: "m3", name: "Ponte Carlos", status: "Ideia", visited: false, cost: null },
      ]),
    }
  }
  if (scenario === "past") {
    return {
      trip: ready([
        {
          id: "trip-past",
          title: "Lucerna",
          start: "2026-03-10",
          end: "2026-03-14",
          people: 2,
        },
      ]),
      stays: ready([
        {
          id: "stay-luc",
          name: "Apartamento Exemplo",
          address: "Rua de exemplo, 4, Lucerna",
          checkIn: "2026-03-10",
          checkOut: "2026-03-14",
          conditions: "Casa",
          status: "Cancelamento Gratuito",
          price: 280,
          paid: 120,
        },
      ]),
      transports: ready([
        { id: "tr-luc", name: "Voos ida e volta", cost: 110, paid: 110 },
      ]),
      places: ready([
        { id: "b1", name: "Ponte da Capela", status: "Confirmado", visited: true, cost: null },
        { id: "b2", name: "Muralha de Musegg", status: "Confirmado", visited: true, cost: null },
      ]),
    }
  }
  if (scenario === "nodate") {
    return {
      trip: ready([
        {
          id: "trip-nodate",
          title: "Wishlist sem datas",
          start: null,
          end: null,
          people: 0,
        },
      ]),
      stays: ready([]),
      transports: ready([]),
      places: ready([{ id: "w1", name: "Sítio por decidir", status: "Ideia", visited: false, cost: null }]),
    }
  }
  return {
    trip: ready([bordeusTrip]),
    stays: ready(bordeusStays),
    transports: ready(bordeusTransports),
    places: ready(bordeusPlaces),
  }
}

export function loadingHeader(): HeaderData {
  return {
    trip: emptySource(),
    stays: emptySource(),
    transports: emptySource(),
    places: emptySource(),
  }
}

export const SCENARIOS: Array<{ id: ScenarioId; label: string }> = [
  { id: "bordeus", label: "Bordéus 2027" },
  { id: "lucerna", label: "Lucerna vazio" },
  { id: "ongoing", label: "Em viagem" },
  { id: "past", label: "Concluída" },
  { id: "nodate", label: "Sem datas" },
]
