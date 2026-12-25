import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { coverList, tilesAround } from "../shared/cover.ts"
import { project } from "../shared/placesMap.ts"

describe("coverList", () => {
  it("keeps the order, and drops what is empty or repeated", () => {
    assert.deepEqual(coverList("https://a.example/1.jpg", null, "", undefined, "https://b.example/2.jpg", "https://a.example/1.jpg"), [
      "https://a.example/1.jpg",
      "https://b.example/2.jpg",
    ])
  })
})

describe("tilesAround", () => {
  it("covers the whole box, with the spot in the middle", () => {
    const tiles = tilesAround({ lat: 41.15, lon: -8.61 }, 11, 400, 300)
    assert.ok(Math.min(...tiles.map((tile) => tile.left)) <= -200)
    assert.ok(Math.max(...tiles.map((tile) => tile.left + 256)) >= 200)
    assert.ok(Math.min(...tiles.map((tile) => tile.top)) <= -150)
    assert.ok(Math.max(...tiles.map((tile) => tile.top + 256)) >= 150)
    const point = project(41.15, -8.61, 11)
    const under = tiles.find((tile) => tile.left <= 0 && tile.left > -256 && tile.top <= 0 && tile.top > -256)
    assert.equal(under?.url, `https://tile.openstreetmap.org/11/${Math.floor(point.x / 256)}/${Math.floor(point.y / 256)}.png`)
  })

  it("wraps round the date line and stops at the poles", () => {
    const tiles = tilesAround({ lat: 84, lon: 179.9 }, 2, 900, 900)
    for (const tile of tiles) assert.match(tile.url, /\/2\/[0-3]\/[0-3]\.png$/)
  })
})
