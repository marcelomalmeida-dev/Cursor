export const FALLBACK_CONTAS = [
  "BPI",
  "CGD",
  "Dinheiro",
  "Etoro",
  "Revolut Conjunta",
  "Revolut Marcelo",
  "Revolut Vera",
  "Ticket",
  "Trade Lídia",
  "Trade Vera",
]

const LAST_CONTA_KEY = "fa:last-conta"

/** Today as YYYY-MM-DD in the viewer's local time. */
export function todayYmd(now = new Date()): string {
  const m = String(now.getMonth() + 1).padStart(2, "0")
  const d = String(now.getDate()).padStart(2, "0")
  return `${now.getFullYear()}-${m}-${d}`
}

export function readLastConta(): string | null {
  try {
    return localStorage.getItem(LAST_CONTA_KEY)
  } catch {
    return null
  }
}

export function writeLastConta(conta: string) {
  try {
    localStorage.setItem(LAST_CONTA_KEY, conta)
  } catch {
    /* ignore */
  }
}

/** Default account: last used in the block, else the category's usual one. */
export function pickDefaultConta(
  options: string[],
  categoryUsual: string | null,
  last: string | null,
): string {
  if (last && options.includes(last)) return last
  if (categoryUsual && options.includes(categoryUsual)) return categoryUsual
  return options[0] ?? ""
}

