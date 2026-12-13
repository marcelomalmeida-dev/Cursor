/**
 * Pure maths for the Investimentos and Contas tabs (and shared period helpers).
 * No SDK imports so node tests can load it directly.
 *
 * Formula/rollup columns in Notion only come back as plain text, so every
 * value here is rebuilt from raw number, date, select and relation fields.
 */

export type Conta = {
  id: string
  nome: string
  tipo: string | null
  titular: string | null
  ativa: boolean
}

export type Investimento = {
  id: string
  nome: string
  classe: string | null
  compra: number | null
  emCarteira: boolean
  contaId: string | null
}

export type Avaliacao = {
  id: string
  date: string
  valor: number
  tipo: string | null
  investimentoId: string | null
  contaId: string | null
}

export type Saldo = {
  id: string
  date: string
  valor: number
  rubrica: string | null
  contaId: string | null
}

export type Juro = {
  id: string
  date: string
  registo: string
  bruto: number
  imposto: number
  comissoes: number
  taxa: number | null
  rubrica: string | null
  tipo: string | null
  contaIds: string[]
}

/** Notion ids come with or without hyphens depending on the API surface. */
export function normId(id: string | null | undefined): string {
  return (id ?? "").replace(/-/g, "").toLowerCase()
}

export function monthKeyOf(date: string): string {
  return date.slice(0, 7)
}

/** The last `count` month keys ending at `endKey` (inclusive), oldest first. */
export function lastMonthKeys(endKey: string, count: number): string[] {
  const [y, m] = endKey.split("-").map(Number)
  const out: string[] = []
  for (let i = count - 1; i >= 0; i--) {
    const idx = y * 12 + (m - 1) - i
    const yy = Math.floor(idx / 12)
    const mm = (idx % 12) + 1
    out.push(`${yy}-${String(mm).padStart(2, "0")}`)
  }
  return out
}

/* ── Investimentos ───────────────────────────────────────────── */

export type Position = {
  id: string
  nome: string
  classe: string
  compra: number | null
  valor: number | null
  valorDate: string | null
  ganho: number | null
  ganhoPct: number | null
  emCarteira: boolean
}

/** Latest avaliação per investment (by date, then insertion order). */
export function latestByInvestment(avals: Avaliacao[], before?: string): Map<string, Avaliacao> {
  const out = new Map<string, Avaliacao>()
  for (const a of avals) {
    if (before && a.date >= before) continue
    const key = normId(a.investimentoId)
    if (!key) continue
    const cur = out.get(key)
    if (!cur || a.date >= cur.date) out.set(key, a)
  }
  return out
}

/** Positions as they stood just before `before` (exclusive), or now. */
export function positions(invs: Investimento[], avals: Avaliacao[], before?: string): Position[] {
  const latest = latestByInvestment(avals, before)
  return invs.map((inv) => {
    const a = latest.get(normId(inv.id))
    const valor = a ? a.valor : null
    const ganho = valor != null && inv.compra != null ? valor - inv.compra : null
    const ganhoPct =
      ganho != null && inv.compra != null && inv.compra > 0
        ? ganho / inv.compra
        : null
    return {
      id: inv.id,
      nome: inv.nome,
      classe: inv.classe ?? "Outro",
      compra: inv.compra,
      valor,
      valorDate: a?.date ?? null,
      ganho,
      ganhoPct,
      emCarteira: inv.emCarteira,
    }
  })
}

export type PortfolioTotals = {
  count: number
  investido: number
  valor: number
  ganho: number
  ganhoPct: number
}

/** Totals over held positions that already have an avaliação in period. */
export function portfolioTotals(pos: Position[]): PortfolioTotals {
  let investido = 0
  let valor = 0
  let count = 0
  for (const p of pos) {
    if (!p.emCarteira || p.valorDate == null) continue
    count++
    if (p.compra == null || p.valor == null) continue
    investido += p.compra
    valor += p.valor
  }
  const ganho = valor - investido
  return {
    count,
    investido,
    valor,
    ganho,
    ganhoPct: investido > 0 ? ganho / investido : Number.NaN,
  }
}

export type ClassGroup = { classe: string; valor: number; ganho: number; items: Position[] }

export function groupByClasse(pos: Position[]): ClassGroup[] {
  const map = new Map<string, ClassGroup>()
  for (const p of pos) {
    if (!p.emCarteira || p.valorDate == null) continue
    const g = map.get(p.classe) ?? { classe: p.classe, valor: 0, ganho: 0, items: [] }
    g.valor += p.valor ?? 0
    g.ganho += p.ganho ?? 0
    g.items.push(p)
    map.set(p.classe, g)
  }
  const groups = [...map.values()]
  for (const g of groups) g.items.sort((a, b) => (b.valor ?? 0) - (a.valor ?? 0))
  return groups.sort((a, b) => b.valor - a.valor)
}

/**
 * Portfolio value at the end of each month: for every investment, its last
 * avaliação up to that month (carried forward). Investments sold (a "Venda"
 * as their last record) stop counting from that month.
 */
