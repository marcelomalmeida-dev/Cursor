import assert from "node:assert/strict"
import test, { beforeEach } from "node:test"
import { isKeptUrl, keptUrl, photoKey } from "../shared/cover.ts"
import { dashedId, normId } from "../shared/ids.ts"
import { known, packLastGood, resetLastGood, settle, unpackLastGood } from "../shared/signal.ts"

const SIGNED = "https://files.example.com/a/photo.jpg?X-Amz-Expires=3600&X-Amz-Signature=abc"

beforeEach(resetLastGood)

test("rows read before are known at once, and only after a good read", () => {
  assert.equal(known("trips"), null)
  settle("trips", [], false, false, true)
  assert.equal(known("trips"), null)
  settle("trips", [{ id: "a" }], false, false, false)
  assert.deepEqual(known("trips"), { rows: [{ id: "a" }], total: 1, capped: false, hasMore: false, status: "ready" })
})

test("rows come back the next time the block opens, without the addresses that expire", () => {
  settle("places", [{ id: "a", image: SIGNED }, { id: "b", image: "https://example.com/b.jpg?w=2" }], false, false, false)
  const text = packLastGood()
  assert.ok(!text.includes("abc"))
  resetLastGood()
  unpackLastGood(text)
  const [a, b] = known<{ image: string }>("places")!.rows
  assert.ok(isKeptUrl(a!.image))
  assert.equal(photoKey(a!.image), photoKey(SIGNED))
  assert.equal(b!.image, "https://example.com/b.jpg?w=2")
})

test("rows already read win over kept ones, and broken text counts as nothing", () => {
  settle("trips", [{ id: "old" }], false, false, false)
  const text = packLastGood()
  settle("trips", [{ id: "new" }], false, false, false)
  unpackLastGood(text)
  assert.deepEqual(known("trips")!.rows, [{ id: "new" }])
  for (const bad of [null, "", "{", "{}", "[1]", '[["x",null]]']) unpackLastGood(bad)
  assert.equal(known("x"), null)
})

test("an address that lasts is kept as it is, and keeping twice changes nothing", () => {
  assert.equal(keptUrl("https://example.com/b.jpg"), "https://example.com/b.jpg")
  assert.equal(keptUrl(keptUrl(SIGNED)), keptUrl(SIGNED))
  assert.equal(keptUrl("Jantar às 19h"), "Jantar às 19h")
})

test("an id gets its dashes back", () => {
  const id = "00000000-1111-2222-3333-444444444444"
  assert.equal(dashedId(normId(id)), id)
  assert.equal(dashedId(id), id)
})
