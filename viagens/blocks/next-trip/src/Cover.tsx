import { useState } from "react"
import { tilesAround, type Spot } from "../../../shared/cover.ts"

const SIZES = {
  hero: { zoom: 11, width: 1240, height: 400 },
  card: { zoom: 10, width: 520, height: 400 },
  place: { zoom: 15, width: 320, height: 220 },
  thumb: { zoom: 9, width: 72, height: 72 },
}

/** The photo of a trip. Without one that loads, the map of where it is; without that, a plain panel. */
export function Cover({
  sources,
  spot,
  size,
}: {
  sources: string[]
  spot: Spot | null
  size: keyof typeof SIZES
}) {
  const [broken, setBroken] = useState<ReadonlySet<string>>(new Set())
  const photo = sources.find((url) => !broken.has(url))
  const { zoom, width, height } = SIZES[size]
  return (
    <span className={`cover ${size === "card" ? "card-cover" : size}`} aria-hidden="true">
      {photo ? (
        <img
          key={photo}
          src={photo}
          alt=""
          draggable={false}
          loading={size === "hero" ? "eager" : "lazy"}
          onError={() => setBroken((prev) => new Set(prev).add(photo))}
        />
      ) : spot ? (
        tilesAround(spot, zoom, width, height).map((tile) => (
          <img
            key={tile.url}
            className="tile"
            src={tile.url}
            alt=""
            draggable={false}
            loading="lazy"
            style={{ left: `calc(50% + ${tile.left}px)`, top: `calc(50% + ${tile.top}px)` }}
            onError={(event) => {
              event.currentTarget.style.visibility = "hidden"
            }}
          />
        ))
      ) : null}
    </span>
  )
}
