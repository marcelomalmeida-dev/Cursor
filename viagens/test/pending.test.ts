import assert from "node:assert/strict"
import { test } from "node:test"
import { hold, stillPending, withPending, type Pending } from "../blocks/next-trip/src/local.ts"

type Row = { id: string; name: string; start: string | null; tripIds: string[] }
const row = (id: string, more: Partial<Row> = {}): Row => ({ id, name: id, start: null, tripIds: [], ...more })
const none: Pending<Row> = new Map()

test("a change shows over the live row until Notion says the same", () => {
  const pending = hold(none, "a", { start: "2027-05-01" })
  assert.equal(withPending([row("a")], pending)[0]!.start, "2027-05-01")
  assert.equal(stillPending([row("a")], pending), pending)
  assert.equal(stillPending([row("a", { start: "2027-05-01" })], pending).size, 0)
})

test("a new row is listed once, before and after the live query has it", () => {
  const pending = hold(none, "b", {}, row("b"))
  assert.deepEqual(withPending([row("a")], pending).map((entry) => entry.id), ["a", "b"])
  assert.deepEqual(withPending([row("b")], pending).map((entry) => entry.id), ["b"])
  assert.equal(stillPending([row("b")], pending).size, 0)
})

test("a second change to a new row does not lose the row", () => {
  const pending = hold(hold(none, "b", {}, row("b")), "b", { name: "Novo" })
  assert.equal(withPending<Row>([], pending)[0]!.name, "Novo")
})

test("a change to a row that is gone does not bring it back", () => {
  assert.deepEqual(withPending<Row>([], hold(none, "a", { name: "x" })), [])
})

test("lists of links are compared by content", () => {
  const pending = hold(none, "a", { tripIds: ["t"] })
  assert.equal(stillPending([row("a", { tripIds: ["t"] })], pending).size, 0)
})
