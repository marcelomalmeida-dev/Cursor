import { useEffect, useId, useRef, useState, type CSSProperties, type DragEvent } from "react"
import { flushSync } from "react-dom"
import { formatDayPt, ymd } from "../../../shared/dates.ts"
import { kindOf } from "../../../shared/placeKinds.ts"
import { Icon, type IconName } from "./Icon.tsx"
import type { Actions, TripPlace } from "./model.ts"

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

/** Says the place was seen. On every card, also the ones with no day or with a day to come. */
export function VisitTick({ place, actions }: { place: TripPlace; actions: Actions }) {
  return (
    <label className="tick" title="Visitado">
      <input
        type="checkbox"
        checked={place.visited}
        aria-label={`${place.name}: visitado`}
        onChange={(event) => actions.visit(place.id, event.target.checked)}
      />
    </label>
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

const MENU_WIDTH = 232

/** Everything else a place can do. It opens over the page, so the cards around it stay where they are. */
export function PlaceMenu({
  place,
  days,
  drag = false,
  onOpen,
  onDirections,
  onPick,
  onArchive,
}: {
  place: TripPlace
  days: string[]
  /** The card can be dragged to another day, so the list of days is only for fingers. */
  drag?: boolean
  onOpen: () => void
  onDirections?: () => void
  onPick: (day: string | null) => void
  onArchive?: () => void
}) {
  const id = useId()
  const button = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [spot, setSpot] = useState<CSSProperties>({})
  const day = ymd(place.dateStart)
  const targets = days.filter((entry) => entry !== day)

  // The menu is fixed to the window, so it would be left behind by a scroll.
  useEffect(() => {
    if (!open) return
    const close = () => menu.current?.hidePopover()
    window.addEventListener("scroll", close, { capture: true, passive: true })
    window.addEventListener("resize", close)
    return () => {
      window.removeEventListener("scroll", close, { capture: true })
      window.removeEventListener("resize", close)
    }
  }, [open])

  const position = () => {
    const box = button.current?.getBoundingClientRect()
    if (!box) return
    const left = Math.max(8, Math.min(box.right - MENU_WIDTH, document.documentElement.clientWidth - MENU_WIDTH - 8))
    const below = window.innerHeight - box.bottom
    setSpot(below < 240 && box.top > below ? { left, bottom: window.innerHeight - box.top + 4 } : { left, top: box.bottom + 4 })
  }
  const run = (action: () => void) => () => {
    menu.current?.hidePopover()
    action()
  }

  return (
    <>
      <button
        ref={button}
        type="button"
        className="tool-button"
        aria-label={`Opções: ${place.name}`}
        title="Opções"
        aria-expanded={open}
        popoverTarget={id}
      >
        <Icon name="more" />
      </button>
      <div
        ref={menu}
        id={id}
        popover="auto"
        className="menu"
        role="group"
        aria-label={`Opções: ${place.name}`}
        style={{ width: MENU_WIDTH, ...spot }}
        onBeforeToggle={(event) => {
          if (event.newState !== "open") return
          flushSync(() => {
            position()
            setOpen(true)
          })
        }}
        onToggle={(event) => setOpen(event.newState === "open")}
      >
        {/* Only while it is open: a trip can have dozens of these. */}
        {open ? (
          <>
            <button type="button" onClick={run(onOpen)}>
              <Icon name="open" />
              Abrir no Notion
            </button>
            {onDirections ? (
              <button type="button" onClick={run(onDirections)}>
                <Icon name="route" />
                Direções
              </button>
            ) : null}
            {targets.length ? (
              <label className={drag ? "fingers" : undefined}>
                <Icon name="move" />
                {day ? "Mudar o dia" : "Escolher o dia"}
                <select
                  value=""
                  aria-label={`Novo dia para ${place.name}`}
                  onChange={(event) => {
                    const target = event.target.value
                    if (target) run(() => onPick(target))()
                  }}
                >
                  <option value="" disabled>
                    {day ? "Mudar o dia" : "Escolher o dia"}
                  </option>
                  {targets.map((entry) => (
                    <option key={entry} value={entry}>
                      {formatDayPt(entry)}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
            {day && !place.visited ? (
              <button type="button" onClick={run(() => onPick(null))}>
                <Icon name="unschedule" />
                Tirar deste dia
              </button>
            ) : null}
            {onArchive ? (
              <button type="button" onClick={run(onArchive)}>
                <Icon name="archive" />
                Arquivar
              </button>
            ) : null}
          </>
        ) : null}
      </div>
    </>
  )
}
