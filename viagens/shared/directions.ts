/** Google Maps from wherever the reader is. Null when there is nowhere to point it at. */
export function directionsUrl(to: { lat?: number | null; lon?: number | null; address: string | null }): string | null {
  const target = to.lat != null && to.lon != null ? `${to.lat},${to.lon}` : (to.address ?? "").trim()
  return target ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(target)}` : null
}
