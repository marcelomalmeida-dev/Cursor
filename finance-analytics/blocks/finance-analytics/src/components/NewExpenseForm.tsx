import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react"
import { createPortal } from "react-dom"
import { createPage } from "@notionhq/custom-blocks/pages"
import type { NotionPage } from "@notionhq/custom-blocks/pages"
import { parseEuroInput } from "../format"
import {
  FALLBACK_CONTAS,
  pickDefaultConta,
  readLastConta,
  todayYmd,
  writeLastConta,
} from "../expense"
import { MONTHS_PT_SHORT, resolveRange } from "../period"
import type { PeriodState } from "../types"

function shortDate(date: string): string {
  const d = Number(date.slice(8, 10))
  const m = Number(date.slice(5, 7))
  return d && m ? `${d} ${MONTHS_PT_SHORT[m - 1]}` : date
}

function pageIdOf(page: NotionPage | null | undefined): string | null {
  if (!page) return null
  const t = page.target
  return t.type === "page_id" || t.type === "data_source_descendant"
    ? t.pageId
    : null
}

type Created = {
  id: string
  date: string
  valor: number
  label: string
  descricao: string
  conta: string
}

type Props = {
  categoryName: string
  categoryPage: NotionPage | null
  monthPageForDate: (date: string) => NotionPage | null
  period: PeriodState
  contaOptions: string[]
  categoryUsualConta: string | null
  disabled?: boolean
  onCreated: (row: Created) => void
  onPermissionDenied: () => void
}

