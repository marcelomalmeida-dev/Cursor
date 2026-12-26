/** Turns what the add forms hold into Notion property writes. No SDK imports, so it can be tested. */

export type TransportDraft = {
  name: string
  kind: string
  day: string
  time: string
  backDay: string
  backTime: string
  cost: string
  paid: string
}

export type StayDraft = {
  name: string
  checkIn: string
  checkOut: string
  price: string
  paid: string
}

export type PlaceDraft = {
  name: string
  day: string
  time: string
  confirmed: boolean
  /** A type from Locais a Visitar, or empty. */
  category: string
}

export type TripDraft = {
  name: string
  start: string
  end: string
  people: string
}

export type WishDraft = TripDraft & {
  flights: string
  stay: string
  notes: string
}

/** The forms that add a row to the open trip. */
export type RowDraft =
  | { kind: "transport"; draft: TransportDraft }
  | { kind: "stay"; draft: StayDraft }
  | { kind: "place"; draft: PlaceDraft }

export type Draft = RowDraft | { kind: "trip"; draft: TripDraft } | { kind: "wish"; draft: WishDraft }

export type DateWrite = { start: string; end: string | null; timeZone?: string }

export type PropertyWrite =
  | { type: "title"; title: Array<{ type: "text"; text: { content: string } }> }
  | { type: "rich_text"; richText: Array<{ type: "text"; text: { content: string } }> }
  | { type: "select"; select: { name: string } }
  | { type: "number"; number: number }
  | { type: "date"; date: DateWrite }
  | { type: "relation"; relation: Array<{ id: string }> }

export type PropertyWrites = Record<string, PropertyWrite>

/** Reads "1.234,50", "1234,5" and "125.50". Empty is null, anything else is "invalid". */
export function parseAmount(text: string): number | null | "invalid" {
  const clean = text.replace(/[\s€]/g, "")
  if (!clean) return null
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(clean)) {
    return Number(clean.replace(/\./g, "").replace(",", "."))
  }
  if (/^\d+([.,]\d{1,2})?$/.test(clean)) return Number(clean.replace(",", "."))
  return "invalid"
}

export function dateValue(
  day: string,
  time: string,
  endDay: string,
  endTime: string,
  timeZone: string,
): DateWrite | null {
  if (!day) return null
  if (!time && !(endDay && endTime)) return { start: day, end: endDay || null }
  const at = (date: string, clock: string) => `${date}T${clock || "00:00"}:00`
  return { start: at(day, time), end: endDay ? at(endDay, endTime) : null, timeZone }
}

function title(content: string): PropertyWrite {
  return { type: "title", title: [{ type: "text", text: { content } }] }
}

function withOptional(
  props: PropertyWrites,
  fields: { date?: [string, DateWrite | null]; numbers?: Array<[string, string]> },
): PropertyWrites {
  if (fields.date?.[1]) props[fields.date[0]] = { type: "date", date: fields.date[1] }
  for (const [key, text] of fields.numbers ?? []) {
    const amount = parseAmount(text)
    if (typeof amount === "number") props[key] = { type: "number", number: amount }
  }
  return props
}

/** What a transport is called when the form leaves the name empty. */
export function transportName(draft: Pick<TransportDraft, "name" | "kind">): string {
  return draft.name.trim() || (draft.kind === "Voos" ? "Voo" : draft.kind)
}

/** The date comes ready, because each end of a journey can be on its own clock. */
export function transportProps(draft: TransportDraft, tripId: string, date: DateWrite | null): PropertyWrites {
  return withOptional(
    {
      transporte: title(transportName(draft)),
      tipo: { type: "select", select: { name: draft.kind } },
      destinos: { type: "relation", relation: [{ id: tripId }] },
    },
    {
      date: ["data", date],
      numbers: [
        ["custo", draft.cost],
        ["pago", draft.paid],
      ],
    },
  )
}

