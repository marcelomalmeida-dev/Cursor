import type { DragEvent } from "react"
import { formatDayPt, ymd } from "../../../shared/dates.ts"
import type { TripPlace } from "./model.ts"

/** What makes a place something you can pick up. */
export function dragPlace(id: string) {
  return {
    draggable: true,
    onDragStart: (event: DragEvent<HTMLElement>) => {
      event.dataTransfer.setData("text/plain", id)
      event.dataTransfer.effectAllowed = "move"
    },
  }
}

/** A place that moved is drawn again somewhere else, so the focus follows it there. */
export function focusPlace(id: string) {
  window.setTimeout(() => document.querySelector<HTMLElement>(`[data-place="${CSS.escape(id)}"] .link`)?.focus())
}

/** The same move as the drag, for fingers and keyboards. */
export function DayTargets({
  place,
  days,
  onPick,
}: {
  place: TripPlace
  days: string[]
  onPick: (day: string | null) => void
}) {
  const day = ymd(place.dateStart)
  return (
    <div className="targets" role="group" aria-label={`Novo dia para ${place.name}`}>
      {days
        .filter((entry) => entry !== day)
        .map((entry) => (
          <button key={entry} type="button" className="button" onClick={() => onPick(entry)}>
            {formatDayPt(entry)}
          </button>
        ))}
      {day ? (
        <button type="button" className="button" onClick={() => onPick(null)}>
          Por agendar
        </button>
      ) : null}
    </div>
  )
}
