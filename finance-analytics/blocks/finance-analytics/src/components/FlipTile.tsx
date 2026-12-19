import {
  useId,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react"

type Props = {
  className?: string
  front: ReactNode
  back: ReactNode
  /** Accessible name for the flip control. */
  label: string
}

/** Y-axis flip card (month tiles / Outras fontes). Enter/Space flip. */
export function FlipTile({ className = "", front, back, label }: Props) {
  const [flipped, setFlipped] = useState(false)
  const id = useId()

  function toggle() {
    setFlipped((v) => !v)
  }

  function onKey(e: KeyboardEvent) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault()
      toggle()
    }
  }

  return (
    <article
      className={`flip-tile ledger-card${flipped ? " flipped" : ""}${className ? ` ${className}` : ""}`}
      role="button"
      tabIndex={0}
      aria-pressed={flipped}
      aria-controls={id}
      aria-label={label}
      onClick={toggle}
      onKeyDown={onKey}
    >
      <div className="flip-inner" id={id}>
        <div className="flip-face flip-front">{front}</div>
        <div className="flip-face flip-back">{back}</div>
      </div>
    </article>
  )
}