export function portfolioByMonth(avals: Avaliacao[], keys: string[]): number[] {
  const byInv = new Map<string, Avaliacao[]>()
  for (const a of avals) {
    const k = normId(a.investimentoId)
    if (!k) continue
    const list = byInv.get(k) ?? []
    list.push(a)
    byInv.set(k, list)
  }
  for (const list of byInv.values()) list.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
  return keys.map((key) => {
    let total = 0
    for (const list of byInv.values()) {
      let last: Avaliacao | null = null
      for (const a of list) {
        if (monthKeyOf(a.date) <= key) last = a
        else break
      }
      if (last && last.tipo !== "Venda") total += last.valor
    }
    return total
  })
}

/**
 * Money put into the portfolio in `[start, end)`:
 * - `compras` = "Compra" avaliações (excluding investments whose first avaliação
 *   also falls in the period — those are counted under `novas` via preço de compra);
 * - `novas` = preço de compra of investments whose first avaliação (any type) is in range;
 * - `total` = compras + novas.
 */
export function investidoNoPeriodo(
  invs: Investimento[],
  avals: Avaliacao[],
  start: string,
  end: string,
): { compras: number; novas: number; novasCount: number; total: number } {
  const firstDate = new Map<string, string>()
  let dataStart = ""
  for (const a of avals) {
    const k = normId(a.investimentoId)
    if (!k) continue
    const cur = firstDate.get(k)
    if (!cur || a.date < cur) firstDate.set(k, a.date)
    const mk = monthKeyOf(a.date)
    if (!dataStart || mk < dataStart) dataStart = mk
  }
  const novasIds = new Set<string>()
  let novas = 0
  for (const inv of invs) {
    const k = normId(inv.id)
    const first = firstDate.get(k)
    if (!first || first < start || first >= end) continue
    // First month of history is the dataset start, not a new position.
    if (dataStart && monthKeyOf(first) <= dataStart) continue
    novasIds.add(k)
    if (inv.compra != null) novas += inv.compra
  }
  let compras = 0
  for (const a of avals) {
    if (a.tipo !== "Compra") continue
    if (a.date < start || a.date >= end) continue
    const k = normId(a.investimentoId)
    if (novasIds.has(k)) continue
    compras += a.valor
  }
  return { compras, novas, novasCount: novasIds.size, total: compras + novas }
}

/* ── Saldos / Contas ─────────────────────────────────────────── */

export type ContaSnapshot = {
  contaId: string
  date: string
  total: number
  byRubrica: Map<string, number>
}

/** Latest snapshot per conta: most recent row per (conta, rubrica) before `before`. */
export function latestSnapshots(saldos: Saldo[], before?: string): Map<string, ContaSnapshot> {
  const best = new Map<string, Map<string, { date: string; valor: number }>>()
  for (const s of saldos) {
    if (before && s.date >= before) continue
    const k = normId(s.contaId)
    if (!k) continue
    const r = s.rubrica ?? "Saldo"
    let byR = best.get(k)
    if (!byR) {
      byR = new Map()
      best.set(k, byR)
    }
    const cur = byR.get(r)
    if (!cur || s.date > cur.date) byR.set(r, { date: s.date, valor: s.valor })
    else if (s.date === cur.date) byR.set(r, { date: s.date, valor: cur.valor + s.valor })
  }
  const out = new Map<string, ContaSnapshot>()
  for (const [k, byR] of best) {
    const snap: ContaSnapshot = { contaId: k, date: "", total: 0, byRubrica: new Map() }
    let maxDate = ""
    for (const [r, { date, valor }] of byR) {
      snap.byRubrica.set(r, valor)
      snap.total += valor
      if (date > maxDate) maxDate = date
    }
    snap.date = maxDate
    out.set(k, snap)
  }
  return out
}

export const RUBRICAS = ["Saldo", "Poupança", "Férias", "Investimentos", "IRS / SS"] as const

/** Totals by rubrica across the latest snapshot of every conta. */
export function rubricaTotals(snaps: Map<string, ContaSnapshot>): Map<string, number> {
  const out = new Map<string, number>()
  for (const s of snaps.values()) {
    for (const [r, v] of s.byRubrica) out.set(r, (out.get(r) ?? 0) + v)
  }
  return out
}

/* ── Juros ───────────────────────────────────────────────────── */

export function jurosLiquidos(j: Juro): number {
  return j.bruto - j.imposto - j.comissoes
}

export type JurosConta = {
  contaId: string
  bruto: number
  imposto: number
  liquido: number
  taxa: number | null
  count: number
}

