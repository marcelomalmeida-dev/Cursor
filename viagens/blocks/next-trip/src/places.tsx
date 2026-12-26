import type { DragEvent } from "react"
import { formatDayPt, ymd } from "../../../shared/dates.ts"
import { kindOf } from "../../../shared/placeKinds.ts"
import { Icon, type IconName } from "./Icon.tsx"
import type { TripPlace } from "./model.ts"

const KIND_ICON: Record<string, IconName> = {
  Comida: "food",
  Atração: "star",
  Monumentos: "column",
  Natureza: "leaf",
  "Vila/Cidade": "town",
  Mercado: "basket",
  Evento: "flag",
}

/** Says what a place is, so a card is understood without opening it. */
export function KindTag({ category }: { category: string | null }) {
  const name = kindOf(category)
  if (!name) return null
  const icon = KIND_ICON[category ?? ""]
  return (
    <span className="tag">
      {icon ? <Icon name={icon} /> : null}
      {name}
    </span>
  )
}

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

/** A place that moved is drawn again somewhere else, so the focus follows it there, or stays on the board. */
export function focusPlace(id: string) {
  window.setTimeout(() => {
    const link = document.querySelector<HTMLElement>(`[data-place="${CSS.escape(id)}"] .link`)
    if (link?.offsetParent) link.focus()
    else document.getElementById("board-title")?.focus({ preventScroll: true })
  })
}

/** The same move as the drag, for fingers and keyboards. */
export function DayTargets({
  place,
  days,
  onPick,
  onRemove,
}: {
  place: TripPlace
  days: string[]
  onPick: (day: string | null) => void
  onRemove?: () => void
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
      {onRemove ? (
        <button type="button" className="button with-icon" aria-label={`Apagar ${place.name}`} onClick={onRemove}>
          <Icon name="trash" />
          Apagar
        </button>
      ) : null}
    </div>
  )
}
