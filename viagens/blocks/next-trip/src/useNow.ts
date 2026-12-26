import { useEffect, useState } from "react"

/** The clock on the reader's device, as 2027-05-07T10:30. */
function readNow(): string {
  // Swedish writes dates as 2027-05-07 10:30:00.
  return new Date().toLocaleString("sv-SE").replace(" ", "T").slice(0, 16)
}

/** Moves on by itself, so an open page follows the day. A phone that wakes up catches up at once. */
export function useNow(): string {
  const [now, setNow] = useState(readNow)
  useEffect(() => {
    const tick = () => setNow(readNow())
    const timer = window.setInterval(tick, 30_000)
    document.addEventListener("visibilitychange", tick)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener("visibilitychange", tick)
    }
  }, [])
  return now
}
