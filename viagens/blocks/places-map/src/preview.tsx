import ReactDOM from "react-dom/client"
import { App } from "./App.tsx"
import { SAMPLE_PLACES } from "./sample.ts"
import "./index.css"

const query = new URLSearchParams(location.search)
const theme = query.get("theme") === "dark" ? "dark" : "light"
const year = query.get("year") ?? "todos"
const place = query.get("place")
document.body.style.background = theme === "dark" ? "#1f2326" : "#eceeec"

function Preview() {
  return (
    <App
      theme={theme}
      initialYear={year}
      initialId={place}
      data={{
        places: {
          rows: SAMPLE_PLACES,
          total: SAMPLE_PLACES.length,
          capped: false,
          hasMore: false,
          status: "ready",
        },
        trips: { rows: [], total: 0, capped: false, hasMore: false, status: "ready" },
      }}
    />
  )
}

ReactDOM.createRoot(document.getElementById("root")!).render(<Preview />)
