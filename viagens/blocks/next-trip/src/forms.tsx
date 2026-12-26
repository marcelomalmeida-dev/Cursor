import { useEffect, useId, useRef, useState, type ReactNode } from "react"
import {
  draftError,
  type Draft,
  type PlaceDraft,
  type StayDraft,
  type TransportDraft,
  type TripDraft,
  type WishDraft,
} from "../../../shared/tripDrafts.ts"
import { PLACE_KINDS } from "../../../shared/placeKinds.ts"
import type { Actions, WriteResult } from "./model.ts"

const TRANSPORT_KINDS = [
  { value: "Voos", label: "Voo" },
  { value: "Comboio", label: "Comboio" },
  { value: "Carro", label: "Carro" },
]

type ShellProps = {
  label: string
  entry: Draft
  save: () => Promise<WriteResult>
  onClose: () => void
  children: ReactNode
}

/** Filling a gap removes its line, and the focus with it. */
function focusSomewhere() {
  if (document.activeElement && document.activeElement !== document.body) return
  document.getElementById("board-title")?.focus()
}

function FormShell({ label, entry, save, onClose, children }: ShellProps) {
  const form = useRef<HTMLDivElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    form.current?.querySelector<HTMLElement>("input, select")?.focus()
  }, [])

  // Notion runs blocks in a sandbox that blocks native form submission, so nothing here may rely on it.
  async function submit() {
    if (saving) return
    const problem = draftError(entry)
    setError(problem)
    if (problem) return
    setSaving(true)
    const result = await save()
    setSaving(false)
    if (result.ok) {
      onClose()
      window.setTimeout(focusSomewhere)
    } else setError(result.message)
  }

  return (
    <div
      role="form"
      ref={form}
      className="form"
      aria-label={label}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation()
          onClose()
        }
        const target = event.target
        if (event.key === "Enter" && target instanceof HTMLInputElement && target.type !== "checkbox") {
          event.preventDefault()
          void submit()
        }
      }}
    >
      <div className="fields">{children}</div>
      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}
      <div className="form-actions">
        <button type="button" className="button primary" disabled={saving} onClick={() => void submit()}>
          {saving ? "A guardar…" : "Guardar"}
        </button>
        <button type="button" className="button" onClick={onClose}>
          Cancelar
        </button>
      </div>
    </div>
  )
}

function Field({
  label,
  type = "text",
  value,
  onChange,
  wide,
  min,
  placeholder,
}: {
  label: string
  type?: "text" | "date" | "time" | "amount" | "count"
  value: string
  onChange: (value: string) => void
  wide?: boolean
  min?: string
  placeholder?: string
}) {
  const id = useId()
  return (
    <div className={`field${wide ? " wide" : ""}`}>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type={type === "amount" || type === "count" ? "text" : type}
        inputMode={type === "amount" ? "decimal" : type === "count" ? "numeric" : undefined}
        value={value}
        min={min}
        placeholder={placeholder}
        autoComplete="off"
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  )
}

