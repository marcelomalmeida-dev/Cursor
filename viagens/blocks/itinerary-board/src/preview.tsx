import ReactDOM from "react-dom/client"
import { useMemo, useState } from "react"
import { App } from "./App.tsx"
import { sampleBoard, type ScenarioId } from "./sample.ts"
import { optimisticMove, optimisticVisit } from "./writes.ts"
import "./index.css"

const query = new URLSearchParams(location.search)
const theme = query.get("theme") === "dark" ? "dark" : "light"
const initial = (query.get("trip") as ScenarioId | null) ?? "bordeus"

document.body.style.background = theme === "dark" ? "#1f2326" : "#eceeec"

function Preview() {
  const [scenario, setScenario] = useState<ScenarioId>(
    ["bordeus", "lucerna", "ongoing"].includes(initial) ? initial : "bordeus",
  )
  const [data, setData] = useState(() => sampleBoard(scenario))
  const [error, setError] = useState<string | null>(null)
  const loaded = useMemo(() => sampleBoard(scenario), [scenario])

  return (
    <App
      theme={theme}
      today="2026-12-25"
      data={data.trip.rows[0]?.id === loaded.trip.rows[0]?.id ? data : loaded}
      preview
      scenario={scenario}
      error={error}
      onScenario={(id) => {
        setScenario(id)
        setData(sampleBoard(id))
        setError(null)
      }}
      onMove={(placeId, day) => {
        if (query.get("fail") === "1") {
          setError("Não foi possível gravar a data.")
          return
        }
        setData((prev) => ({
          ...prev,
          places: { ...prev.places, rows: optimisticMove(prev.places.rows, placeId, day) },
        }))
      }}
      onVisit={(placeId, visited) => {
        setData((prev) => ({
          ...prev,
          places: { ...prev.places, rows: optimisticVisit(prev.places.rows, placeId, visited) },
        }))
      }}
    />
  )
}

ReactDOM.createRoot(document.getElementById("root")!).render(<Preview />)
