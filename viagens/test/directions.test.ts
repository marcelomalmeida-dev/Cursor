import assert from "node:assert/strict"
import { test } from "node:test"
import { directionsUrl } from "../shared/directions.ts"

test("directions go to the exact spot when there is one", () => {
  assert.equal(
    directionsUrl({ lat: 44.84, lon: -0.57, address: "Rua de exemplo, 1" }),
    "https://www.google.com/maps/dir/?api=1&destination=44.84%2C-0.57",
  )
})
test("an address is enough", () => {
  assert.equal(
    directionsUrl({ lat: null, lon: null, address: "Rua de exemplo, 1" }),
    "https://www.google.com/maps/dir/?api=1&destination=Rua%20de%20exemplo%2C%201",
  )
})
test("with neither there is nowhere to go", () => {
  assert.equal(directionsUrl({ lat: null, lon: null, address: " " }), null)
})
