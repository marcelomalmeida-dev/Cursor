/** The types in Locais a Visitar, in the order the views are offered, and what each view is called. */
export const PLACE_KINDS = [
  { value: "Comida", label: "Restauração" },
  { value: "Atração", label: "Atrações" },
  { value: "Monumentos", label: "Monumentos" },
  { value: "Natureza", label: "Natureza" },
  { value: "Vila/Cidade", label: "Vilas e cidades" },
  { value: "Mercado", label: "Mercados" },
  { value: "Evento", label: "Eventos" },
] as const

type Sortable = { name: string; category: string | null; dateStart: string | null }

/** `value` is the type as Notion stores it; empty for places without one. */
export type PlaceKind<Place> = { value: string; label: string; places: Place[] }

/** One view per type the trip has. Types added in Notion later come after the known ones, untyped places last. */
export function placeKinds<Place extends Sortable>(places: Place[]): PlaceKind<Place>[] {
  const groups = new Map<string, Place[]>()
  for (const place of places) {
    const value = place.category ?? ""
    groups.set(value, [...(groups.get(value) ?? []), place])
  }
  const known: string[] = PLACE_KINDS.map((kind) => kind.value)
  const rank = (value: string) => (value === "" ? known.length + 1 : known.includes(value) ? known.indexOf(value) : known.length)
  return [...groups]
    .sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b, "pt"))
    .map(([value, group]) => ({
      value,
      label: PLACE_KINDS.find((kind) => kind.value === value)?.label ?? (value || "Outros"),
      places: group.sort(byDay),
    }))
}

function byDay(a: Sortable, b: Sortable): number {
  if (a.dateStart && b.dateStart) return a.dateStart.localeCompare(b.dateStart) || a.name.localeCompare(b.name, "pt")
  if (a.dateStart || b.dateStart) return a.dateStart ? -1 : 1
  return a.name.localeCompare(b.name, "pt")
}

/** The cuisines to filter by, most common first. Empty when every place would stay on screen. */
export function cuisinesOf(places: Array<{ cuisines: string[] }>): string[] {
  const counts = new Map<string, number>()
  for (const name of places.flatMap((place) => place.cuisines)) counts.set(name, (counts.get(name) ?? 0) + 1)
  if ([...counts.values()].every((count) => count === places.length)) return []
  return [...counts].sort(([a, x], [b, y]) => y - x || a.localeCompare(b, "pt")).map(([name]) => name)
}
