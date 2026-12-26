import type { NotionRichTextItem } from "@notionhq/custom-blocks"
import type { NotionPageData, NotionPagePropertyValue } from "@notionhq/custom-blocks/pages"
import { normId } from "./ids.ts"

export function text(segments: NotionRichTextItem[] | null | undefined): string {
  if (!segments?.length) return ""
  return segments
    .map((segment) => {
      if (segment.plainText !== undefined) return segment.plainText
      const value = segment.text
      return typeof value === "object" &&
        value !== null &&
        "content" in value &&
        typeof value.content === "string"
        ? value.content
        : ""
    })
    .join("")
    .trim()
}

export function prop(data: NotionPageData, key: string): NotionPagePropertyValue | null {
  return data.getPropertyByKey(key)
}

export function titleOf(data: NotionPageData, key: string): string {
  const value = prop(data, key)
  if (value?.type === "title" && !value.restricted) return text(value.title)
  const fallback = Object.values(data.getPropertiesByKey()).find(
    (entry) => entry?.type === "title" && !entry.restricted,
  )
  return fallback?.type === "title" ? text(fallback.title) : ""
}

export function selectOf(data: NotionPageData, key: string): string | null {
  const value = prop(data, key)
  if (value?.type === "select" && value.select?.name) return value.select.name
  if (value?.type === "status" && value.status?.name) return value.status.name
  return null
}

export function multiSelectOf(data: NotionPageData, key: string): string[] {
  const value = prop(data, key)
  return value?.type === "multi_select" ? (value.multiSelect ?? []).flatMap((option) => option.name ?? []) : []
}

export function dateRangeOf(
  data: NotionPageData,
  key: string,
): { start: string | null; end: string | null; timeZone: string | null } {
  const value = prop(data, key)
  if (value?.type === "date" && !value.restricted) {
    return { start: value.date?.start ?? null, end: value.date?.end ?? null, timeZone: value.date?.timeZone ?? null }
  }
  return { start: null, end: null, timeZone: null }
}

export function numberOf(data: NotionPageData, key: string): number | null {
  const value = prop(data, key)
  if (value?.type === "number" && !value.restricted) return value.number
  return null
}

export function checkboxOf(data: NotionPageData, key: string): boolean {
  const value = prop(data, key)
  return value?.type === "checkbox" && !value.restricted ? value.checkbox : false
}

export function placeOf(data: NotionPageData, key: string): string | null {
  const value = prop(data, key)
  if (value?.type !== "place" || value.restricted || !value.place) return null
  return value.place.address || value.place.name || null
}

export function coordsOf(
  data: NotionPageData,
  key: string,
): { lat: number; lon: number; address: string | null } | null {
  const value = prop(data, key)
  if (value?.type !== "place" || value.restricted || !value.place) return null
  if (!Number.isFinite(value.place.lat) || !Number.isFinite(value.place.lon)) return null
  return {
    lat: value.place.lat,
    lon: value.place.lon,
    address: value.place.address || value.place.name || null,
  }
}

export function richTextOf(data: NotionPageData, key: string): string | null {
  const value = prop(data, key)
  return value?.type === "rich_text" && !value.restricted ? text(value.richText) || null : null
}

export function imageOf(data: NotionPageData, key: string): string | null {
  const value = prop(data, key)
  if (value?.type !== "files" || value.restricted) return null
  for (const file of value.files) {
    if (file.type === "external" && file.external.url) return file.external.url
    if (file.type === "file" && file.file.url) return file.file.url
  }
  return null
}

/** The cover of the page itself, which is not a property. */
export function pageCoverOf(data: NotionPageData): string | null {
  const { cover } = data
  if (!cover) return null
  return (cover.type === "external" ? cover.external.url : cover.file.url) || null
}

export function relationOf(data: NotionPageData, key: string): string[] {
  const value = prop(data, key)
  if (value?.type !== "relation" || value.restricted) return []
  return value.relation.map((entry) => normId(entry.id))
}

export function pageIdOf(item: { page: { target: { pageId?: string } } }): string {
  const id = item.page.target.pageId
  return id ? normId(id) : ""
}
