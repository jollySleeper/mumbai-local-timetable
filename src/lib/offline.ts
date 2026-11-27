import { getStations } from './data'

// Offline pack: put every departure board into the cache the service worker
// reads from ('timetable-data', NetworkFirst), so boards load with no signal.
// Train pages are not included; they are cached as they are opened.

const DATA_CACHE = 'timetable-data'
const INDEX_CACHE = 'timetable-index'
const CONCURRENCY = 6
const base = import.meta.env.BASE_URL

function dataUrl(path: string): string {
  return new URL(`${base}data/${path}`, window.location.origin).href
}

async function boardUrls(): Promise<string[]> {
  const { lines } = await getStations()
  return lines.flatMap((l) => l.stations.map((s) => dataUrl(`departures/${l.code}/${s.index}.json`)))
}

export function offlineSupported(): boolean {
  return typeof window !== 'undefined' && 'caches' in window
}

export interface OfflineStatus {
  saved: number
  total: number
}

/** How many of this site's departure boards are already in the offline cache. */
export async function getOfflineStatus(): Promise<OfflineStatus> {
  const urls = await boardUrls()
  const cache = await caches.open(DATA_CACHE)
  const cached = new Set((await cache.keys()).map((r) => r.url))
  return { saved: urls.filter((u) => cached.has(u)).length, total: urls.length }
}

/**
 * Download every board not yet cached. Resumable: boards saved before an
 * interruption are skipped on the next run.
 */
export async function downloadOfflinePack(
  onProgress: (status: OfflineStatus) => void,
  signal?: AbortSignal,
): Promise<OfflineStatus> {
  void navigator.storage?.persist?.().catch(() => false)

  const indexCache = await caches.open(INDEX_CACHE)
  for (const path of ['stations.json', 'meta.json', 'train-index.json']) {
    const res = await fetch(dataUrl(path), { signal })
    if (!res.ok) throw new Error(`Failed to save ${path}: ${res.status}`)
    await indexCache.put(dataUrl(path), res)
  }

  const urls = await boardUrls()
  const cache = await caches.open(DATA_CACHE)
  const cached = new Set((await cache.keys()).map((r) => r.url))
  const todo = urls.filter((u) => !cached.has(u))
  let saved = urls.length - todo.length
  onProgress({ saved, total: urls.length })

  let next = 0
  const worker = async () => {
    while (next < todo.length) {
      const url = todo[next++]
      const res = await fetch(url, { signal })
      if (!res.ok) throw new Error(`Failed to save a board: ${res.status}`)
      await cache.put(url, res)
      saved++
      onProgress({ saved, total: urls.length })
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, todo.length) }, worker))
  return { saved, total: urls.length }
}
