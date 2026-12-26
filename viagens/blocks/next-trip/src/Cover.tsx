import { useContext, useLayoutEffect, useRef, useState } from "react"
import { isKeptUrl, photoKey, type Spot } from "../../../shared/cover.ts"
import { DarkContext } from "./dark.ts"
import { loadPicture, map, photo, readyPicture, whenNear, type Picture } from "./thumbs.ts"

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
  const dark = useContext(DarkContext)
  const [broken, setBroken] = useState<ReadonlySet<string>>(new Set())
  const url = sources.find((entry) => !broken.has(entry))
  const failed = (entry: string) => () => setBroken((prev) => new Set(prev).add(entry))
  const picture = url ? photo(url) : spot && !broken.has("map") ? map(spot, SIZES[size], dark) : null
  return (
    <span className={`cover ${size === "card" ? "card-cover" : size}${picture && !url ? " is-map" : ""}`} aria-hidden="true">
      {url && size === "hero" ? (
        <>
          {/* The copy made for a card, if there is one, until the whole photo arrives. */}
          <Drawn key={photoKey(url)} picture={{ ...photo(url), make: null }} onError={failed(url)} />
          {isKeptUrl(url) ? null : <img src={url} alt="" draggable={false} decoding="async" onError={failed(url)} />}
        </>
      ) : picture ? (
        // The full address of a kept photo comes later, and is a new try.
        <Drawn key={`${picture.key} ${picture.make !== null}`} picture={picture} onError={failed(url ?? "map")} />
      ) : null}
    </span>
  )
}

/** A picture at the size of a card, drawn from a small copy, so the original is not kept in memory. */
function Drawn({ picture, onError }: { picture: Picture; onError: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const latest = useRef({ picture, onError })
  latest.current = { picture, onError }
  useLayoutEffect(() => {
    const node = canvas.current
    if (!node) return
    const draw = (thumb: ImageBitmap) => {
      node.width = thumb.width
      node.height = thumb.height
      node.getContext("2d")?.drawImage(thumb, 0, 0)
    }
    const done = readyPicture(latest.current.picture)
    if (done) return draw(done)
    let gone = false
    const stop = whenNear(node, () => {
      // By the time it fails the photo may have a new address, which has not failed.
      const { picture, onError } = latest.current
      loadPicture(picture).then(
        (thumb) => {
          if (!gone && thumb) draw(thumb)
        },
        () => {
          if (!gone) onError()
        },
      )
    })
    return () => {
      gone = true
      stop()
    }
  }, [])
  return <canvas ref={canvas} />
}
