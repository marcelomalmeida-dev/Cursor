import { useEffect, useMemo, useRef, useState } from "react"
import {
  boundsOf,
  clusterPins,
  fitView,
  focusPlaces,
  placeLabels,
  project,
  unproject,
  type MapPlace,
} from "./placesMap.ts"

type Props = {
  places: MapPlace[]
  selectedId: string | null
  onSelect: (id: string) => void
  /** Off when the map sits inside a page that has to scroll. */
  wheelZoom?: boolean
  /** Where to look when there are no pins yet. */
  fallback?: { lat: number; lon: number } | null
  /** Closest zoom used when fitting the pins on its own. */
  maxFitZoom?: number
  /** Writes the name next to each pin, and fits all of them in the first view. For a few pins far apart. */
  named?: boolean
}

type View = { zoom: number; lat: number; lon: number }

export function MapView({
  places,
  selectedId,
  onSelect,
  wheelZoom = true,
  fallback = null,
  maxFitZoom = 16,
  named = false,
}: Props) {
  const fallbackLat = fallback?.lat ?? null
  const fallbackLon = fallback?.lon ?? null
  const frame = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ width: 800, height: 460 })
  const [view, setView] = useState<View>({ zoom: 5, lat: 54.5, lon: -3.2 })
  const drag = useRef<{ x: number; y: number; lat: number; lon: number } | null>(null)
  const pinned = useMemo(
    () =>
      places.filter(
        (place): place is MapPlace & { lat: number; lon: number } =>
          place.lat !== null && place.lon !== null,
      ),
    [places],
  )

  useEffect(() => {
    const node = frame.current
    if (!node) return
    const update = () => setSize({ width: node.clientWidth, height: node.clientHeight })
    update()
    const observer = new ResizeObserver(update)
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  // Refit when the pins move, not every time the list is rebuilt around the reader.
  const spots = pinned.map((place) => `${place.lat},${place.lon}`).join(" ")
  const latest = useRef(pinned)
  latest.current = pinned

  useEffect(() => {
    if (selectedId) return
    const bounds = boundsOf(named ? latest.current : focusPlaces(latest.current))
    if (!bounds) {
      if (fallbackLat !== null && fallbackLon !== null) {
        setView({ zoom: 11, lat: fallbackLat, lon: fallbackLon })
      }
      return
    }
    if (size.width < 40) return
    const fit = named ? fitView(bounds, size.width, size.height, 28, 0.25) : fitView(bounds, size.width, size.height)
    setView({ ...fit, zoom: Math.min(fit.zoom, maxFitZoom) })
  }, [spots, selectedId, size.width, size.height, fallbackLat, fallbackLon, maxFitZoom, named])

  useEffect(() => {
    if (!selectedId) return
    const place = pinned.find((entry) => entry.id === selectedId)
    if (!place) return
    setView((current) => ({
      zoom: Math.max(current.zoom, 12),
      lat: place.lat,
      lon: place.lon,
    }))
  }, [selectedId, pinned])

  const center = project(view.lat, view.lon, view.zoom)
  const origin = { x: center.x - size.width / 2, y: center.y - size.height / 2 }
  const pins = clusterPins(pinned, view.zoom, named ? 20 : undefined)
  const labels = pins.map((pin) => pin.places[0]!.name + (pin.places.length > 1 ? ` +${pin.places.length - 1}` : ""))
  const sides = named
    ? placeLabels(pins.map((pin, index) => ({ x: pin.x - origin.x, y: pin.y - origin.y, name: labels[index]! })), size.width)
    : []
  const tiles = useMemo(() => {
    const z = Math.round(view.zoom)
    const scale = 2 ** (view.zoom - z)
    const tileSize = 256 * scale
    const minX = Math.floor(origin.x / tileSize)
    const maxX = Math.floor((origin.x + size.width) / tileSize)
    const minY = Math.floor(origin.y / tileSize)
    const maxY = Math.floor((origin.y + size.height) / tileSize)
    const limit = 2 ** z
    const list: Array<{ key: string; left: number; top: number; size: number; url: string }> = []
    for (let x = minX; x <= maxX; x += 1) {
      for (let y = minY; y <= maxY; y += 1) {
        if (y < 0 || y >= limit) continue
        const wrapped = ((x % limit) + limit) % limit
        list.push({
          key: `${z}-${x}-${y}`,
          left: x * tileSize - origin.x,
          top: y * tileSize - origin.y,
          size: tileSize,
          url: `https://tile.openstreetmap.org/${z}/${wrapped}/${y}.png`,
        })
      }
    }
    return list
  }, [origin.x, origin.y, size.height, size.width, view.zoom])

  function zoomBy(delta: number) {
    setView((current) => ({
      ...current,
      zoom: Math.min(16, Math.max(3, current.zoom + delta)),
    }))
  }

  return (
    <div
      ref={frame}
      className="map"
      onPointerDown={(event) => {
        if ((event.target as HTMLElement).closest("button")) return
        drag.current = { x: event.clientX, y: event.clientY, lat: view.lat, lon: view.lon }
        event.currentTarget.setPointerCapture(event.pointerId)
      }}
      onPointerMove={(event) => {
        if (!drag.current) return
        const start = project(drag.current.lat, drag.current.lon, view.zoom)
        const next = unproject(
          start.x - (event.clientX - drag.current.x),
          start.y - (event.clientY - drag.current.y),
          view.zoom,
        )
        setView((current) => ({ ...current, lat: next.lat, lon: next.lon }))
      }}
      onPointerUp={() => {
        drag.current = null
      }}
      onPointerCancel={() => {
        drag.current = null
      }}
      onWheel={(event) => {
        if (!wheelZoom) return
        event.preventDefault()
        zoomBy(event.deltaY > 0 ? -0.5 : 0.5)
      }}
    >
      {tiles.map((tile) => (
        <img
          key={tile.key}
          className="tile"
          alt=""
          draggable={false}
          onError={(event) => {
            event.currentTarget.style.visibility = "hidden"
          }}
          src={tile.url}
          style={{ left: tile.left, top: tile.top, width: tile.size, height: tile.size }}
        />
      ))}
      {pins.map((pin, index) => {
        const left = pin.x - origin.x
        const top = pin.y - origin.y
        const first = pin.places[0]!
        // Two trips to the same city never come apart, so the pin opens the first one.
        const together = named && pin.places.every((place) => place.lat === first.lat && place.lon === first.lon)
        const only = pin.places.length === 1 || together ? first : null
        const selected = pin.places.some((place) => place.id === selectedId)
        const visited = pin.places.every((place) => place.visited)
        return (
          <button
            key={pin.id}
            type="button"
            className={`pin${selected ? " selected" : ""}${visited ? " visited" : ""}${only || named ? "" : " cluster"}${named ? " named" : ""}`}
            style={{ left, top }}
            aria-label={only ? only.name : named ? pin.places.map((place) => place.name).join(", ") : `${pin.places.length} locais`}
            aria-pressed={selected}
            onClick={() => {
              if (!only) {
                setView((current) => ({
                  zoom: Math.min(16, current.zoom + 2),
                  lat: first.lat!,
                  lon: first.lon!,
                }))
                return
              }
              onSelect(only.id)
            }}
          >
            {only || named ? <span className="pin-dot" /> : pin.places.length}
            {named ? <span className={`pin-name ${sides[index] ?? "right tight"}`}>{labels[index]}</span> : null}
          </button>
        )
      })}
      <div className="map-zoom">
        <button type="button" onClick={() => zoomBy(1)} aria-label="Aproximar">
          +
        </button>
        <button type="button" onClick={() => zoomBy(-1)} aria-label="Afastar">
          −
        </button>
      </div>
      <p className="map-credit">© OpenStreetMap</p>
    </div>
  )
}
