import { isKeptUrl, photoKey, tilesAround, type Spot } from "../../../shared/cover.ts"
import { keepPhoto, keptPhoto } from "./kept.ts"

/**
 * Small copies of the photos. They come from Notion as they were uploaded, often several thousand pixels
 * wide, and a page with dozens of those is slow to draw and to scroll. Each one is read once, reduced, and
 * kept, so changing view or getting new rows does not read it again.
 */
const WIDTH = 480
const KEEP = 240
const AT_ONCE = 8

const ready = new Map<string, ImageBitmap>()
const pending = new Map<string, Promise<ImageBitmap>>()
const waiting: Array<() => void> = []
let running = 0
let drawing: Promise<unknown> = Promise.resolve()

/** A small picture: how to know it again, and how to make it. Without a way to make it, only a kept copy will do. */
export type Picture = { key: string; make: (() => Promise<ImageBitmap>) | null; keep?: boolean }

export function photo(url: string): Picture {
  return { key: photoKey(url), make: isKeptUrl(url) ? null : () => reduce(url), keep: true }
}

export type MapSize = { zoom: number; width: number; height: number }

/** The map around a spot as one picture, colours included: a filter on every tile of every card is slow to scroll. */
export function map(spot: Spot, { zoom, width, height }: MapSize, dark: boolean): Picture {
  return {
    key: ["map", dark, zoom, width, spot.lat, spot.lon].join(),
    make: async () => {
      const tiles = await Promise.all(
        tilesAround(spot, zoom, width, height).map(async (tile) => {
          const image = new Image()
          image.src = tile.url
          await image.decode().catch(() => {})
          return { ...tile, image }
        }),
      )
      if (!tiles.some(({ image }) => image.naturalWidth)) throw new Error("No tile arrived")
      const canvas = document.createElement("canvas")
      canvas.width = width
      canvas.height = height
      const context = canvas.getContext("2d")!
      context.filter = dark ? "grayscale(1) invert(1) contrast(0.88)" : "saturate(0.6)"
      for (const { image, left, top } of tiles) {
        if (image.naturalWidth) context.drawImage(image, Math.round(width / 2 + left), Math.round(height / 2 + top))
      }
      return createImageBitmap(canvas)
    },
  }
}

export function readyPicture({ key }: Picture): ImageBitmap | null {
  return ready.get(key) ?? null
}

/** Null when there is no copy and no way to make one yet. */
export async function loadPicture({ key, make, keep }: Picture): Promise<ImageBitmap | null> {
  const done = ready.get(key)
  if (done) return done
  const kept = keep ? await keptPhoto(key) : null
  if (kept) return remember(key, kept)
  if (!make) return null
  const started = pending.get(key)
  if (started) return started
  const work = inTurn(make)
    .then((thumb) => {
      if (keep) void keepPhoto(key, thumb)
      return remember(key, thumb)
    })
    .finally(() => pending.delete(key))
  pending.set(key, work)
  return work
}

function remember(key: string, thumb: ImageBitmap): ImageBitmap {
  ready.set(key, thumb)
  if (ready.size > KEEP) ready.delete(ready.keys().next().value!)
  return thumb
}

async function inTurn<T>(task: () => Promise<T>): Promise<T> {
  if (running >= AT_ONCE) await new Promise<void>((resolve) => waiting.push(resolve))
  else running += 1
  try {
    return await task()
  } finally {
    const next = waiting.shift()
    if (next) next()
    else running -= 1
  }
}

/** Hosts that do not let the page read their files, only show them. */
const showOnly = new Set<string>()

async function reduce(url: string): Promise<ImageBitmap> {
  return (await reduceAside(url)) ?? reduceHere(url)
}

/** Reads the file and reduces it away from the page, which never stops. Null when the host does not allow it. */
async function reduceAside(url: string): Promise<ImageBitmap | null> {
  if (!url.startsWith("http")) return null
  const { origin } = new URL(url)
  if (showOnly.has(origin)) return null
  let file: Blob
  try {
    const response = await fetch(url, { credentials: "omit" })
    if (!response.ok) return null
    file = await response.blob()
  } catch {
    showOnly.add(origin)
    return null
  }
  return createImageBitmap(file, { resizeWidth: WIDTH, resizeQuality: "medium" }).catch(() => null)
}

/** Reducing here holds the page for a moment, so it goes one photo at a time, and not while the reader scrolls. */
async function reduceHere(url: string): Promise<ImageBitmap> {
  const image = new Image()
  image.src = url
  await image.decode()
  const scale = Math.min(1, WIDTH / image.naturalWidth)
  const turn = drawing.then(still).then(() =>
    createImageBitmap(image, {
      resizeWidth: Math.max(1, Math.round(image.naturalWidth * scale)),
      resizeHeight: Math.max(1, Math.round(image.naturalHeight * scale)),
      resizeQuality: "medium",
    }),
  )
  drawing = turn.catch(() => {})
  return turn
}

const STILL_MS = 150
let moved = -STILL_MS
for (const type of ["wheel", "scroll", "touchmove"]) {
  window.addEventListener(type, () => (moved = performance.now()), { capture: true, passive: true })
}

async function still(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 16))
  while (performance.now() - moved < STILL_MS) await new Promise((resolve) => setTimeout(resolve, STILL_MS))
}

const callbacks = new WeakMap<Element, () => void>()
let observer: IntersectionObserver | null = null

/** Runs once, when the element is on screen or about to be. Returns the way to stop waiting. */
export function whenNear(element: Element, run: () => void): () => void {
  observer ??= new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        observer!.unobserve(entry.target)
        callbacks.get(entry.target)?.()
        callbacks.delete(entry.target)
      }
    },
    { rootMargin: "400px" },
  )
  callbacks.set(element, run)
  observer.observe(element)
  return () => {
    observer!.unobserve(element)
    callbacks.delete(element)
  }
}
