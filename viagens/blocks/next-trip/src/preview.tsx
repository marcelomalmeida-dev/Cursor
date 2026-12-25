import { useRef, useState } from "react"
import ReactDOM from "react-dom/client"
import { movePlaceDate } from "../../../shared/itinerary.ts"
import { App } from "./App.tsx"
import { addDraft } from "./local.ts"
import type { Actions, NextTripData, TripPlace } from "./model.ts"
import { ALL_PLACES, ready, sampleChosen, sampleData, SCENARIOS, type ScenarioId } from "./sample.ts"
import "./index.css"

const query = new URLSearchParams(location.search)
const first = SCENARIOS.find((entry) => entry.id === query.get("trip"))?.id ?? "vazia"

function Preview() {
  const [scenario, setScenario] = useState<ScenarioId>(first)
  const [theme, setTheme] = useState<"light" | "dark">(query.get("theme") === "dark" ? "dark" : "light")
  const [data, setData] = useState<NextTripData>(() => sampleData(first))
  const [chosenId, setChosenId] = useState<string | null>(() => sampleChosen(first))
  const [notice, setNotice] = useState<{ text: string; bad: boolean } | null>(null)
  const next = useRef(0)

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
    visit: (id, visited) => patchPlace(id, () => ({ visited })),
    setPeople: async (people) => {
      const id = chosenId ?? "sample-basileia"
      setData((prev) => ({
        ...prev,
        trips: ready(prev.trips.rows.map((trip) => (trip.id === id ? { ...trip, people } : trip))),
      }))
      return { ok: true }
    },
    open: (kind, id) => setNotice({ text: `No Notion abria: ${kind} ${id}`, bad: false }),
    loadAllPlaces: () => setData((prev) => ({ ...prev, allPlaces: ready(ALL_PLACES) })),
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
        data={data}
        chosenId={chosenId}
        onChoose={setChosenId}
        actions={actions}
        notice={notice}
        today={SCENARIOS.find((entry) => entry.id === scenario)!.today}
      />
    </>
  )
}

ReactDOM.createRoot(document.getElementById("root")!).render(<Preview />)
