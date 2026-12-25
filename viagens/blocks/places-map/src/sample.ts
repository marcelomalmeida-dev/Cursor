import type { MapPlace } from "../../../shared/placesMap.ts"

/** Invented trips around public landmarks. The repo is public: never paste real rows here. */
const TRIPS = [
  { name: "Lyon", date: "2025-03-08", lat: 45.76, lon: 4.835 },
  { name: "Viena", date: "2025-09-19", lat: 48.208, lon: 16.372 },
  { name: "Praga & Brno", date: "2026-05-14", lat: 50.087, lon: 14.42 },
]
const KINDS = ["Museu", "Mercado", "Ponte", "Jardim", "Miradouro", "Café", "Catedral", "Praça"]
const CATEGORIES = ["Atração", "Mercado", "Monumentos", "Natureza", "Natureza", "Comida", "Monumentos", "Vila/Cidade"]

export const SAMPLE_PLACES: MapPlace[] = TRIPS.flatMap((trip, tripIndex) =>
  Array.from({ length: 24 }, (_, index) => ({
    id: `sample-${tripIndex}-${index}`,
    name: `${KINDS[index % KINDS.length]} ${index + 1}`,
    trip: trip.name,
    year: trip.date.slice(0, 4),
    date: trip.date,
    category: CATEGORIES[index % CATEGORIES.length]!,
    visited: index % 3 !== 0,
    lat: index === 23 ? null : trip.lat + ((index * 7) % 11) / 400,
    lon: index === 23 ? null : trip.lon + ((index * 5) % 13) / 300,
    address: "Morada de exemplo",
    image: null,
  })),
)
