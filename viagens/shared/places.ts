export type PlaceCounts = {
  confirmed: number
  planned: number
  visited: number
  progress: number
}

export function placeCounts(
  places: Array<{ status: string | null; visited: boolean }>,
): PlaceCounts {
  const planned = places.length
  const confirmed = places.filter((place) => place.status === "Confirmado").length
  const visited = places.filter((place) => place.visited).length
  return {
    confirmed,
    planned,
    visited,
    progress: planned === 0 ? 0 : visited / planned,
  }
}
