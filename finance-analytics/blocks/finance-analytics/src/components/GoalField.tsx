import { useEffect, useState, type KeyboardEvent } from "react"
import { formatEuroAbs, parseEuroInput } from "../format"

type Props = {
  label: string
  /** Visible label; defaults to `label`. aria-label always uses `label`. */
  displayLabel?: string
  value: number | null
  disabled?: boolean
  onCommit: (next: number | null) => Promise<string | null>
}

/** Editable monthly goal / budget field (pt-PT decimal). */
export function GoalField({
  label,
  displayLabel,
  value,
  disabled,
  onCommit,
}: Props) {
  const [draft, setDraft] = useState(
    value == null ? "" : formatEuroAbs(value).replace(" €", ""),
  )
  const [error, setError] = useState<string | null>(null)
  const [confirmClear, setConfirmClear] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    setDraft(value == null ? "" : formatEuroAbs(value).replace(" €", ""))
    setConfirmClear(false)
    setError(null)
  }, [value])

  async function commit(parsed: number | null) {
    setBusy(true)
    setError(null)
    const err = await onCommit(parsed)
    setBusy(false)
    if (err) {
      setError(err)
      setDraft(value == null ? "" : formatEuroAbs(value).replace(" €", ""))
      return
    }
    setConfirmClear(false)
  }

  function revert() {
    setDraft(value == null ? "" : formatEuroAbs(value).replace(" €", ""))
    setConfirmClear(false)
    setError(null)
  }

  async function tryCommit() {
    if (disabled || busy) return
    const trimmed = draft.trim()
    if (!trimmed) {
      if (value == null) return
      if (!confirmClear) {
        setConfirmClear(true)
        return
      }
      await commit(null)
      return
    }
    const parsed = parseEuroInput(trimmed)
    if (parsed == null) {
      setError("Valor inválido")
      return
    }
    if (value != null && Math.abs(parsed - value) < 0.005) return
    // Optimistic: parent updates local; revert on error via onCommit return
    await commit(parsed)
  }

  function onKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      e.preventDefault()
      void tryCommit()
    }
    if (e.key === "Escape") {
      e.preventDefault()
      revert()
    }
  }

  return (
    <div className="goal-field">
      <label className="goal-field-label">
        <span className="goal-field-name">{displayLabel ?? label}</span>
        <span className="goal-field-input-wrap">
          <input
            className="goal-field-input mono"
            type="text"
            inputMode="decimal"
            disabled={disabled || busy}
            aria-label={label}
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value)
              setConfirmClear(false)
              setError(null)
            }}
            onBlur={() => void tryCommit()}
            onKeyDown={onKey}
          />
          <span className="goal-field-unit muted">€</span>
        </span>
      </label>
      {confirmClear ? (
        <p className="goal-field-confirm mono">
          Remover objetivo? Enter ou sai do campo para confirmar.
        </p>
      ) : null}
      {error ? <p className="goal-field-error">{error}</p> : null}
    </div>
  )
}
