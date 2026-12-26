import { useRef, useState } from "react"

type Functions = Record<string, (...args: any[]) => unknown>

/** The same functions on every render, each calling the latest version, so a card is only drawn again when it changes. */
export function useSteady<T extends { [K in keyof T]: Functions[string] }>(functions: T): T {
  const latest = useRef(functions)
  latest.current = functions
  const [steady] = useState(
    () =>
      Object.fromEntries(
        Object.keys(functions).map((key) => [key, (...args: unknown[]) => latest.current[key as keyof T](...args)]),
      ) as T,
  )
  return steady
}
