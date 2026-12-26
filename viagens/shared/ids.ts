/** Page ids arrive with and without dashes. Compare them in one form. */
export function normId(id: string): string {
  return id.replace(/-/g, "").toLowerCase()
}

/** Pull a 32-char page id out of a Notion URL or raw id. */
export function idFromUrl(url: string | null | undefined): string | null {
  if (!url) return null
  const dashed = url.match(
    /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i,
  )
  if (dashed) return normId(dashed[0])
  const bare = url.match(/[0-9a-f]{32}/i)
  return bare ? normId(bare[0]) : null
}

/** The id with its dashes, the way Notion writes it. Filters and relations want this form. */
export function dashedId(id: string): string {
  return normId(id).replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5")
}
