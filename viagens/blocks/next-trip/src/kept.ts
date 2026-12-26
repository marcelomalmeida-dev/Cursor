import { packLastGood, unpackLastGood } from "../../../shared/signal.ts"

/**
 * The last rows read, kept in this browser, so the block opens on them while Notion answers.
 * Change the number when the shape of a row changes.
 */
const ROWS = "viagens:rows:1"
const SAVE_AFTER_MS = 1000

export function restoreRows(): void {
  try {
    unpackLastGood(localStorage.getItem(ROWS))
  } catch {
    // The browser does not let the block keep anything. It opens as if for the first time.
  }
}

let timer: number | undefined

/** Waits for the rows to settle, so a burst of answers is written once. */
export function saveRows(): void {
  window.clearTimeout(timer)
  timer = window.setTimeout(() => {
    try {
      localStorage.setItem(ROWS, packLastGood())
    } catch {
      // No room, or not allowed.
    }
  }, SAVE_AFTER_MS)
}

const PHOTOS = "viagens-photos-1"
const KEEP_PHOTOS = 500

const photos: Promise<Cache | null> = openPhotos()

async function openPhotos(): Promise<Cache | null> {
  try {
    const cache = await caches.open(PHOTOS)
    const all = await cache.keys()
    // The oldest come first.
    for (const old of all.slice(0, Math.max(0, all.length - KEEP_PHOTOS))) void cache.delete(old)
    return cache
  } catch {
    return null
  }
}

const address = (key: string) => `/photo/${encodeURIComponent(key)}`

/** The small copy of a photo made on another visit. */
export async function keptPhoto(key: string): Promise<ImageBitmap | null> {
  try {
    const hit = await (await photos)?.match(address(key))
    return hit ? await createImageBitmap(await hit.blob()) : null
  } catch {
    return null
  }
}

export async function keepPhoto(key: string, thumb: ImageBitmap): Promise<void> {
  try {
    const cache = await photos
    if (!cache) return
    const canvas = document.createElement("canvas")
    canvas.width = thumb.width
    canvas.height = thumb.height
    canvas.getContext("2d")!.drawImage(thumb, 0, 0)
    // Fails for a photo whose host only lets the page show it.
    const file = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.8))
    if (file) await cache.put(address(key), new Response(file))
  } catch {
    // Read again next time.
  }
}
