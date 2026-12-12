/** Judgment colors for values (good / bad / neutral). */

export function saldoClass(value: number): string {
  return value >= 0 ? "good-text" : "bad-text"
}

export function taxaClass(taxa: number): string {
  if (!Number.isFinite(taxa)) return "data-text"
  if (taxa < 0) return "bad-text"
  if (taxa >= 0.2) return "good-text"
  return "data-text"
}

export function taxaLed(taxa: number, saldo: number): "good" | "off" | "bad" {
  if (saldo < 0 || taxa < 0) return "bad"
  if (taxa >= 0.2) return "good"
  return "off"
}
