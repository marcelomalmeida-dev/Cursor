import type { NotionPage } from "@notionhq/custom-blocks/pages"
import { movePlaceDate, type PlaceCard } from "../../../shared/itinerary.ts"
import { applyOptimistic, rollbackOptimistic } from "../../../shared/optimistic.ts"

export type WriteResult = { ok: true } | { ok: false; message: string }

export async function writePlaceDate(
  page: NotionPage | null,
  place: PlaceCard,
  day: string | null,
): Promise<WriteResult> {
  if (!page) return { ok: true }
  const next = movePlaceDate(place.dateStart, place.dateEnd, day)
  const update = await page.updateByKey({
    properties: {
      data: { type: "date", date: next },
    },
  })
  if (update.status === "error") {
    return { ok: false, message: update.error.message || "Não foi possível gravar a data." }
  }
  return { ok: true }
}

export async function writeVisited(
  page: NotionPage | null,
  visited: boolean,
): Promise<WriteResult> {
  if (!page) return { ok: true }
  const update = await page.updateByKey({
    properties: {
      visitado: { type: "checkbox", checkbox: visited },
    },
  })
  if (update.status === "error") {
    return { ok: false, message: update.error.message || "Não foi possível gravar Visitado." }
  }
  return { ok: true }
}

export function optimisticMove(rows: PlaceCard[], id: string, day: string | null): PlaceCard[] {
  const current = rows.find((row) => row.id === id)
  if (!current) return rows
  const next = movePlaceDate(current.dateStart, current.dateEnd, day)
  return applyOptimistic(rows, id, {
    dateStart: next?.start ?? null,
    dateEnd: next?.end ?? null,
  })
}

export function optimisticVisit(rows: PlaceCard[], id: string, visited: boolean): PlaceCard[] {
  return applyOptimistic(rows, id, { visited })
}

export function rollbackPlace(rows: PlaceCard[], previous: PlaceCard): PlaceCard[] {
  return rollbackOptimistic(rows, previous)
}