export function jurosByConta(rows: Juro[]): JurosConta[] {
  const map = new Map<string, JurosConta & { taxaDate: string }>()
  for (const j of rows) {
    const k = normId(j.contaIds[0]) || "—"
    const cur = map.get(k) ?? { contaId: k, bruto: 0, imposto: 0, liquido: 0, taxa: null, count: 0, taxaDate: "" }
    cur.bruto += j.bruto
    cur.imposto += j.imposto + j.comissoes
    cur.liquido += jurosLiquidos(j)
    cur.count++
    if (j.taxa != null && j.date >= cur.taxaDate) {
      cur.taxa = j.taxa
      cur.taxaDate = j.date
    }
    map.set(k, cur)
  }
  return [...map.values()]
    .map(({ taxaDate: _t, ...rest }) => rest)
    .sort((a, b) => b.liquido - a.liquido)
}

export function addDays(ymd: string, days: number): string {
  const [y, m, d] = ymd.split("-").map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d + days))
  return dt.toISOString().slice(0, 10)
}

export function daysBetween(from: string, to: string): number {
  const a = Date.parse(`${from}T00:00:00Z`)
  const b = Date.parse(`${to}T00:00:00Z`)
  return Math.round((b - a) / 86_400_000)
}

/* ── Períodos ────────────────────────────────────────────────── */

export type Range = { start: string; endExclusive: string }

function addMonthsYmd(ymd: string, n: number): string {
  const [y, m, d] = ymd.split("-").map(Number)
  const idx = y * 12 + (m - 1) + n
  const yy = Math.floor(idx / 12)
  const mm = (idx % 12) + 1
  const dim = new Date(Date.UTC(yy, mm, 0)).getUTCDate()
  return `${yy}-${String(mm).padStart(2, "0")}-${String(Math.min(d, dim)).padStart(2, "0")}`
}

/**
 * The equivalent period just before: whole months shift by their month count
 * (month → previous month, quarter → previous quarter, year → previous year);
 * any other range shifts back by its own number of days.
 */
export function previousRange(r: Range): Range {
  if (r.start.endsWith("-01") && r.endExclusive.endsWith("-01")) {
    const [ys, ms] = r.start.split("-").map(Number)
    const [ye, me] = r.endExclusive.split("-").map(Number)
    const n = ye * 12 + me - (ys * 12 + ms)
    return { start: addMonthsYmd(r.start, -n), endExclusive: r.start }
  }
  const days = daysBetween(r.start, r.endExclusive)
  return { start: addDays(r.start, -days), endExclusive: r.start }
}

/** "End of period" cut-off: the range end, but never past tomorrow. */
export function asOf(r: Range, today: string): string {
  const tomorrow = addDays(today, 1)
  return r.endExclusive < tomorrow ? r.endExclusive : tomorrow
}

/* ── Identidade (cor fixa por entidade) ─────────────────────── */

/** Fixed slot per rubrica / classe. 0 = neutral data gray. */
export const RUBRICA_SLOT: Record<string, number> = {
  Poupança: 1,
  Investimentos: 3,
  Férias: 2,
  "IRS / SS": 4,
  Saldo: 0,
}

export const CLASSE_SLOT: Record<string, number> = {
  ETF: 1,
  Ação: 3,
  PPR: 2,
  Cripto: 4,
}

export function slotOf(map: Record<string, number>, key: string): number {
  return map[key] ?? 0
}

/** Value per rubrica per month (carry-forward of each conta's last snapshot). */
export function rubricaByMonth(saldos: Saldo[], keys: string[]): Map<string, number>[] {
  return keys.map((key) => {
    const [y, m] = key.split("-").map(Number)
    const next = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`
    return rubricaTotals(latestSnapshots(saldos, next))
  })
}

/** Portfolio value per classe per month, positions as of each month end. */
export function classeByMonth(invs: Investimento[], avals: Avaliacao[], keys: string[]): Map<string, number>[] {
  const classe = new Map(invs.map((i) => [normId(i.id), i.classe ?? "Outro"]))
  return keys.map((key) => {
    const [y, m] = key.split("-").map(Number)
    const next = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`
    const out = new Map<string, number>()
    for (const [inv, a] of latestByInvestment(avals, next)) {
      if (a.tipo === "Venda") continue
      const c = classe.get(inv) ?? "Outro"
      out.set(c, (out.get(c) ?? 0) + a.valor)
    }
    return out
  })
}

export function sumMap(m: Map<string, number>): number {
  let t = 0
  for (const v of m.values()) t += v
  return t
}

/* ── A controlar ─────────────────────────────────────────────── */

export type Alert = { tone: "bad" | "note"; text: string }

/** Below the objective's straight-line pace, from day 16 of the month on. */
export function investPaceAlert(
  investido: number,
  objetivo: number | null,
  today: string,
  monthKey: string,
): boolean {
  if (!objetivo || objetivo <= 0) return false
  if (today.slice(0, 7) !== monthKey) return false
  const [y, m, d] = today.split("-").map(Number)
  if (d <= 15) return false
  const dim = new Date(Date.UTC(y, m, 0)).getUTCDate()
  return investido < (objetivo * d) / dim
}

export function staleDays(date: string | null, ref: string): number {
  return date ? daysBetween(date, ref) : Number.POSITIVE_INFINITY
}