export function NewExpenseForm({
  categoryName,
  categoryPage,
  monthPageForDate,
  period,
  contaOptions,
  categoryUsualConta,
  disabled,
  onCreated,
  onPermissionDenied,
}: Props) {
  const options = contaOptions.length ? contaOptions : FALLBACK_CONTAS
  const [open, setOpen] = useState(false)
  const [desc, setDesc] = useState("")
  const [valor, setValor] = useState("")
  const [conta, setConta] = useState("")
  const [date, setDate] = useState(todayYmd)
  const [error, setError] = useState<string | null>(null)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const [busy, setBusy] = useState(false)
  const [warnRetry, setWarnRetry] = useState(false)
  const [done, setDone] = useState<string | null>(null)
  const [pos, setPos] = useState<{ top: number; left: number; width: number } | null>(null)

  const openerRef = useRef<HTMLButtonElement>(null)
  const popRef = useRef<HTMLDivElement>(null)
  const descRef = useRef<HTMLInputElement>(null)
  const wasOpen = useRef(false)
  const titleId = useId()

  // Reset fields only on the closed → open transition, never while editing.
  useEffect(() => {
    if (open && !wasOpen.current) {
      setDate(todayYmd())
      setConta(pickDefaultConta(options, categoryUsualConta, readLastConta()))
      setError(null)
      setWarnRetry(false)
      setConfirmDiscard(false)
    }
    wasOpen.current = open
  }, [open, options, categoryUsualConta])

  useEffect(() => {
    if (!done) return
    const t = window.setTimeout(() => setDone(null), 3000)
    return () => window.clearTimeout(t)
  }, [done])

  const appEl = () =>
    (openerRef.current?.closest(".app") as HTMLElement | null) ?? null

  // Anchor the popover under the opener, inside the block's own coordinates.
  useLayoutEffect(() => {
    if (!open) return
    const app = appEl()
    const opener = openerRef.current
    if (!app || !opener) return
    const place = () => {
      const a = app.getBoundingClientRect()
      const o = opener.getBoundingClientRect()
      const tile = (opener.closest(".ledger-card") as HTMLElement | null)?.getBoundingClientRect() ?? o
      const narrow = a.width < 520
      const width = narrow ? a.width - 32 : Math.min(380, a.width - 32)
      let left = narrow ? 16 : tile.left - a.left
      if (left + width > a.width - 16) left = Math.max(16, tile.right - a.left - width)
      setPos({ top: o.bottom - a.top + 8, left, width })
    }
    place()
    window.addEventListener("resize", place)
    return () => window.removeEventListener("resize", place)
  }, [open])

  // Guarantee room: grow the block while the popover sticks out of it.
  useLayoutEffect(() => {
    if (!open || !pos) return
    const app = appEl()
    const pop = popRef.current
    if (!app || !pop) return
    const prev = app.style.paddingBottom
    const basePad = parseFloat(getComputedStyle(app).paddingBottom) || 0
    // offsetHeight ignores the absolutely positioned popover itself.
    const overflow = pos.top + pop.offsetHeight + 16 - app.offsetHeight
    if (overflow > 0) app.style.paddingBottom = `${basePad + overflow}px`
    pop.scrollIntoView({ block: "nearest", behavior: "smooth" })
    descRef.current?.focus()
    return () => {
      app.style.paddingBottom = prev
    }
  }, [open, pos])

  const close = useCallback(() => {
    setOpen(false)
    setDesc("")
    setValor("")
    setConfirmDiscard(false)
    openerRef.current?.focus()
  }, [])

  const requestClose = () => {
    if (busy) return
    if ((desc.trim() || valor.trim()) && !confirmDiscard) {
      setConfirmDiscard(true)
      return
    }
    close()
  }

  async function save() {
    if (busy) return
    const trimmed = desc.trim()
    if (!trimmed) return setError("Indica uma descrição")
    const amount = parseEuroInput(valor)
    if (amount == null || amount <= 0) return setError("Valor inválido")
    if (!conta) return setError("Escolhe a conta")
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return setError("Data inválida")

    const catId = pageIdOf(categoryPage)
    const mesId = pageIdOf(monthPageForDate(date))

    setBusy(true)
    setError(null)
    const result = await createPage({
      parent: { type: "data_source_key", dataSourceKey: "gastos" },
      properties: {
        descricao: { type: "title", title: [{ plainText: trimmed }] },
        valor: { type: "number", number: amount },
        data: { type: "date", date: { start: date } },
        categoria: { type: "select", select: { name: categoryName } },
        conta: { type: "select", select: { name: conta } },
        ...(catId
          ? { categoriaRel: { type: "relation" as const, relation: [{ id: catId }] } }
          : {}),
        ...(mesId
          ? { mes: { type: "relation" as const, relation: [{ id: mesId }] } }
          : {}),
      },
    })

    if (result.status === "error") {
      setBusy(false)
      if (result.error.code === "permission_denied") {
        onPermissionDenied()
        setError("Sem permissão para registar despesas")
        return
      }
      setWarnRetry(true)
      setError(result.error.message || "Erro ao gravar")
      return
    }

    // The Gastos default template can overwrite values: read back and fix.
    const created = result.page
    const snap = await created.get()
    if (snap.status === "success") {
      const fix: Record<string, unknown> = {}
      const d = snap.data.getPropertyByKey("data")
      if (!(d?.type === "date" && d.date?.start?.slice(0, 10) === date)) {
        fix.data = { type: "date", date: { start: date } }
      }
      const c = snap.data.getPropertyByKey("categoria")
      if (!(c?.type === "select" && c.select?.name === categoryName)) {
        fix.categoria = { type: "select", select: { name: categoryName } }
      }
      const k = snap.data.getPropertyByKey("conta")
      if (!(k?.type === "select" && k.select?.name === conta)) {
        fix.conta = { type: "select", select: { name: conta } }
      }
      if (Object.keys(fix).length > 0) {
        await created.updateByKey({
          properties: fix as Parameters<typeof created.updateByKey>[0]["properties"],
        })
      }
    }
    setBusy(false)

    writeLastConta(conta)
    const range = resolveRange(period)
    const inView = date >= range.start && date < range.endExclusive
    if (inView) {
      onCreated({
        id: pageIdOf(created) ?? `local-${Date.now()}`,
        date,
        valor: amount,
        label: categoryName,
        descricao: trimmed,
        conta,
      })
      setDone("Despesa registada")
    } else {
      setDone(`Registada em ${shortDate(date)} · fora do período em vista`)
    }
    close()
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    void save()
  }

  // Focus trap + Esc.
  function onKey(e: KeyboardEvent) {
    if (e.key === "Escape") {
      e.preventDefault()
      requestClose()
      return
    }
    if (e.key !== "Tab" || !popRef.current) return
    const items = popRef.current.querySelectorAll<HTMLElement>(
      "input, select, button:not([disabled])",
    )
    if (!items.length) return
    const first = items[0]
    const last = items[items.length - 1]
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  }

  if (disabled) {
    return (
      <p className="new-expense-denied muted">
        Sem permissão para registar despesas
      </p>
    )
  }

  const app = open ? appEl() : null

  return (
    <div className="new-expense-wrap" onClick={(e) => e.stopPropagation()}>
      {done ? <p className="new-expense-ok good-text">{done}</p> : null}
      <button
        ref={openerRef}
        type="button"
        className="new-expense-open"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        + Nova despesa
      </button>

      {open && app
        ? createPortal(
            <>
              <div className="pop-scrim" onClick={requestClose} aria-hidden />
              <div
                ref={popRef}
                className="expense-pop"
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                style={
                  pos
                    ? { top: pos.top, left: pos.left, width: pos.width }
                    : { visibility: "hidden" }
                }
                onKeyDown={onKey}
                onClick={(e) => e.stopPropagation()}
              >
                <form onSubmit={onSubmit}>
                  <h4 id={titleId} className="expense-pop-title">
                    Nova despesa · {categoryName}
                  </h4>
                  <label className="pop-field">
                    <span>Descrição</span>
                    <input
                      ref={descRef}
                      type="text"
                      value={desc}
                      disabled={busy}
                      onChange={(e) => setDesc(e.target.value)}
                    />
                  </label>
                  <label className="pop-field">
                    <span>Valor</span>
                    <input
                      className="mono"
                      type="text"
                      inputMode="decimal"
                      placeholder="0,00 €"
                      value={valor}
                      disabled={busy}
                      onChange={(e) => setValor(e.target.value)}
                    />
                  </label>
                  <label className="pop-field">
                    <span>Conta</span>
                    <select
                      value={conta}
                      disabled={busy}
                      required
                      onChange={(e) => setConta(e.target.value)}
                    >
                      {options.map((o) => (
                        <option key={o} value={o}>
                          {o}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="pop-field">
                    <span>Data</span>
                    <input
                      className="mono"
                      type="date"
                      value={date}
                      disabled={busy}
                      onChange={(e) => setDate(e.target.value)}
                    />
                  </label>

                  {error ? <p className="pop-error bad-text">{error}</p> : null}
                  {warnRetry ? (
                    <p className="pop-note muted">
                      Pode já ter gravado. Confirma na DB Gastos antes de repetir.
                    </p>
                  ) : null}

                  <div className="pop-actions">
                    {confirmDiscard ? (
                      <>
                        <span className="pop-note">Descartar?</span>
                        <button type="button" className="pop-btn" onClick={close}>
                          Sim
                        </button>
                        <button
                          type="button"
                          className="pop-btn"
                          onClick={() => setConfirmDiscard(false)}
                        >
                          Não
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="pop-btn"
                          disabled={busy}
                          onClick={requestClose}
                        >
                          Cancelar
                        </button>
                        <button
                          type="submit"
                          className="pop-btn primary"
                          disabled={busy}
                        >
                          {busy ? "A guardar…" : "Guardar"}
                        </button>
                      </>
                    )}
                  </div>
                </form>
              </div>
            </>,
            app,
          )
        : null}
    </div>
  )
}