export function TransportForm({
  day,
  backDay,
  create,
  onClose,
}: {
  day: string
  /** Last day of the trip, offered when one ticket covers both ways. */
  backDay?: string | null
  create: Actions["create"]
  onClose: () => void
}) {
  const kindId = useId()
  const [draft, setDraft] = useState<TransportDraft>({
    name: "",
    kind: "Voos",
    day,
    time: "",
    backDay: "",
    backTime: "",
    cost: "",
    paid: "",
  })
  const set = (patch: Partial<TransportDraft>) => setDraft((prev) => ({ ...prev, ...patch }))
  return (
    <FormShell
      label="Adicionar transporte"
      entry={{ kind: "transport", draft }}
      save={() => create({ kind: "transport", draft })}
      onClose={onClose}
    >
      <div className="field">
        <label htmlFor={kindId}>Tipo</label>
        <select id={kindId} value={draft.kind} onChange={(event) => set({ kind: event.target.value })}>
          {TRANSPORT_KINDS.map((kind) => (
            <option key={kind.value} value={kind.value}>
              {kind.label}
            </option>
          ))}
        </select>
      </div>
      <Field label="Nome" value={draft.name} placeholder="Opcional" onChange={(name) => set({ name })} />
      <Field label="Dia" type="date" value={draft.day} onChange={(value) => set({ day: value })} />
      <Field label="Hora" type="time" value={draft.time} onChange={(time) => set({ time })} />
      {backDay ? (
        <label className="check wide">
          <input
            type="checkbox"
            checked={draft.backDay !== ""}
            onChange={(event) =>
              set(event.target.checked ? { backDay } : { backDay: "", backTime: "" })
            }
          />
          A volta está no mesmo bilhete
        </label>
      ) : null}
      {draft.backDay ? (
        <>
          <Field
            label="Dia da volta"
            type="date"
            value={draft.backDay}
            min={draft.day}
            onChange={(value) => set({ backDay: value })}
          />
          <Field
            label="Hora da volta"
            type="time"
            value={draft.backTime}
            onChange={(value) => set({ backTime: value })}
          />
        </>
      ) : null}
      <Field label="Custo (€)" type="amount" value={draft.cost} onChange={(cost) => set({ cost })} />
      <Field label="Já pago (€)" type="amount" value={draft.paid} onChange={(paid) => set({ paid })} />
    </FormShell>
  )
}

export function StayForm({
  from,
  to,
  create,
  onClose,
}: {
  from: string
  to: string
  create: Actions["create"]
  onClose: () => void
}) {
  const [draft, setDraft] = useState<StayDraft>({
    name: "",
    checkIn: from,
    checkOut: to,
    price: "",
    paid: "",
  })
  const set = (patch: Partial<StayDraft>) => setDraft((prev) => ({ ...prev, ...patch }))
  return (
    <FormShell
      label="Adicionar estadia"
      entry={{ kind: "stay", draft }}
      save={() => create({ kind: "stay", draft })}
      onClose={onClose}
    >
      <Field label="Nome" wide value={draft.name} onChange={(name) => set({ name })} />
      <Field label="Check-in" type="date" value={draft.checkIn} onChange={(checkIn) => set({ checkIn })} />
      <Field
        label="Check-out"
        type="date"
        value={draft.checkOut}
        min={draft.checkIn}
        onChange={(checkOut) => set({ checkOut })}
      />
      <Field label="Preço total (€)" type="amount" value={draft.price} onChange={(price) => set({ price })} />
      <Field label="Já pago (€)" type="amount" value={draft.paid} onChange={(paid) => set({ paid })} />
    </FormShell>
  )
}

export function PlaceForm({
  day,
  category = "",
  create,
  onClose,
}: {
  day: string
  /** The type already chosen, when adding from the view of one type. */
  category?: string
  create: Actions["create"]
  onClose: () => void
}) {
  const kindId = useId()
  const [draft, setDraft] = useState<PlaceDraft>({ name: "", day, time: "", confirmed: false, category })
  const set = (patch: Partial<PlaceDraft>) => setDraft((prev) => ({ ...prev, ...patch }))
  return (
    <FormShell
      label="Adicionar local"
      entry={{ kind: "place", draft }}
      save={() => create({ kind: "place", draft })}
      onClose={onClose}
    >
      <Field label="Nome" value={draft.name} onChange={(name) => set({ name })} />
      <div className="field">
        <label htmlFor={kindId}>Tipo</label>
        <select id={kindId} value={draft.category} onChange={(event) => set({ category: event.target.value })}>
          <option value="">Sem tipo</option>
          {PLACE_KINDS.map((kind) => (
            <option key={kind.value} value={kind.value}>
              {kind.label}
            </option>
          ))}
          {category && !PLACE_KINDS.some((kind) => kind.value === category) ? (
            <option value={category}>{category}</option>
          ) : null}
        </select>
      </div>
      <Field label="Dia" type="date" value={draft.day} onChange={(value) => set({ day: value })} />
      <Field label="Hora" type="time" value={draft.time} onChange={(time) => set({ time })} />
      <label className="check wide">
        <input
          type="checkbox"
          checked={draft.confirmed}
          onChange={(event) => set({ confirmed: event.target.checked })}
        />
        Já está confirmado
      </label>
    </FormShell>
  )
}

