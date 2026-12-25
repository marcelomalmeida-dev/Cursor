import ReactDOM from "react-dom/client"
import { useMemo, useState } from "react"
import { App } from "./App.tsx"
import { sampleHeader, type ScenarioId } from "./sample.ts"
import "./index.css"

const query = new URLSearchParams(location.search)
const theme = query.get("theme") === "dark" ? "dark" : "light"
const initial = (query.get("trip") as ScenarioId | null) ?? "bordeus"

document.body.style.background = theme === "dark" ? "#1f2326" : "#eceeec"

function Preview() {
  const [scenario, setScenario] = useState<ScenarioId>(
    ["bordeus", "lucerna", "ongoing", "past", "nodate"].includes(initial) ? initial : "bordeus",
  )
  const data = useMemo(() => sampleHeader(scenario), [scenario])
  const today = scenario === "ongoing" ? "2026-12-25" : scenario === "past" ? "2026-12-25" : "2026-12-25"
  return (
    <App
      theme={theme}
      data={data}
      today={today}
      preview
      scenario={scenario}
      onScenario={setScenario}
    />
  )
}

ReactDOM.createRoot(document.getElementById("root")!).render(<Preview />)
