import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import type { NotionPage } from "@notionhq/custom-blocks/pages"
import { GASTOS, MAX_IN_FLIGHT, mergeRows, onceQuery, runPool } from "./gastosQuery"
import { monthChunks } from "./period"
import type { DateRange, MoneyRow } from "./types"
import type { NotionRichTextItem } from "@notionhq/custom-blocks"
import {
  NotionDataSource,
  type DataSourceQueryItem,
  type DataSourceQuerySnapshot,
} from "@notionhq/custom-blocks/data-sources"
import type {
  Avaliacao,
  Conta,
  Investimento,
  Juro,
  Saldo,
  Subscricao,
} from "./extrasCalc"

/*
 * Loaders for the secondary tabs. Every source here is small (tens to a few
 * hundred rows), so one query per source is enough; date-heavy sources are
 * filtered to a lookback window to stay far below the 999-row cap.
 */

const ROW_LIMIT = 999

type Item = DataSourceQueryItem
type Prop = ReturnType<Item["data"]["getPropertyByKey"]>

function text(segments: NotionRichTextItem[] | null | undefined): string {
  if (!segments?.length) return ""
  return segments
    .map((s) => {
      if (s.plainText !== undefined) return s.plainText
      const t = s.text
      return typeof t === "object" && t && "content" in t && typeof t.content === "string"
        ? t.content
        : ""
    })
    .join("")
    .trim()
}

const get = (item: Item, key: string): Prop => item.data.getPropertyByKey(key)

function num(item: Item, key: string): number | null {
  const p = get(item, key)
  return p?.type === "number" && typeof p.number === "number" ? p.number : null
}
function sel(item: Item, key: string): string | null {
  const p = get(item, key)
  return p?.type === "select" && p.select?.name ? p.select.name : null
}
function day(item: Item, key: string): string | null {
  const p = get(item, key)
  return p?.type === "date" ? (p.date?.start?.slice(0, 10) ?? null) : null
}
function title(item: Item, key: string): string {
  const p = get(item, key)
  return p?.type === "title" && !p.restricted ? text(p.title) : ""
}
function check(item: Item, key: string): boolean {
  const p = get(item, key)
  return p?.type === "checkbox" ? Boolean(p.checkbox) : false
}
function rels(item: Item, key: string): string[] {
  const p = get(item, key)
  return p?.type === "relation" && !p.restricted ? p.relation.map((r) => r.id) : []
}
const pageId = (item: Item) => item.page.target.pageId

type Filter = Parameters<NotionDataSource["createQuery"]>[0]

function once(source: NotionDataSource, filter: Filter): Promise<DataSourceQuerySnapshot> {
  const query = source.createQuery(filter)
  return new Promise((resolve) => {
    let settled = false
    const unsubscribe = query.subscribe({
      limit: ROW_LIMIT,
      onSnapshot: (snap) => {
        if (settled || snap.status === "loading") return
        settled = true
        unsubscribe()
        resolve(snap)
      },
    })
    window.setTimeout(() => {
      if (settled) return
      settled = true
      unsubscribe()
      resolve({
        status: "error",
        items: [],
        hasMore: false,
        error: { code: "server_query_failed", message: "A consulta demorou demasiado.", isRetryable: true },
      } as unknown as DataSourceQuerySnapshot)
    }, 8000)
  })
}

export type Loaded<T> = {
  rows: T[]
  status: "loading" | "ready" | "error"
  /** True when the source hit the row cap (results incomplete). */
  hasMore: boolean
}