/** Gives a trip its dates. With no start it is a new trip; otherwise it completes a wish or an undated one. */
export function PlanForm({
  start,
  plan,
  onClose,
}: {
  start?: Partial<TripDraft>
  plan: (draft: TripDraft) => Promise<WriteResult>
  onClose: () => void
}) {
  const [draft, setDraft] = useState<TripDraft>({ name: "", start: "", end: "", people: "", ...start })
  const set = (patch: Partial<TripDraft>) => setDraft((prev) => ({ ...prev, ...patch }))
  return (
    <FormShell
      label="Marcar viagem"
      entry={{ kind: "trip", draft }}
      save={() => plan(draft)}
      onClose={onClose}
    >
      <Field label="Destino" wide value={draft.name} onChange={(name) => set({ name })} />
      <Field label="Primeiro dia" type="date" value={draft.start} onChange={(value) => set({ start: value })} />
      <Field
        label="Último dia"
        type="date"
        value={draft.end}
        min={draft.start}
        onChange={(value) => set({ end: value })}
      />
      <Field label="Pessoas" type="count" value={draft.people} onChange={(people) => set({ people })} />
    </FormShell>
  )
}

export function WishForm({ addWish, onClose }: { addWish: Actions["addWish"]; onClose: () => void }) {
  const [draft, setDraft] = useState<WishDraft>({
    name: "",
    start: "",
    end: "",
    people: "",
    flights: "",
    stay: "",
    notes: "",
  })
  const set = (patch: Partial<WishDraft>) => setDraft((prev) => ({ ...prev, ...patch }))
  return (
    <FormShell label="Adicionar ideia" entry={{ kind: "wish", draft }} save={() => addWish(draft)} onClose={onClose}>
      <Field label="Destino" wide value={draft.name} onChange={(name) => set({ name })} />
      <Field label="Primeiro dia" type="date" value={draft.start} onChange={(value) => set({ start: value })} />
      <Field
        label="Último dia"
        type="date"
        value={draft.end}
        min={draft.start}
        onChange={(value) => set({ end: value })}
      />
      <Field label="Voos (€)" type="amount" value={draft.flights} onChange={(flights) => set({ flights })} />
      <Field label="Estadia (€)" type="amount" value={draft.stay} onChange={(stay) => set({ stay })} />
      <Field label="Pessoas no preço" type="count" value={draft.people} onChange={(people) => set({ people })} />
      <Field label="Notas" value={draft.notes} placeholder="Opcional" onChange={(notes) => set({ notes })} />
    </FormShell>
  )
}

/** A button that swaps itself for a form, and takes focus back when the form closes. */
export function AddButton({
  label,
  text = "Adicionar",
  className = "button",
  children,
}: {
  /** Only when the visible text is not enough. It has to start with that text. */
  label?: string
  text?: string
  className?: string
  children: (close: () => void) => ReactNode
}) {
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const returning = useRef(false)

  useEffect(() => {
    if (!open && returning.current) {
      returning.current = false
      trigger.current?.focus()
    }
  }, [open])

  if (open) {
    return children(() => {
      returning.current = true
      setOpen(false)
    })
  }
  return (
    <button ref={trigger} type="button" className={className} aria-label={label} onClick={() => setOpen(true)}>
      {text}
    </button>
  )
}

const PEOPLE = [1, 2, 3, 4, 5, 6]

export function PeoplePicker({
  value,
  setPeople,
  onDone,
}: {
  value: number | null
  setPeople: Actions["setPeople"]
  onDone?: () => void
}) {
  const [error, setError] = useState<string | null>(null)
  const options = value && value > 6 ? [...PEOPLE, value] : PEOPLE
  return (
    <div>
      <div className="people" role="group" aria-label="Número de pessoas">
        {options.map((count) => (
          <button
            key={count}
            type="button"
            className="button count"
            aria-pressed={value === count}
            aria-label={count === 1 ? "1 pessoa" : `${count} pessoas`}
            onClick={async () => {
              setError(null)
              const result = await setPeople(count)
              if (result.ok) onDone?.()
              else setError(result.message)
            }}
          >
            {count}
          </button>
        ))}
      </div>
      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}
