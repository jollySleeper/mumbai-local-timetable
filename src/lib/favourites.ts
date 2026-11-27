import { useEffect, useState } from 'react'

// Favourite routes: a starred station -> direction-cluster route, e.g.
// Andheri -> CSMT / Churchgate (SOUTH). Stored in localStorage only.
// Note: train_seq is only stable within one timetable version (BUILD_SPEC
// §5.2), so favourites store station + direction, never train ids.

export interface FavRoute {
  stationName: string
  cluster: string
  slug: string
  label: string
}

const KEY = 'tt-fav-routes'
const EVT = 'tt-favs-changed'

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>

function defaultStorage(): StorageLike | null {
  try {
    return localStorage
  } catch {
    return null
  }
}

export function loadFavourites(storage: StorageLike | null = defaultStorage()): FavRoute[] {
  if (!storage) return []
  try {
    const raw = storage.getItem(KEY)
    const parsed = raw ? (JSON.parse(raw) as FavRoute[]) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function isFavourite(favs: FavRoute[], stationName: string, slug: string): boolean {
  return favs.some((f) => f.stationName === stationName && f.slug === slug)
}

export function toggleFavourite(
  route: FavRoute,
  storage: StorageLike | null = defaultStorage(),
): FavRoute[] {
  const current = loadFavourites(storage)
  const next = isFavourite(current, route.stationName, route.slug)
    ? current.filter((f) => !(f.stationName === route.stationName && f.slug === route.slug))
    : [...current, route]
  try {
    storage?.setItem(KEY, JSON.stringify(next))
    if (typeof window !== 'undefined' && storage === localStorage) {
      window.dispatchEvent(new Event(EVT))
    }
  } catch {
    /* storage unavailable */
  }
  return next
}

/** Reactive hook keeping favourites synced across shell badges and pages. */
export function useFavourites(): [FavRoute[], (route: FavRoute) => void] {
  const [favs, setFavs] = useState<FavRoute[]>(() => loadFavourites())

  useEffect(() => {
    const sync = () => setFavs(loadFavourites())
    window.addEventListener(EVT, sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener(EVT, sync)
      window.removeEventListener('storage', sync)
    }
  }, [])

  const toggle = (route: FavRoute) => {
    setFavs(toggleFavourite(route))
  }

  return [favs, toggle]
}