export function stayProps(draft: StayDraft, tripId: string, timeZone: string): PropertyWrites {
  return withOptional(
    {
      name: title(draft.name.trim()),
      destinos: { type: "relation", relation: [{ id: tripId }] },
    },
    {
      date: ["estadia", dateValue(draft.checkIn, "", draft.checkOut, "", timeZone)],
      numbers: [
        ["precoTotal", draft.price],
        ["pago", draft.paid],
      ],
    },
  )
}

export function placeProps(draft: PlaceDraft, tripId: string, timeZone: string): PropertyWrites {
  return withOptional(
    {
      name: title(draft.name.trim()),
      estado: { type: "select", select: { name: draft.confirmed ? "Confirmado" : "Ideia" } },
      destinos: { type: "relation", relation: [{ id: tripId }] },
      ...(draft.category ? { categoria: { type: "select", select: { name: draft.category } } } : {}),
    },
    { date: ["data", dateValue(draft.day, draft.time, "", "", timeZone)] },
  )
}

export function tripProps(draft: TripDraft, timeZone: string): PropertyWrites {
  return withOptional(
    { destino: title(draft.name.trim()) },
    {
      date: ["data", dateValue(draft.start, "", draft.end, "", timeZone)],
      numbers: [["pessoas", draft.people]],
    },
  )
}

export function wishProps(draft: WishDraft, timeZone: string): PropertyWrites {
  const props = withOptional(
    { destino: title(draft.name.trim()), estado: { type: "select", select: { name: "Ideia" } } },
    {
      date: ["data", dateValue(draft.start, "", draft.end, "", timeZone)],
      numbers: [
        ["pessoas", draft.people],
        ["voos", draft.flights],
        ["estadia", draft.stay],
      ],
    },
  )
  const notes = draft.notes.trim()
  if (notes) props.notas = { type: "rich_text", richText: [{ type: "text", text: { content: notes } }] }
  return props
}

function tripDraftError(draft: TripDraft): string | null {
  if (!draft.name.trim()) return "Falta o nome do destino."
  if (draft.end && !draft.start) return "Falta o primeiro dia."
  if (draft.end && draft.end < draft.start) return "O último dia tem de ser depois do primeiro."
  if (draft.people && !/^[1-9]\d?$/.test(draft.people.trim())) return "Escreve o número de pessoas, por exemplo 2."
  return null
}

const BAD_AMOUNT = "Escreve o valor só com números, por exemplo 125,50."

/** One sentence on what to fix, or null when the draft can be saved. */
export function draftError(entry: Draft): string | null {
  if (entry.kind === "transport") {
    const { day, time, backDay, backTime, cost, paid } = entry.draft
    if (!day) return "Falta o dia da partida."
    if (backDay && Boolean(time) !== Boolean(backTime)) {
      return "Põe a hora da ida e da volta, ou deixa as duas vazias."
    }
    if (backDay && (backDay < day || (backDay === day && backTime < time))) {
      return "A volta tem de ser depois da ida."
    }
    if ([cost, paid].some((text) => parseAmount(text) === "invalid")) return BAD_AMOUNT
    return null
  }
  if (entry.kind === "stay") {
    const { name, checkIn, checkOut, price, paid } = entry.draft
    if (!name.trim()) return "Falta o nome da estadia."
    if (!checkIn || !checkOut) return "Faltam os dias de check-in e check-out."
    if (checkOut <= checkIn) return "O check-out tem de ser depois do check-in."
    if ([price, paid].some((text) => parseAmount(text) === "invalid")) return BAD_AMOUNT
    return null
  }
  if (entry.kind === "trip") {
    if (entry.draft.name.trim() && !entry.draft.start) return "Faltam as datas da viagem."
    return tripDraftError(entry.draft)
  }
  if (entry.kind === "wish") {
    const { flights, stay } = entry.draft
    if ([flights, stay].some((text) => parseAmount(text) === "invalid")) return BAD_AMOUNT
    return tripDraftError(entry.draft)
  }
  if (!entry.draft.name.trim()) return "Falta o nome do local."
  if (entry.draft.time && !entry.draft.day) return "Escolhe o dia para poder ter hora."
  return null
}
