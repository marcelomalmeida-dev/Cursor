export type PeriodMode = "month" | "quarter" | "year" | "custom"

export type HorizonMonths = 3 | 6 | 12

export type TabId =
  | "resumo"
  | "categorias"
  | "investimentos"
  | "contas"
  | "objectivos"

export type MonthBucket = {
  /** YYYY-MM */
  key: string
  year: number
  month: number
  label: string
  entradas: number
  saidas: number
  saldo: number
  entradaCount: number
  saidaCount: number
}

export type DateRange = {
  /** Inclusive start YYYY-MM-DD */
  start: string
  /** Exclusive end YYYY-MM-DD */
  endExclusive: string
}

export type PeriodState = {
  mode: PeriodMode
  /** Anchor month 1–12 for month/quarter; ignored for custom */
  month: number
  /** Anchor year */
  year: number
  /** Custom range inclusive start */
  customStart: string
  /** Custom range inclusive end */
  customEnd: string
}

export type MoneyRow = {
  id: string
  date: string
  valor: number
  label: string
  descricao?: string
  /** "Conta (seleção)" — gastos only */
  conta?: string
  /** First "Subscrição" relation id — gastos only */
  subscricaoId?: string
}

export type Bucket = {
  name: string
  total: number
  count: number
}

export type LoadStatus = "loading" | "success" | "error" | "partial"

export type PeriodData = {
  status: LoadStatus
  gastos: MoneyRow[]
  entradas: MoneyRow[]
  hasMore: boolean
  errorMessage: string | null
  chunkCount: number
  chunksDone: number
}
