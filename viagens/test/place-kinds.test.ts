import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { bySeen, cuisinesOf, kindOf, placeKinds } from "../shared/placeKinds.ts"

const place = (name: string, category: string | null, dateStart: string | null = null) => ({ name, category, dateStart })

describe("placeKinds", () => {
  it("has one entry per type in use, food first, in the reader's words", () => {
    const kinds = placeKinds([
      place("Desfile", "Evento"),
      place("Sé", "Monumentos"),
      place("Tasca", "Comida"),
      place("Museu", "Atração"),
      place("Bar", "Comida"),
    ])
    assert.deepEqual(
      kinds.map((kind) => [kind.label, kind.places.length]),
      [["Restauração", 2], ["Atrações", 1], ["Monumentos", 1], ["Eventos", 1]],
    )
  })

  it("keeps a type it does not know, and puts places without one last", () => {
    const kinds = placeKinds([place("Algo", null), place("Praia", "Praias"), place("Tasca", "Comida")])
    assert.deepEqual(kinds.map((kind) => kind.label), ["Restauração", "Praias", "Outros"])
  })

  it("orders places by date and time, then the ones without a day by name", () => {
    const [food] = placeKinds([
      place("Zebra", "Comida"),
      place("Almoço", "Comida", "2027-02-15T13:00:00"),
      place("Água", "Comida"),
      place("Café", "Comida", "2027-02-15"),
      place("Jantar", "Comida", "2027-02-14T20:00:00"),
    ])
    assert.deepEqual(food!.places.map((entry) => entry.name), ["Jantar", "Café", "Almoço", "Água", "Zebra"])
  })

  it("is empty without places", () => {
    assert.deepEqual(placeKinds([]), [])
  })
})

describe("cuisinesOf", () => {
  const eat = (...cuisines: string[]) => ({ cuisines })
  it("lists each cuisine once, the most common first", () => {
    assert.deepEqual(cuisinesOf([eat("Tapas"), eat("Asiático", "Tapas"), eat("Americano"), eat()]), ["Tapas", "Americano", "Asiático"])
  })
  it("offers nothing when there is nothing to tell apart", () => {
    assert.deepEqual(cuisinesOf([eat("Tapas"), eat("Tapas")]), [])
    assert.deepEqual(cuisinesOf([eat()]), [])
  })
  it("offers one cuisine when other places have none", () => {
    assert.deepEqual(cuisinesOf([eat("Tapas"), eat()]), ["Tapas"])
  })
})

describe("kindOf", () => {
  it("names one place, not the view of all of them", () => {
    assert.equal(kindOf("Atração"), "Atração")
    assert.equal(kindOf("Monumentos"), "Monumento")
    assert.equal(kindOf("Vila/Cidade"), "Vila ou cidade")
  })
  it("keeps a type it does not know, and says nothing without one", () => {
    assert.equal(kindOf("Praias"), "Praias")
    assert.equal(kindOf(null), null)
  })
})

describe("bySeen", () => {
  const places = [{ name: "Sé", visited: true }, { name: "Museu", visited: false }]
  const names = (seen: Parameters<typeof bySeen>[1]) => bySeen(places, seen).map((place) => place.name)

  it("keeps the places still to see, the ones already seen, or all", () => {
    assert.deepEqual(names("unseen"), ["Museu"])
    assert.deepEqual(names("seen"), ["Sé"])
    assert.deepEqual(names("all"), ["Sé", "Museu"])
  })
})
