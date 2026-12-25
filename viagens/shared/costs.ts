export type CostLine = {
  amount: number | null
  paid: number | null
}

export type CostTotals = {
  total: number
  paid: number
  remaining: number
  perPerson: number | null
  perDay: number | null
}

function num(value: number | null | undefined): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0
}

/** Sum raw numbers. Empty Custo / Pago / Preço Total count as 0. */
export function sumCosts(lines: CostLine[]): { total: number; paid: number } {
  let total = 0
  let paid = 0
  for (const line of lines) {
    total += num(line.amount)
    paid += num(line.paid)
  }
  return { total, paid }
}

export function tripCosts(args: {
  stays: CostLine[]
  transports: CostLine[]
  places: Array<{ cost: number | null }>
  people: number | null
  days: number | null
}): CostTotals {
  const stay = sumCosts(args.stays)
  const transport = sumCosts(args.transports)
  const placeTotal = args.places.reduce((sum, place) => sum + num(place.cost), 0)
  const total = stay.total + transport.total + placeTotal
  const paid = stay.paid + transport.paid
  const remaining = total - paid
  const people = args.people && args.people > 0 ? args.people : null
  const days = args.days && args.days > 0 ? args.days : null
  return {
    total,
    paid,
    remaining,
    perPerson: people ? total / people : null,
    perDay: days ? total / days : null,
  }
}
