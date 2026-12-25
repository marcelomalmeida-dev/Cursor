import { emptySource, type SourceState } from "../../../shared/signal.ts"
import type { StayRow } from "../../../shared/stay.ts"
import type { HeaderData, PlaceRow, TransportRow, TripPage } from "./model.ts"

export type ScenarioId = "bilbao" | "basileia" | "ongoing" | "past" | "nodate"

function ready<T>(rows: T[]): SourceState<T> {
  return { rows, total: rows.length, capped: false, hasMore: false, status: "ready" }
}

const bilbaoTrip: TripPage = {
  id: "3b369d3ce30a80e49361c64c9c3aeb76",
  title: "Bilbao & San Sebastián 2027",
  start: "2027-04-21",
  end: "2027-04-27",
  people: 3,
}

const bilbaoStays: StayRow[] = [
  {
    id: "stay-bilbao",
    name: "Apartamento Casco Viejo",
    address: "Calle Jardines, 4, 48005 Bilbao",
    checkIn: "2027-04-21T15:00:00",
    checkOut: "2027-04-24T11:00:00",
    conditions: "Casa",
    status: "Reservado",
    price: 486,
    paid: 150,
  },
  {
    id: "stay-ss",
    name: "Hotel Niza",
    address: "Calle Zubieta, 56, 20007 San Sebastián",
    checkIn: "2027-04-24T14:00:00",
    checkOut: "2027-04-27T11:00:00",
    conditions: "Pequeno-almoço",
    status: "Cancelamento Gratuito",
    price: 612.4,
    paid: 0,
  },
]

const bilbaoTransports: TransportRow[] = [
  { id: "tr-out", name: "TP Porto → Bilbao", cost: 214.8, paid: 214.8 },
  { id: "tr-back", name: "TP Bilbao → Porto", cost: 198.5, paid: 0 },
  { id: "tr-train", name: "Euskotren Bilbao → San Sebastián", cost: 36.6, paid: 36.6 },
]

const bilbaoPlaces: PlaceRow[] = [
  { id: "p1", name: "Mercado de la Ribera", status: "Confirmado", visited: false, cost: 0 },
  { id: "p2", name: "Guggenheim Bilbao", status: "Confirmado", visited: false, cost: 18 },
  { id: "p3", name: "Casco Viejo", status: "Confirmado", visited: false, cost: null },
  { id: "p4", name: "Pintxos em San Sebastián", status: "Ideia", visited: false, cost: 45 },
  { id: "p5", name: "Monte Igueldo", status: "Ideia", visited: false, cost: 12 },
  { id: "p6", name: "Praia de La Concha", status: "Confirmado", visited: false, cost: null },
]

const basileiaTrip: TripPage = {
  id: "3b369d3ce30a80469b44dc7e2dfa4f06",
  title: "Basileia Carnaval 2027",
  start: "2027-02-14",
  end: "2027-02-17",
  people: null,
}

export function sampleHeader(scenario: ScenarioId): HeaderData {
  if (scenario === "basileia") {
    return {
      trip: ready([basileiaTrip]),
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
          title: "Manchester & Liverpool",
          start: "2026-12-23",
          end: "2026-12-27",
          people: 3,
        },
      ]),
      stays: ready([
        {
          id: "stay-man",
          name: "Luxury 2BR En-suite/Gym/Terrace",
          address: "1 Rochdale Road, Manchester M4 4GE",
          checkIn: "2026-12-23T13:30:00",
          checkOut: "2026-12-27T11:00:00",
          conditions: "Casa",
          status: "Cancelamento Gratuito",
          price: 662.28,
          paid: 662.28,
        },
      ]),
      transports: ready([
        { id: "tr-man", name: "FR1174 Porto → Manchester", cost: 351.94, paid: 351.94 },
      ]),
      places: ready([
        { id: "m1", name: "Maison Café", status: "Confirmado", visited: true, cost: null },
        { id: "m2", name: "The Pasta Factory", status: "Confirmado", visited: true, cost: 42 },
        { id: "m3", name: "Manchester Cathedral", status: "Ideia", visited: false, cost: null },
      ]),
    }
  }
  if (scenario === "past") {
    return {
      trip: ready([
        {
          id: "trip-past",
          title: "Basileia",
          start: "2026-02-20",
          end: "2026-02-24",
          people: 2,
        },
      ]),
      stays: ready([
        {
          id: "stay-sl",
          name: "Apartamento St Louis",
          address: "4 Rue Charles Péguy, 68300 Saint-Louis, France",
          checkIn: "2026-02-20",
          checkOut: "2026-02-24",
          conditions: "Casa",
          status: "Cancelamento Gratuito",
          price: 284.61,
          paid: 120.49,
        },
      ]),
      transports: ready([
        { id: "tr-bas", name: "Voos Basileia - Porto", cost: 115.77, paid: 115.77 },
      ]),
      places: ready([
        { id: "b1", name: "Carnaval de Basileia", status: "Confirmado", visited: true, cost: null },
        { id: "b2", name: "Marktplatz", status: "Confirmado", visited: true, cost: null },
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
    trip: ready([bilbaoTrip]),
    stays: ready(bilbaoStays),
    transports: ready(bilbaoTransports),
    places: ready(bilbaoPlaces),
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
  { id: "bilbao", label: "Bilbao 2027" },
  { id: "basileia", label: "Basileia vazio" },
  { id: "ongoing", label: "Em viagem" },
  { id: "past", label: "Concluída" },
  { id: "nodate", label: "Sem datas" },
]
