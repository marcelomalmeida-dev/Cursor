import { test } from "node:test"
import assert from "node:assert/strict"
import {
  comprasByMonth,
  custoMensal,
  jurosByConta,
  lastMonthKeys,
  latestSnapshots,
  patrimonioByMonth,
  portfolioByMonth,
  portfolioTotals,
  positions,
  subsTotals,
  upcomingRenewals,
} from "../blocks/finance-analytics/src/extrasCalc.ts"

test("lastMonthKeys crosses years", () => {
  assert.deepEqual(lastMonthKeys("2026-02", 4), ["2025-11", "2025-12", "2026-01", "2026-02"])
})

test("positions use the latest avaliação and ids with or without hyphens", () => {
  const invs = [{ id: "aa-bb", nome: "VWCE", classe: "ETF", compra: 1000, emCarteira: true, contaId: null }]
  const avals = [
    { id: "1", date: "2026-10-31", valor: 1050, tipo: "Fecho mensal", investimentoId: "aabb", contaId: null },
    { id: "2", date: "2026-11-30", valor: 1100, tipo: "Fecho mensal", investimentoId: "AA-BB", contaId: null },
  ]
  const [p] = positions(invs, avals)
  assert.equal(p.valor, 1100)
  assert.equal(p.ganho, 100)
  assert.ok(Math.abs((p.ganhoPct ?? 0) - 0.1) < 1e-9)
  const t = portfolioTotals([p])
  assert.equal(t.investido, 1000)
  assert.equal(t.valor, 1100)
})

test("portfolioByMonth carries forward and drops sold positions", () => {
  const avals = [
    { id: "1", date: "2026-09-30", valor: 100, tipo: "Fecho mensal", investimentoId: "a", contaId: null },
    { id: "2", date: "2026-09-30", valor: 50, tipo: "Fecho mensal", investimentoId: "b", contaId: null },
    { id: "3", date: "2026-10-15", valor: 60, tipo: "Venda", investimentoId: "b", contaId: null },
    { id: "4", date: "2026-11-30", valor: 120, tipo: "Fecho mensal", investimentoId: "a", contaId: null },
  ]
  assert.deepEqual(portfolioByMonth(avals, ["2026-08", "2026-09", "2026-10", "2026-11"]), [0, 150, 100, 120])
  assert.equal(comprasByMonth([{ ...avals[0], tipo: "Compra" }]).get("2026-09"), 100)
})

test("latest snapshot per conta and património by month", () => {
  const saldos = [
    { id: "1", date: "2026-10-01", valor: 100, rubrica: "Saldo", contaId: "x" },
    { id: "2", date: "2026-10-01", valor: 900, rubrica: "Poupança", contaId: "x" },
    { id: "3", date: "2026-11-01", valor: 200, rubrica: "Saldo", contaId: "x" },
    { id: "4", date: "2026-10-01", valor: 50, rubrica: "Saldo", contaId: "y" },
  ]
  const snaps = latestSnapshots(saldos)
  assert.equal(snaps.get("x")?.total, 200)
  assert.equal(snaps.get("y")?.total, 50)
  assert.deepEqual(patrimonioByMonth(saldos, ["2026-09", "2026-10", "2026-11"]), [0, 1050, 250])
})

test("juros by conta nets tax and keeps latest rate", () => {
  const rows = [
    { id: "1", date: "2026-10-01", registo: "", bruto: 10, imposto: 2.8, comissoes: 0, taxa: 0.02, rubrica: null, tipo: null, contaIds: ["c"] },
    { id: "2", date: "2026-11-01", registo: "", bruto: 12, imposto: 3.36, comissoes: 0.1, taxa: 0.0225, rubrica: null, tipo: null, contaIds: ["c"] },
  ]
  const [c] = jurosByConta(rows)
  assert.ok(Math.abs(c.liquido - 15.74) < 1e-9)
  assert.equal(c.taxa, 0.0225)
})

test("subscription costs by cycle, excluding cancelled", () => {
  assert.equal(custoMensal(120, "Anual"), 10)
  assert.equal(custoMensal(60, "Semestral"), 10)
  assert.equal(custoMensal(9.99, "Variável"), null)
  const base = { tipo: null, ultimo: null, precoAnterior: null, contaId: null }
  const subs = [
    { ...base, id: "1", nome: "A", valor: 10, ciclo: "Mensal", estado: "Ativa", proxima: "2026-12-20" },
    { ...base, id: "2", nome: "B", valor: 120, ciclo: "Anual", estado: "A confirmar", proxima: "2027-03-01" },
    { ...base, id: "3", nome: "C", valor: 50, ciclo: "Mensal", estado: "Cancelada", proxima: "2026-12-15" },
    { ...base, id: "4", nome: "D", valor: 30, ciclo: "Variável", estado: "Ativa", proxima: null },
  ]
  const t = subsTotals(subs)
  assert.equal(t.mensal, 20)
  assert.equal(t.anual, 240)
  assert.equal(t.ativas, 2)
  assert.equal(t.aConfirmar, 1)
  assert.equal(t.variaveis, 1)
  assert.deepEqual(upcomingRenewals(subs, "2026-12-12", 30).map((s) => s.id), ["1"])
})
