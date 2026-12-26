import { useEffect, useRef, useState } from "react"
import ReactDOM from "react-dom/client"
import { movePlaceDate } from "../../../shared/itinerary.ts"
import type { SourceState } from "../../../shared/signal.ts"
import { App } from "./App.tsx"
import { addDraft } from "./local.ts"
import type { Actions, NextTripData, TripPlace, View } from "./model.ts"
import { ready, sampleChosen, sampleData, SCENARIOS, type ScenarioId } from "./sample.ts"
import "./index.css"

const query = new URLSearchParams(location.search)
/** `?slow`: trips after 0.6 s, their rows after 1.2 s, to see whether anything jumps. */
function arriving(data: NextTripData, step: 0 | 1): NextTripData {
  const wait = <T,>(source: SourceState<T>): SourceState<T> => ({ ...source, rows: [], total: 0, status: "loading" })
  const { stays, transports, places } = data.rows
  return {
    ...data,
    trips: step ? data.trips : wait(data.trips),
    wishes: wait(data.wishes),
    rows: { stays: wait(stays), transports: wait(transports), places: wait(places) },
  }
}

const first = SCENARIOS.find((entry) => entry.id === query.get("trip"))?.id ?? "vazia"

const viewOf = (scenario: ScenarioId): View =>
  scenario === "wishlist" ? "wishlist" : scenario === "passadas" ? "past" : "trip"

function Preview() {
  const [scenario, setScenario] = useState<ScenarioId>(first)
  const [theme, setTheme] = useState<"light" | "dark">(query.get("theme") === "dark" ? "dark" : "light")
  const [data, setData] = useState<NextTripData>(() =>
    query.has("slow") ? arriving(sampleData(first), 0) : sampleData(first),
  )
  const [chosenId, setChosenId] = useState<string | null>(() => sampleChosen(first))
  const [view, setView] = useState<View>(() => viewOf(first))
  const [notice, setNotice] = useState<{ text: string; bad: boolean } | null>(null)
  const next = useRef(0)

  useEffect(() => {
    if (!query.has("slow")) return
    const timers = [
      window.setTimeout(() => setData(arriving(sampleData(first), 1)), 600),
      window.setTimeout(() => setData(sampleData(first)), 1200),
    ]
    return () => timers.forEach(window.clearTimeout)
  }, [])

  const deleted = useRef(new Map<string, TripPlace>())
  const setPlaces = (change: (rows: TripPlace[]) => TripPlace[]) =>
    setData((prev) => ({ ...prev, rows: { ...prev.rows, places: ready(change(prev.rows.places.rows)) } }))

  function patchPlace(id: string, patch: (place: TripPlace) => Partial<TripPlace>) {
    setData((prev) => ({
      ...prev,
      rows: {
        ...prev.rows,
        places: {
          ...prev.rows.places,
          rows: prev.rows.places.rows.map((row) => (row.id === id ? { ...row, ...patch(row) } : row)),
        },
      },
    }))
  }

  const actions: Actions = {
    readExpenses: () => {},
    create: async (entry) => {
      if (query.has("fail")) return { ok: false, message: "Erro de exemplo ao gravar." }
      setData((prev) => ({ ...prev, rows: addDraft(prev.rows, `new-${next.current++}`, entry, "Europe/Lisbon") }))
      setNotice({ text: "Guardado.", bad: false })
      return { ok: true }
    },
    move: (id, day) =>
      patchPlace(id, (row) => {
        const date = movePlaceDate(row.dateStart, row.dateEnd, day)
        return { dateStart: date?.start ?? null, dateEnd: date?.end ?? null }
      }),
    restore: (id, dateStart, dateEnd) => patchPlace(id, () => ({ dateStart, dateEnd })),
    remove: async (id) => {
      if (query.has("fail")) return { ok: false, message: "Erro de exemplo ao arquivar." }
      const row = data.rows.places.rows.find((place) => place.id === id)
      if (row) deleted.current.set(id, row)
      setPlaces((rows) => rows.filter((place) => place.id !== id))
      return { ok: true }
    },
    unremove: async (id) => {
      const row = deleted.current.get(id)
      if (row) setPlaces((rows) => [...rows, row])
      return { ok: true }
    },
    visit: (id, visited) => patchPlace(id, () => ({ visited })),
    setPeople: async (people) => {
      const id = chosenId ?? "sample-lucerna"
      setData((prev) => ({
        ...prev,
        trips: ready(prev.trips.rows.map((trip) => (trip.id === id ? { ...trip, people } : trip))),
      }))
      return { ok: true }
    },
    open: (kind, id) => setNotice({ text: `No Notion abria: ${kind} ${id}`, bad: false }),
    directions: (url) => setNotice({ text: `Abria: ${url}`, bad: false }),
    plan: async (draft, source) => {
      if (query.has("fail")) return { ok: false, message: "Erro de exemplo ao gravar." }
      const id = source.tripId ?? `new-${next.current++}`
      const trip = {
        id,
        title: draft.name,
        start: draft.start,
        end: draft.end || null,
        people: Number(draft.people) || null,
        lat: null,
        lon: null,
        cover: null,
      }
      setData((prev) => ({
        ...prev,
        trips: ready([...prev.trips.rows.filter((row) => row.id !== id), trip]),
        wishes: ready(prev.wishes.rows.map((row) => (row.id === source.wishId ? { ...row, tripIds: [id] } : row))),
      }))
      setChosenId(id)
      setView("trip")
      setNotice({ text: "Viagem marcada.", bad: false })
      return { ok: true }
    },
    addWish: async (draft) => {
      const amount = (text: string) => Number(text.replace(",", ".")) || null
      const row = {
        id: `new-${next.current++}`,
        name: draft.name,
        status: "Ideia",
        start: draft.start || null,
        end: draft.end || null,
        flights: amount(draft.flights),
        stay: amount(draft.stay),
        people: amount(draft.people),
        board: null,
        notes: draft.notes || null,
        tripIds: [],
        cover: null,
      }
      setData((prev) => ({ ...prev, wishes: ready([...prev.wishes.rows, row]) }))
      return { ok: true }
    },
    setWishStatus: (id, status) =>
      setData((prev) => ({
        ...prev,
        wishes: ready(prev.wishes.rows.map((row) => (row.id === id ? { ...row, status } : row))),
      })),
  }

  return (
    <>
      {query.has("bare") ? null : (
        <div className="app" data-theme={theme} style={{ minHeight: 0, borderRadius: 0 }}>
          <div className="preview-bar" style={{ margin: 0 }}>
            {SCENARIOS.map((entry) => (
              <button
                key={entry.id}
                type="button"
                aria-pressed={scenario === entry.id}
                onClick={() => {
                  setScenario(entry.id)
                  setData(sampleData(entry.id))
                  setChosenId(sampleChosen(entry.id))
                  setView(viewOf(entry.id))
                }}
              >
                {entry.label}
              </button>
            ))}
            <button type="button" onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
              Tema
            </button>
          </div>
        </div>
      )}
      <App
        key={scenario}
        theme={theme}
        contrast={query.get("contrast") ?? undefined}
        data={data}
        view={view}
        onView={setView}
        chosenId={chosenId}
        onChoose={setChosenId}
        actions={actions}
        notice={notice}
        now={SCENARIOS.find((entry) => entry.id === scenario)!.now}
      />
    </>
  )
}

ReactDOM.createRoot(document.getElementById("root")!).render(<Preview />)
