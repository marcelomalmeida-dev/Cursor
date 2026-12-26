/** A row of Gastos, and a place with its estimated cost. */
export type Expense = { amount: number | null; type: string | null; category: string | null }
export type PricedPlace = { cost: number | null; category: string | null }

export type SpendGroup = "transport" | "stay" | "food" | "other"

/** The options of "Tipo de viagem" in Gastos. */
const TYPES: Record<string, SpendGroup> = {
  Transportes: "transport",
  Estadia: "stay",
  Restauração: "food",
  "Atividades e outros": "other",
}

/** Nearly everything paid while travelling has this category, so on its own it does not say what it was. */
const ANYTHING = "Viagens"
const FOOD = new Set(["Restauração", "Mercearia", "Comida", "Mercado"])

const placeGroup = (category: string | null): SpendGroup => (FOOD.has(category ?? "") ? "food" : "other")

/** What an expense was for, by its type or, without one, by its category. Null when neither says. */
export function groupOf(row: Expense): SpendGroup | null {
  return TYPES[row.type ?? ""] ?? (row.category === ANYTHING ? null : placeGroup(row.category))
}

function sum(values: Array<number | null>): number | null {
  const known = values.filter((value) => value !== null)
  return known.length ? Math.round(known.reduce((total, value) => total + value, 0) * 100) / 100 : null
}

export type Spending = Record<SpendGroup, number | null> & {
  /** Expenses that say nothing about what they were. They are in no sum. */
  untyped: number
}

/**
 * What a trip costs, by type. A price and an expense are often the same thing, planned and then paid, so
 * they are never added: the larger one counts. The cost of a place is only an estimate, so once the trip
 * is over what was spent replaces it. A booking keeps its price, because its payment may not be linked.
 * A type is null when nothing was written down.
 */
export function tripSpending(args: {
  transports: Array<number | null>
  stays: Array<number | null>
  places: PricedPlace[]
  expenses: Expense[]
  over: boolean
}): Spending {
  const pick = (group: SpendGroup, prices: Array<number | null>, estimate: boolean) => {
    const planned = sum(prices)
    const spent = sum(args.expenses.filter((row) => groupOf(row) === group).map((row) => row.amount))
    if (planned === null || spent === null) return spent ?? planned
    return estimate && args.over ? spent : Math.max(planned, spent)
  }
  const costs = (group: SpendGroup) => args.places.filter((row) => placeGroup(row.category) === group).map((row) => row.cost)
  return {
    transport: pick("transport", args.transports, false),
    stay: pick("stay", args.stays, false),
    food: pick("food", costs("food"), true),
    other: pick("other", costs("other"), true),
    untyped: sum(args.expenses.filter((row) => groupOf(row) === null).map((row) => row.amount)) ?? 0,
  }
}
