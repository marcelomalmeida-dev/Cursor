import { useCallback, useMemo, useState } from "react"
import type { Appliance, Estado } from "./model"
import { FATURA_EXEMPLO_KWH, ROOMS, TARIFA_EXEMPLO, sampleAppliances } from "./sample"

// Ponto único de troca: hoje devolve os aparelhos da casa e consumos
// gerados; amanhã lê a base Equipamentos e as leituras das tomadas.
// O resto do bloco não muda.

type Overrides = Record<string, Estado>

function load(key: string): Overrides {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "{}") as Overrides
  } catch {
    return {}
  }
}

export function useCasaData(storageKey: string) {
  const base = useMemo(() => sampleAppliances(), [])
  const key = `casa-energia:${storageKey}:estados`
  const [overrides, setOverrides] = useState<Overrides>(() => load(key))

  const aparelhos: Appliance[] = useMemo(
    () =>
      base.map((a) => {
        const e = overrides[a.id]
        if (!e) return a
        return { ...a, estado: e, agora: e === "avariado" ? 0 : a.agora }
      }),
    [base, overrides],
  )

  const setEstado = useCallback(
    (id: string, estado: Estado | null) => {
      setOverrides((prev) => {
        const next = { ...prev }
        const original = base.find((a) => a.id === id)?.estado
        if (estado === null || estado === original) delete next[id]
        else next[id] = estado
        try {
          localStorage.setItem(key, JSON.stringify(next))
        } catch {
          // sem armazenamento: a alteração vale só nesta sessão
        }
        return next
      })
    },
    [base, key],
  )

  return { rooms: ROOMS, aparelhos, setEstado, tarifa: TARIFA_EXEMPLO, faturaKwh: FATURA_EXEMPLO_KWH }
}
