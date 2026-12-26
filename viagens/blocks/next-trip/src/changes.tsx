import { useState } from "react"
import { ymd } from "../../../shared/dates.ts"
import type { Actions, TripPlace } from "./model.ts"
import { focusPlace } from "./places.tsx"
import { useSteady } from "./steady.ts"
import { nameParts } from "./text.ts"

/** The place that has just lost its day or been archived, as it was before. */
export type LastChange = { place: TripPlace; deleted: boolean; problem: string | null }

export type PlaceChanges = {
  last: LastChange | null
  move: (id: string, day: string | null) => void
  remove: (id: string) => Promise<void>
  undo: () => Promise<void>
}

/** Moving and archiving a place, with the last change kept so any view of the trip can undo it. */
export function usePlaceChanges(places: TripPlace[], actions: Actions): PlaceChanges {
  // Taking a place off its day also clears its time, so what it had is kept until the next change.
  const [last, setLast] = useState<LastChange | null>(null)
  const find = (id: string) => places.find((place) => place.id === id)
  const steady = useSteady({
    move: (id: string, day: string | null) => {
      const place = find(id)
      if (!place || ymd(place.dateStart) === day) return
      setLast(day === null ? { place, deleted: false, problem: null } : null)
      actions.move(id, day)
    },
    remove: async (id: string) => {
      const place = find(id)
      if (!place) return
      setLast({ place, deleted: true, problem: null })
      // The card that had the focus is gone.
      window.setTimeout(() => document.querySelector<HTMLElement>("[data-undo]")?.focus({ preventScroll: true }))
      const result = await actions.remove(id)
      if (!result.ok) setLast({ place, deleted: true, problem: result.message })
    },
    undo: async () => {
      if (!last) return
      const { place, deleted } = last
      if (deleted) {
        const result = await actions.unremove(place.id)
        if (!result.ok) return setLast({ ...last, problem: result.message })
      } else actions.restore(place.id, place.dateStart, place.dateEnd)
      setLast(null)
      focusPlace(place.id)
    },
  })
  // A date that could not be cleared comes back by itself, and then there is nothing to undo.
  return { last: last && (last.deleted || find(last.place.id)?.dateStart == null) ? last : null, ...steady }
}

/** What has just happened to a place, and the way back. */
export function Undo({ changes: { last, undo } }: { changes: PlaceChanges }) {
  if (!last) return null
  if (last.problem) return <span className="owed">{last.problem}</span>
  const name = nameParts(last.place.name || "Local sem nome").main
  return (
    <>
      {last.deleted ? `Arquivaste ${name}.` : `${name} ficou sem dia.`}{" "}
      <button type="button" className="missing" data-undo onClick={() => void undo()}>
        Anular
      </button>
    </>
  )
}
