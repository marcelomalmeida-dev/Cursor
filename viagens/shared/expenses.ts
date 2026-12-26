/** A row of Gastos, and a place with its estimated cost. */
export type Expense = { amount: number | null; category: string | null }
export type PricedPlace = { cost: number | null; category: string | null }

/** Payments of flights and hotels. They are already in Transportes and Estadias, with their price. */
const BOOKINGS = "Viagens"
const FOOD = new Set(["Restauração", "Mercearia", "Comida", "Mercado"])

export const isFood = (row: { category: string | null }) => FOOD.has(row.category ?? "")

function sum(values: Array<number | null>): number | null {
  const known = values.filter((value) => value !== null)
  return known.length ? Math.round(known.reduce((total, value) => total + value, 0) * 100) / 100 : null
}

/**
 * What the days of a trip cost, food apart. The cost of a place is an estimate and an expense is the real
 * thing, often for the same lunch, so they are never added: the estimate stands until more was spent, or
 * until the trip is over. Null when nothing was written down.
 */
export function daySpending(places: PricedPlace[], expenses: Expense[], over: boolean): { food: number | null; other: number | null } {
  const real = expenses.filter((row) => row.category !== BOOKINGS)
  const pick = (food: boolean) => {
    const planned = sum(places.filter((row) => isFood(row) === food).map((row) => row.cost))
    const spent = sum(real.filter((row) => isFood(row) === food).map((row) => row.amount))
    if (planned === null || spent === null) return spent ?? planned
    return over ? spent : Math.max(planned, spent)
  }
  return { food: pick(true), other: pick(false) }
}
