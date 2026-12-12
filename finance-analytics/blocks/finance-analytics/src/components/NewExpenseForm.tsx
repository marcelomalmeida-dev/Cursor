import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react"
import { createPage } from "@notionhq/custom-blocks/pages"
import type { NotionPage } from "@notionhq/custom-blocks/pages"
import { parseEuroInput } from "../format"
import { resolveRange, todayParts, ymd } from "../period"
import type { PeriodState } from "../types"

type Props = {
  categoryName: string
  categoryPage: NotionPage | null
  monthPageForDate: (date: string) => NotionPage | null
  period: PeriodState
  disabled?: boolean
  onCreated: (row: {
    id: string
    date: string
    valor: number
    label: string
    descricao: string
  }) => void
  onPermissionDenied: () => void
}

function defaultExpenseDate(period: PeriodState): string {
  const today = todayParts()
  const todayStr = ymd(today.year, today.month, today.day)
  const range = resolveRange(period)
  if (todayStr >= range.start && todayStr < range.endExclusive) return todayStr
  const [ey, em, ed] = range.endExclusive.split("-").map(Number)
  // endExclusive is the day after the last in-range day
  const last = new Date(Date.UTC(ey, em - 1, ed))
  last.setUTCDate(last.getUTCDate() - 1)
  return ymd(last.getUTCFullYear(), last.getUTCMonth() + 1, last.getUTCDate())
}

export function NewExpenseForm({
  categoryName,
  categoryPage,
  monthPageForDate,
  period,
  disabled,
  onCreated,
  onPermissionDenied,
}: Props) {
  const [open, setOpen] = useState(false)
  const [desc, setDesc] = useState("")
  const [valor, setValor] = useState("")
  const [date, setDate] = useState(() => defaultExpenseDate(period))
  const [error, setError] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [busy, setBusy] = useState(false)
  const [warnRetry, setWarnRetry] = useState(false)
  const descRef = useRef<HTMLInputElement>(null)
  const formId = useId()

  useEffect(() => {
    if (open) {
      setDate(defaultExpenseDate(period))
      queueMicrotask(() => descRef.current?.focus())
    }
  }, [open, period])

  useEffect(() => {
    if (!success) return
    const t = window.setTimeout(() => setSuccess(false), 3000)
    return () => window.clearTimeout(t)
  }, [success])

  function reset() {
    setDesc("")
    setValor("")
    setDate(defaultExpenseDate(period))
    setError(null)
    setNote(null)
    setWarnRetry(false)
    setOpen(false)
  }

  async function save() {
    if (busy || disabled) return
    const trimmed = desc.trim()
    if (!trimmed) {
      setError("Indica uma descrição")
      return
    }
    const amount = parseEuroInput(valor)
    if (amount == null || amount <= 0) {
      setError("Valor inválido")
      return
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setError("Data inválida")
      return
    }

    const monthPage = monthPageForDate(date)
    const catId =
      categoryPage?.target.type === "data_source_descendant" ||
      categoryPage?.target.type === "page_id"
        ? categoryPage.target.pageId
        : null
    const mesId =
      monthPage?.target.type === "data_source_descendant" ||
      monthPage?.target.type === "page_id"
        ? monthPage.target.pageId
        : null

    if (!mesId) {
      setNote("sem linha do mês na DB Meses")
    } else {
      setNote(null)
    }

    setBusy(true)
    setError(null)
    const result = await createPage({
      parent: { type: "data_source_key", dataSourceKey: "gastos" },
      properties: {
        descricao: {
          type: "title",
          title: [{ plainText: trimmed }],
        },
        valor: { type: "number", number: amount },
        data: { type: "date", date: { start: date } },
        categoria: { type: "select", select: { name: categoryName } },
        ...(catId
          ? {
              categoriaRel: {
                type: "relation" as const,
                relation: [{ id: catId }],
              },
            }
          : {}),
        ...(mesId
          ? {
              mes: {
                type: "relation" as const,
                relation: [{ id: mesId }],
              },
            }
          : {}),
      },
    })
    setBusy(false)

    if (result.status === "error") {
      if (result.error.code === "permission_denied") {
        onPermissionDenied()
        setError("Sem permissão para registar despesas")
        return
      }
      setWarnRetry(true)
      setError(
        result.error.message ||
          "Erro ao gravar. Confirma se a despesa já foi criada antes de repetir.",
      )
      return
    }

    const created = result.page
    const pageId =
      created.target.type === "page_id" ||
      created.target.type === "data_source_descendant"
        ? created.target.pageId
        : `local-${Date.now()}`

    onCreated({
      id: pageId,
      date,
      valor: amount,
      label: categoryName,
      descricao: trimmed,
    })
    setSuccess(true)
    setDesc("")
    setValor("")
    setDate(defaultExpenseDate(period))
    setError(null)
    setWarnRetry(false)
    setOpen(false)
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    void save()
  }

  function onKey(e: KeyboardEvent) {
    if (e.key === "Escape") {
      e.preventDefault()
      reset()
    }
  }

  if (disabled) {
    return (
      <p className="new-expense-denied muted">
        Sem permissão para registar despesas
      </p>
    )
  }

  if (!open) {
    return (
      <div className="new-expense-wrap">
        {success ? (
          <p className="new-expense-ok good-text">Despesa registada</p>
        ) : null}
        <button
          type="button"
          className="new-expense-open"
          onClick={(e) => {
            e.stopPropagation()
            setOpen(true)
          }}
        >
          + Nova despesa
        </button>
      </div>
    )
  }

  return (
    <form
      className="new-expense-form"
      id={formId}
      onSubmit={onSubmit}
      onKeyDown={onKey}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="new-expense-row">
        <input
          ref={descRef}
          className="new-expense-desc"
          type="text"
          aria-label="Descrição"
          placeholder="Descrição"
          value={desc}
          disabled={busy}
          onChange={(e) => setDesc(e.target.value)}
        />
        <input
          className="new-expense-valor mono"
          type="text"
          inputMode="decimal"
          aria-label="Valor"
          placeholder="Valor"
          value={valor}
          disabled={busy}
          onChange={(e) => setValor(e.target.value)}
        />
        <input
          className="new-expense-date mono"
          type="date"
          aria-label="Data"
          value={date}
          disabled={busy}
          max={`${todayParts().year + 1}-12-31`}
          onChange={(e) => setDate(e.target.value)}
        />
        <button type="submit" className="new-expense-save" disabled={busy}>
          Guardar
        </button>
        <button
          type="button"
          className="new-expense-cancel"
          disabled={busy}
          onClick={reset}
        >
          Cancelar
        </button>
      </div>
      {note ? <p className="new-expense-note muted mono">{note}</p> : null}
      {warnRetry ? (
        <p className="new-expense-warn muted">
          Pode já ter gravado — verifica antes de repetir.
        </p>
      ) : null}
      {error ? <p className="new-expense-error">{error}</p> : null}
    </form>
  )
}
