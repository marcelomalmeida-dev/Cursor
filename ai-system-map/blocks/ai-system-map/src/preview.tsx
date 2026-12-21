import "@fontsource/archivo/600.css"
import "@fontsource/ibm-plex-sans/400.css"
import "@fontsource/ibm-plex-sans/500.css"
import "@fontsource/ibm-plex-mono/400.css"
import "@fontsource/ibm-plex-mono/500.css"
import ReactDOM from "react-dom/client"
import { App } from "./App"
import { sampleSystemData } from "./sample"
import type { ActivityWindow } from "./metrics"
import "./index.css"

const query = new URLSearchParams(location.search)
const theme = query.get("theme") === "dark" ? "dark" : "light"
const view = query.get("view") === "relations" ? "relations" : "flow"
const windowParam = query.get("window")
const activity: ActivityWindow =
  windowParam === "7" || windowParam === "all" ? windowParam : "30"

document.body.style.background = theme === "dark" ? "#1f2326" : "#eceeec"

ReactDOM.createRoot(document.getElementById("root")!).render(
  <App
    theme={theme}
    data={sampleSystemData()}
    preview
    initial={{ view, sel: query.get("sel") ?? undefined, window: activity }}
  />,
)
