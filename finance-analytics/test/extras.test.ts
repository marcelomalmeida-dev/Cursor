import { test } from "node:test"
import assert from "node:assert/strict"
import {
  comprasByMonth,
  custoMensal,
  investidoNoPeriodo,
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
  assert.equal(snaps.get("x")?.total, 1100)
  assert.equal(snaps.get("x")?.byRubrica.get("Saldo"), 200)
  assert.equal(snaps.get("x")?.byRubrica.get("Poupança"), 900)
  assert.equal(snaps.get("x")?.date, "2026-11-01")
  assert.equal(snaps.get("y")?.total, 50)
  assert.deepEqual(patrimonioByMonth(saldos, ["2026-09", "2026-10", "2026-11"]), [0, 1050, 250])
})

test("latestSnapshots keeps rubricas recorded on different days", () => {
  const saldos = [
    { id: "1", date: "2026-08-01", valor: 5000, rubrica: "Poupança", contaId: "rev" },
    { id: "2", date: "2026-08-23", valor: 1200, rubrica: "Saldo", contaId: "rev" },
    { id: "3", date: "2026-08-23", valor: 800, rubrica: "IRS / SS", contaId: "rev" },
  ]
  const snap = latestSnapshots(saldos).get("rev")
  assert.ok(snap)
  assert.equal(snap.byRubrica.size, 3)
  assert.equal(snap.byRubrica.get("Poupança"), 5000)
  assert.equal(snap.byRubrica.get("Saldo"), 1200)
  assert.equal(snap.byRubrica.get("IRS / SS"), 800)
  assert.equal(snap.total, 7000)
  assert.equal(snap.date, "2026-08-23")
})

test("positions without an avaliação before the cut are out of portfolio totals", () => {
  const invs = [
    { id: "anth", nome: "Anthropic", classe: "Ação", compra: 3000, emCarteira: true, contaId: null },
  ]
  const avals = [
    { id: "1", date: "2026-12-10", valor: 3100, tipo: "Atualização", investimentoId: "anth", contaId: null },
  ]
  const [p] = positions(invs, avals, "2026-12-01")
  assert.equal(p.valorDate, null)
  const held = [p].filter((x) => x.emCarteira && x.valorDate != null)
  assert.equal(portfolioTotals(held).count, 0)
})

test("investidoNoPeriodo counts new positions and Compra rows without double-counting", () => {
  const invs = [
    { id: "old", nome: "VWCE", classe: "ETF", compra: 1000, emCarteira: true, contaId: null },
    { id: "new", nome: "Anthropic", classe: "Ação", compra: 3000, emCarteira: true, contaId: null },
  ]
  const avals = [
    { id: "1", date: "2025-06-01", valor: 1000, tipo: "Compra", investimentoId: "old", contaId: null },
    { id: "2", date: "2026-12-05", valor: 75, tipo: "Compra", investimentoId: "old", contaId: null },
    { id: "3", date: "2026-12-10", valor: 3000, tipo: "Atualização", investimentoId: "new", contaId: null },
  ]
  const r = investidoNoPeriodo(invs, avals, "2026-12-01", "2027-01-01")
  assert.equal(r.compras, 75)
  assert.equal(r.novas, 3000)
  assert.equal(r.novasCount, 1)
  assert.equal(r.total, 3075)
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

import {
  asOf,
  expectedDates,
  investPaceAlert,
  previousRange,
  subsInPeriod,
} from "../blocks/finance-analytics/src/extrasCalc.ts"

test("previousRange: month, quarter, year and custom", () => {
  assert.deepEqual(previousRange({ start: "2026-12-01", endExclusive: "2027-01-01" }), { start: "2026-11-01", endExclusive: "2026-12-01" })
  assert.deepEqual(previousRange({ start: "2026-10-01", endExclusive: "2027-01-01" }), { start: "2026-07-01", endExclusive: "2026-10-01" })
  assert.deepEqual(previousRange({ start: "2026-01-01", endExclusive: "2027-01-01" }), { start: "2025-01-01", endExclusive: "2026-01-01" })
  assert.deepEqual(previousRange({ start: "2026-12-05", endExclusive: "2026-12-15" }), { start: "2026-11-25", endExclusive: "2026-12-05" })
  assert.equal(asOf({ start: "2026-12-01", endExclusive: "2027-01-01" }, "2026-12-12"), "2026-12-13")
})

test("expectedDates follow the cycle without drifting on day 31", () => {
  const base = { id: "s", nome: "x", estado: "Ativa", tipo: null, ultimo: null, precoAnterior: null, contaId: null }
  const q4 = { start: "2026-10-01", endExclusive: "2027-01-01" }
  assert.deepEqual(expectedDates({ ...base, valor: 10, ciclo: "Mensal", proxima: "2027-01-31" }, q4), ["2026-10-31", "2026-11-30", "2026-12-31"])
  assert.deepEqual(expectedDates({ ...base, valor: 120, ciclo: "Anual", proxima: "2027-03-01" }, q4), [])
  assert.deepEqual(expectedDates({ ...base, valor: 60, ciclo: "Semestral", proxima: "2027-05-10" }, q4), ["2026-11-10"])
})

test("subsInPeriod flags missing, dearer and upcoming", () => {
  const base = { estado: "Ativa", tipo: null, ultimo: null, precoAnterior: null, contaId: null }
  const subs = [
    { ...base, id: "a", nome: "Netflix", valor: 13.99, ciclo: "Mensal", proxima: "2027-01-02" },
    { ...base, id: "b", nome: "MEO", valor: 50, ciclo: "Mensal", proxima: "2027-01-01" },
    { ...base, id: "c", nome: "Seguro", valor: 96, ciclo: "Semestral", proxima: "2026-12-20" },
  ]
  const deb = [{ date: "2026-12-02", valor: 15.99, subscricaoId: "a" }]
  const dec = { start: "2026-12-01", endExclusive: "2027-01-01" }
  const rows = subsInPeriod(subs, deb, dec, "2026-12-12")
  const by = new Map(rows.map((r) => [r.sub.id, r.status]))
  assert.equal(by.get("a"), "mais-caro")
  assert.equal(by.get("b"), "em-falta")
  assert.equal(by.get("c"), "a-renovar")
})

test("investPaceAlert only after day 15 and below straight-line pace", () => {
  assert.equal(investPaceAlert(100, 400, "2026-12-12", "2026-12"), false)
  assert.equal(investPaceAlert(100, 400, "2026-12-20", "2026-12"), true)
  assert.equal(investPaceAlert(300, 400, "2026-12-20", "2026-12"), false)
  assert.equal(investPaceAlert(100, null, "2026-12-20", "2026-12"), false)
})
