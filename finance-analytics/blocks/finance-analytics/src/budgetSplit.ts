import type { MoneyRow } from "./types"

/**
 * Split gastos into categories that have a monthly goal vs those without.
 * Unbudgeted spend must not reduce "Disponível".
 */
export function splitByGoal(
  gastos: MoneyRow[],
  goalsByName: Map<string, number | null>,
): { budgeted: MoneyRow[]; unbudgeted: MoneyRow[] } {
  const budgeted: MoneyRow[] = []
  const unbudgeted: MoneyRow[] = []
  for (const row of gastos) {
    const g = goalsByName.get(row.label.toLocaleLowerCase("pt-PT"))
    if (g != null && g > 0) budgeted.push(row)
    else unbudgeted.push(row)
  }
  return { budgeted, unbudgeted }
}

export function sumValor(rows: { valor: number }[]): number {
  let t = 0
  for (const r of rows) t += r.valor
  return t
}