function useSource<T extends { id: string }>(
  key: string,
  parse: (item: Item) => T | null,
  filters: Filter[] = [{}],
  dep = "",
): Loaded<T> {
  const [state, setState] = useState<Loaded<T>>({ rows: [], status: "loading", hasMore: false })
  const gen = useRef(0)
  useEffect(() => {
    const my = ++gen.current
    setState((s) => ({ ...s, status: "loading" }))
    let source: NotionDataSource
    try {
      source = NotionDataSource.fromKey(key)
    } catch {
      setState({ rows: [], status: "error", hasMore: false })
      return
    }
    Promise.all(filters.map((f) => once(source, f)))
      .then((snaps) => {
        if (gen.current !== my) return
        if (snaps.some((snap) => snap.error)) {
          setState({ rows: [], status: "error", hasMore: false })
          return
        }
        const byId = new Map<string, T>()
        for (const snap of snaps) {
          for (const item of snap.items) {
            const r = parse(item)
            if (r) byId.set(r.id, r)
          }
        }
        setState({
          rows: [...byId.values()],
          status: "ready",
          hasMore: snaps.some((snap) => snap.hasMore),
        })
      })
      .catch(() => {
        if (gen.current === my) setState({ rows: [], status: "error", hasMore: false })
      })
    // parse/filter are stable per call site; `dep` carries the inputs that change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, dep])
  return state
}

/**
 * Six-month date windows from `since` to the far future, one query each, so
 * a growing table never hits the 999-row cap of a single query.
 */
function windows(since: string): Filter[] {
  const out: Filter[] = []
  let [y, m] = since.split("-").map(Number)
  const now = new Date()
  const stopIdx = now.getFullYear() * 12 + now.getMonth()
  for (let i = 0; i < 40; i++) {
    const start = `${y}-${String(m).padStart(2, "0")}-01`
    const idx = y * 12 + (m - 1) + 6
    y = Math.floor(idx / 12)
    m = (idx % 12) + 1
    const last = idx > stopIdx
    const end = `${y}-${String(m).padStart(2, "0")}-01`
    out.push({
      filter: last
        ? { key: "data", date: { onOrAfter: start } }
        : { and: [{ key: "data", date: { onOrAfter: start } }, { key: "data", date: { before: end } }] },
    } as Filter)
    if (last) break
  }
  return out
}

export function useContas(): Loaded<Conta> {
  return useSource("contas", (item) => ({
    id: pageId(item),
    nome: title(item, "nome") || "Sem nome",
    tipo: sel(item, "tipo"),
    titular: sel(item, "titular"),
    ativa: check(item, "ativa"),
  }))
}

export function useInvestimentos(): Loaded<Investimento> {
  return useSource("investimentos", (item) => ({
    id: pageId(item),
    nome: title(item, "ativo") || "Sem nome",
    classe: sel(item, "classe"),
    compra: num(item, "compra"),
    emCarteira: check(item, "emCarteira"),
    contaId: rels(item, "conta")[0] ?? null,
  }))
}

export function useAvaliacoes(since: string): Loaded<Avaliacao> {
  return useSource(
    "avaliacoes",
    (item) => {
      const date = day(item, "data")
      const valor = num(item, "valor")
      if (!date || valor == null) return null
      return {
        id: pageId(item),
        date,
        valor,
        tipo: sel(item, "tipo"),
        investimentoId: rels(item, "investimento")[0] ?? null,
        contaId: rels(item, "conta")[0] ?? null,
      }
    },
    windows(since),
    since,
  )
}

export function useSaldos(since: string): Loaded<Saldo> {
  return useSource(
    "saldos",
    (item) => {
      const date = day(item, "data")
      const valor = num(item, "valor")
      if (!date || valor == null) return null
      return {
        id: pageId(item),
        date,
        valor,
        rubrica: sel(item, "rubrica"),
        contaId: rels(item, "conta")[0] ?? null,
      }
    },
    windows(since),
    since,
  )
}

export function useJuros(): Loaded<Juro> {
  return useSource("juros", (item) => {
    const date = day(item, "data")
    if (!date) return null
    return {
      id: pageId(item),
      date,
      registo: title(item, "registo"),
      bruto: num(item, "bruto") ?? 0,
      imposto: num(item, "imposto") ?? 0,
      comissoes: num(item, "comissoes") ?? 0,
      taxa: num(item, "taxa"),
      rubrica: sel(item, "rubrica"),
      tipo: sel(item, "tipo"),
      contaIds: rels(item, "conta"),
    }
  })
}

export function useSubscricoes(): Loaded<Subscricao> {
  return useSource("subscricoes", (item) => ({
    id: pageId(item),
    nome: title(item, "nome") || "Sem nome",
    valor: num(item, "valor"),
    ciclo: sel(item, "ciclo"),
    estado: sel(item, "estado"),
    tipo: sel(item, "tipo"),
    proxima: day(item, "proxima"),
    ultimo: day(item, "ultimo"),
    precoAnterior: num(item, "precoAnterior"),
    contaId: rels(item, "conta")[0] ?? null,
  }))
}

export type MesObjetivo = { id: string; key: string; objetivo: number | null; page: NotionPage }

export function useMesesObjetivos(): Loaded<MesObjetivo> & {
  setLocal: (key: string, value: number | null) => void
} {
  const loaded = useSource<MesObjetivo>("meses", (item) => {
    const date = day(item, "data")
    if (!date) return null
    return {
      id: pageId(item),
      key: date.slice(0, 7),
      objetivo: num(item, "objetivoInvestimento"),
      page: item.page,
    }
  })
  const [overrides, setOverrides] = useState<Map<string, number | null>>(() => new Map())
  const setLocal = useCallback((key: string, value: number | null) => {
    setOverrides((prev) => new Map(prev).set(key, value))
  }, [])
  const rows = useMemo(
    () =>
      loaded.rows.map((r) => (overrides.has(r.key) ? { ...r, objetivo: overrides.get(r.key) ?? null } : r)),
    [loaded.rows, overrides],
  )
  return { ...loaded, rows, setLocal }
}

/** Gastos of an arbitrary range, one query per month (for period comparisons). */
export function useRangeGastos(range: DateRange): Loaded<MoneyRow> {
  const [state, setState] = useState<Loaded<MoneyRow>>({ rows: [], status: "loading", hasMore: false })
  const gen = useRef(0)
  useEffect(() => {
    const my = ++gen.current
    setState((s) => ({ ...s, status: "loading" }))
    const chunks = monthChunks(range)
    runPool(
      chunks.map((c) => () => onceQuery(GASTOS, c)),
      MAX_IN_FLIGHT,
      () => {},
    )
      .then((snaps) => {
        if (gen.current !== my) return
        const merged = mergeRows(snaps, "categoria")
        setState({
          rows: merged.rows,
          status: merged.errors.length ? "error" : "ready",
          hasMore: merged.hasMore,
        })
      })
      .catch(() => {
        if (gen.current === my) setState({ rows: [], status: "error", hasMore: false })
      })
  }, [range.start, range.endExclusive])
  return state
}
