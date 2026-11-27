import { ArrowLeft, SlidersHorizontal, Star, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import DepartureRow, { type MergedBoardDeparture } from '../components/DepartureRow'
import { useJson } from '../hooks/useJson'
import {
  applyBoardFilters,
  dedupeDepartures,
  departingTrains,
  relativeFor,
  selectNext,
  type PatternFilter,
} from '../lib/board'
import { getDepartures, getMeta, getStations } from '../lib/data'
import { isFavourite, useFavourites, type FavRoute } from '../lib/favourites'
import { titleCase } from '../lib/format'
import {
  departureCluster,
  directionGroups,
  mergeStations,
  type DirectionGroup,
  type UnifiedStation,
} from '../lib/stations'
import { formatMinutes, nowMinutesIST } from '../lib/time'
import type { Departure } from '../lib/types'

type Bar = 'NEXT' | 'FAST' | 'SLOW' | 'AC' | 'ALL'

const BAR_LABELS: Record<Bar, { desk: string; mob: string }> = {
  NEXT: { desk: 'Next trains', mob: 'Next' },
  FAST: { desk: 'Fast', mob: 'Fast' },
  SLOW: { desk: 'Slow', mob: 'Slow' },
  AC: { desk: 'AC', mob: 'AC' },
  ALL: { desk: 'Full day', mob: 'All' },
}

interface BoardData {
  station: UnifiedStation
  groups: DirectionGroup[]
  activeGroup: DirectionGroup
  deps: (Departure & { lineCode: string; instanceIndex: number })[]
}

function LegacyRedirect() {
  const { line = '', stationIndex = '' } = useParams()
  const q = useJson(getStations)
  if (q.loading) return <main className="mx-auto max-w-[920px] px-4 py-6">Loading…</main>
  const lineInfo = q.data?.lines.find((l) => l.code === line)
  const st = lineInfo?.stations.find((s) => s.index === Number(stationIndex))
  if (!st) return <main className="mx-auto max-w-[920px] px-4 py-6">Station not found.</main>
  return <Navigate to={`/s/${encodeURIComponent(st.name)}`} replace />
}

export default function StationBoard() {
  const params = useParams()
  if (params.line) return <LegacyRedirect />
  return <UnifiedBoard />
}

function UnifiedBoard() {
  const { name = '', cluster: slug = '' } = useParams()
  const stationName = decodeURIComponent(name)
  const [now, setNow] = useState(() => nowMinutesIST())
  const [bar, setBar] = useState<Bar>('NEXT')
  const [startsHereOnly, setStartsHereOnly] = useState(false)
  const [originatingFrom, setOriginatingFrom] = useState('')
  const [terminatingAt, setTerminatingAt] = useState('')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [online, setOnline] = useState(() => navigator.onLine)
  const [favs, toggleFav] = useFavourites()
  const metaQ = useJson(getMeta)

  // Reset corridor-specific station filters when switching stations or corridors
  useEffect(() => {
    setStartsHereOnly(false)
    setOriginatingFrom('')
    setTerminatingAt('')
  }, [stationName, slug])

  const boardQ = useJson(async (): Promise<BoardData> => {
    const stations = await getStations()
    const station = mergeStations(stations.lines).find((s) => s.name === stationName)
    if (!station) throw new Error(`Unknown station ${stationName}`)
    const groups = directionGroups(station)
    const activeGroup = groups.find((g) => g.slug === slug)
    if (!activeGroup) throw new Error(`Unknown direction ${slug}`)
    const perInstance = await Promise.all(
      station.instances.map(async (inst) => {
        const file = await getDepartures(inst.lineCode, inst.stationIndex)
        return file.departures.map((d) => ({ ...d, lineCode: inst.lineCode, instanceIndex: inst.stationIndex }))
      }),
    )
    return { station, groups, activeGroup, deps: perInstance.flat() }
  }, [stationName, slug])

  useEffect(() => {
    const t = setInterval(() => setNow(nowMinutesIST()), 30_000)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [])

  const station = boardQ.data?.station
  useEffect(() => {
    if (!station) return
    try {
      localStorage.setItem(
        'tt-last-station',
        JSON.stringify({
          stationName: station.name,
          line: station.instances[0]?.lineCode ?? '',
          stationIndex: station.instances[0]?.stationIndex ?? 0,
          lineName: '',
        }),
      )
    } catch {
      /* ignore */
    }
  }, [station])

  const clusterDeps = useMemo(() => {
    if (!boardQ.data) return []
    const { station: st, deps, activeGroup } = boardQ.data
    const byLine = new Map(st.instances.map((i) => [i.lineCode, i]))
    return departingTrains(dedupeDepartures(deps), st.name).filter((d) => {
      const inst = byLine.get(d.lineCode)
      return inst ? departureCluster(inst, d.destinationIndex) === activeGroup.cluster : false
    })
  }, [boardQ.data])

  const origins = useMemo(() => [...new Set(clusterDeps.map((d) => d.origin))].sort(), [clusterDeps])
  const destinations = useMemo(() => [...new Set(clusterDeps.map((d) => d.destination))].sort(), [clusterDeps])
  const startsHereCount = useMemo(
    () => clusterDeps.filter((d) => d.origin === stationName).length,
    [clusterDeps, stationName],
  )

  const display: MergedBoardDeparture[] = useMemo(() => {
    const pattern: PatternFilter = bar === 'SLOW' || bar === 'FAST' || bar === 'AC' ? bar : 'ALL'
    const filtered = applyBoardFilters(clusterDeps, {
      startsAt: startsHereOnly ? stationName : undefined,
      originatingFrom: originatingFrom || undefined,
      terminatingAt: terminatingAt || undefined,
      pattern,
    })
    if (bar === 'ALL') {
      return [...filtered].sort((a, b) => a.minutes - b.minutes).map((d) => ({ ...d, tomorrow: false }))
    }
    return selectNext(filtered, now, 100)
  }, [clusterDeps, startsHereOnly, stationName, originatingFrom, terminatingAt, bar, now])

  const activeGroup = boardQ.data?.activeGroup
  const allGroups = boardQ.data?.groups ?? []
  const multiLineBoard = (activeGroup?.directions.length ?? 0) > 1

  const route: FavRoute | null = activeGroup
    ? { stationName, cluster: activeGroup.cluster, slug, label: activeGroup.label }
    : null
  const starred = route ? isFavourite(favs, route.stationName, route.slug) : false
  const activeFilterCount = (startsHereOnly ? 1 : 0) + (originatingFrom ? 1 : 0) + (terminatingAt ? 1 : 0)

  const filterFieldClass =
    'min-h-[44px] w-full rounded-2xl border border-zinc-900/12 bg-white/85 px-3 text-sm outline-none focus:border-[#d93a3e] dark:border-white/12 dark:bg-zinc-900/85'

  return (
    <main className="mx-auto w-full max-w-[920px] px-3.5 pt-3.5 sm:px-8 sm:pt-7">
      {/* Calm Header Panel */}
      <div className="nf-panel rounded-3xl px-4 pt-3.5 pb-0 sm:px-6 sm:pt-5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <Link
              to="/"
              className="inline-flex min-h-[32px] items-center gap-1.5 text-xs font-semibold text-zinc-600 hover:text-zinc-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d93a3e] sm:text-[13px] dark:text-zinc-300 dark:hover:text-white"
            >
              <ArrowLeft aria-hidden="true" className="h-4 w-4" />
              All stations
            </Link>
            <h1 className="truncate text-2xl font-extrabold tracking-tight sm:text-4xl">
              {titleCase(stationName)}
            </h1>
            <p className="mt-0.5 hidden text-[13px] text-zinc-600 sm:block dark:text-zinc-300">
              Scheduled 24h IST · <span className="font-mono tabular-nums">{formatMinutes(now)}</span>
              {metaQ.data && <span className="text-zinc-500 dark:text-zinc-400"> · Timetable {metaQ.data.version}</span>}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 pt-1">
            <button
              type="button"
              aria-label={starred ? 'Remove saved route' : 'Save this route'}
              aria-pressed={starred}
              onClick={() => route && toggleFav(route)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-zinc-900/10 bg-white/65 px-3 text-xs font-semibold text-zinc-700 hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d93a3e] dark:border-white/12 dark:bg-white/6 dark:text-zinc-200 dark:hover:bg-white/12"
            >
              <Star aria-hidden="true" className="h-4 w-4 text-[#f5a524]" fill={starred ? 'currentColor' : 'none'} />
              <span className="hidden sm:inline">{starred ? 'Saved' : 'Save'}</span>
            </button>

            <button
              type="button"
              aria-label="Filters: originating from and terminating at"
              aria-expanded={filtersOpen}
              onClick={() => setFiltersOpen((v) => !v)}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3 text-xs font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d93a3e] ${
                filtersOpen || activeFilterCount > 0
                  ? 'nf-glow-accent bg-[#d93a3e] text-white'
                  : 'border border-zinc-900/10 bg-white/65 text-zinc-700 hover:bg-white dark:border-white/12 dark:bg-white/6 dark:text-zinc-200 dark:hover:bg-white/12'
              }`}
            >
              <SlidersHorizontal aria-hidden="true" className="h-3.5 w-3.5" />
              <span>Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
            </button>
          </div>
        </div>

        {!online && (
          <p
            role="status"
            className="mt-3 rounded-2xl bg-[#f5a524]/20 px-3 py-2 text-xs font-medium text-amber-900 dark:text-amber-100"
          >
            Offline — showing saved timetable
          </p>
        )}

        {/* Collapsible Origin / Terminating Filter Drawer */}
        {filtersOpen && (
          <section
            aria-label="Board filters"
            className="mt-3.5 grid grid-cols-1 gap-3 rounded-2xl border border-zinc-900/8 bg-zinc-900/[0.03] p-3.5 sm:grid-cols-2 dark:border-white/8 dark:bg-white/[0.03]"
          >
            <div>
              <label htmlFor="originating-from" className="mb-1 block text-xs font-bold text-zinc-700 dark:text-zinc-200">
                Originating from
              </label>
              <select
                id="originating-from"
                value={originatingFrom}
                onChange={(e) => {
                  setOriginatingFrom(e.target.value)
                  if (e.target.value) setStartsHereOnly(false)
                }}
                className={filterFieldClass}
              >
                <option value="">Any origin station</option>
                {origins.map((o) => (
                  <option key={o} value={o}>
                    {titleCase(o)}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                Only trains starting their journey at this station.
              </p>
            </div>

            <div>
              <label htmlFor="terminating-at" className="mb-1 block text-xs font-bold text-zinc-700 dark:text-zinc-200">
                Terminating at
              </label>
              <select
                id="terminating-at"
                value={terminatingAt}
                onChange={(e) => setTerminatingAt(e.target.value)}
                className={filterFieldClass}
              >
                <option value="">Any final destination</option>
                {destinations.map((d) => (
                  <option key={d} value={d}>
                    {titleCase(d)}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                Only trains ending their run at this station.
              </p>
            </div>
          </section>
        )}

        {/* Active filter chips (always visible when any filter is set) */}
        {(startsHereOnly || originatingFrom || terminatingAt) && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {startsHereOnly && (
              <button
                type="button"
                onClick={() => setStartsHereOnly(false)}
                className="inline-flex min-h-[30px] items-center gap-1 rounded-full bg-emerald-700 px-3 text-xs font-semibold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d93a3e]"
              >
                <X aria-hidden="true" className="h-3.5 w-3.5" /> Starts at {titleCase(stationName)}
              </button>
            )}
            {originatingFrom && (
              <button
                type="button"
                onClick={() => setOriginatingFrom('')}
                className="inline-flex min-h-[30px] items-center gap-1 rounded-full bg-emerald-700 px-3 text-xs font-semibold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d93a3e]"
              >
                <X aria-hidden="true" className="h-3.5 w-3.5" /> Origin: {titleCase(originatingFrom)}
              </button>
            )}
            {terminatingAt && (
              <button
                type="button"
                onClick={() => setTerminatingAt('')}
                className="inline-flex min-h-[30px] items-center gap-1 rounded-full bg-emerald-700 px-3 text-xs font-semibold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d93a3e]"
              >
                <X aria-hidden="true" className="h-3.5 w-3.5" /> Ends: {titleCase(terminatingAt)}
              </button>
            )}
          </div>
        )}

        {/* Quiet 1-click Corridor Underline Tabs */}
        <nav
          aria-label="Corridor directions"
          className="no-scrollbar -mx-1 mt-2.5 flex gap-4 overflow-x-auto border-b border-zinc-900/8 px-1 sm:gap-6 dark:border-white/8"
        >
          {allGroups.length > 0 ? (
            allGroups.map((g) => {
              const isCurrent = g.slug === slug
              return (
                <Link
                  key={g.slug}
                  to={`/board/${encodeURIComponent(stationName)}/${g.slug}`}
                  aria-current={isCurrent ? 'page' : undefined}
                  className={`shrink-0 border-b-2 py-2.5 text-[13px] whitespace-nowrap transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d93a3e] sm:text-[13.5px] ${
                    isCurrent
                      ? 'border-[#d93a3e] font-bold text-zinc-950 dark:text-white'
                      : 'border-transparent font-medium text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
                  }`}
                >
                  Towards {g.label}
                </Link>
              )
            })
          ) : (
            <span className="border-b-2 border-[#d93a3e] py-2.5 text-[13px] font-bold">
              Towards {activeGroup?.label ?? '…'}
            </span>
          )}
        </nav>

        {/* Desktop Pattern Bar + Starts-Here Quick Toggle (Mobile gets the thumb-zone pill below!) */}
        <div className="hidden items-center justify-between gap-2 py-3 lg:flex">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Departure view">
            {(['NEXT', 'FAST', 'SLOW', 'AC', 'ALL'] as Bar[]).map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={bar === value}
                onClick={() => setBar(value)}
                className={`min-h-[36px] rounded-full px-3.5 text-xs font-bold focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d93a3e] ${
                  bar === value
                    ? 'nf-glow-accent bg-[#d93a3e] text-white'
                    : 'border border-zinc-900/10 bg-white/60 text-zinc-700 hover:bg-white dark:border-white/10 dark:bg-white/5 dark:text-zinc-200 dark:hover:bg-white/10'
                }`}
              >
                {BAR_LABELS[value].desk}
              </button>
            ))}
          </div>

          {startsHereCount > 0 && !startsHereOnly && (
            <button
              type="button"
              onClick={() => {
                setStartsHereOnly(true)
                setOriginatingFrom('')
              }}
              className="nf-pill-origin rounded-full px-3 py-1.5 text-xs font-bold hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d93a3e]"
            >
              Starts at {titleCase(stationName)} ({startsHereCount})
            </button>
          )}
        </div>

        {/* Compact mobile Starts-Here shortcut when available */}
        {startsHereCount > 0 && !startsHereOnly && (
          <div className="py-2 lg:hidden">
            <button
              type="button"
              onClick={() => {
                setStartsHereOnly(true)
                setOriginatingFrom('')
              }}
              className="nf-pill-origin rounded-full px-3 py-1 text-[11.5px] font-bold focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d93a3e]"
            >
              Filter: Starts at {titleCase(stationName)} ({startsHereCount})
            </button>
          </div>
        )}
      </div>

      {/* Departures List */}
      <section aria-label="Departures" className="nf-panel mt-3 overflow-hidden rounded-3xl sm:mt-4">
        {boardQ.loading && (
          <div aria-live="polite" className="space-y-2 p-4">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="h-14 animate-pulse rounded-2xl bg-zinc-900/8 dark:bg-white/8" />
            ))}
            <p className="sr-only">Loading departures…</p>
          </div>
        )}
        {boardQ.error && (
          <div role="alert" className="m-4 rounded-2xl border border-red-300 p-4 dark:border-red-800">
            <p>Couldn&apos;t load timetable — check connection.</p>
            <button
              type="button"
              onClick={boardQ.reload}
              className="mt-2 min-h-[40px] rounded-full bg-[#d93a3e] px-4 text-sm font-semibold text-white"
            >
              Retry
            </button>
          </div>
        )}
        {boardQ.data && display.length === 0 && (
          <div className="p-6 text-center text-sm text-zinc-600 dark:text-zinc-300">
            <p>No departures match these filters.</p>
            {(startsHereOnly || originatingFrom || terminatingAt || bar !== 'NEXT') && (
              <button
                type="button"
                onClick={() => {
                  setStartsHereOnly(false)
                  setOriginatingFrom('')
                  setTerminatingAt('')
                  setBar('NEXT')
                }}
                className="mt-3 min-h-[38px] rounded-full bg-[#d93a3e] px-4 text-xs font-semibold text-white"
              >
                Reset filters
              </button>
            )}
          </div>
        )}
        {boardQ.data && display.length > 0 && (
          <ul className="divide-y divide-zinc-900/6 dark:divide-white/7">
            {display.map((dep, i) => (
              <DepartureRow
                key={`${dep.trainId}-${dep.minutes}-${dep.tomorrow ? 't' : 'd'}-${i}`}
                dep={dep}
                stationName={stationName}
                multiLineBoard={multiLineBoard}
                relative={bar !== 'ALL' && i < 12 ? relativeFor(dep.minutes, now, dep.tomorrow) : ''}
                nextScheduled={bar !== 'ALL' && i === 0}
              />
            ))}
          </ul>
        )}
      </section>

      <p className="px-1 pt-3 pb-2 text-xs text-zinc-500 dark:text-zinc-400">
        Next shows upcoming scheduled departures from now; trains terminating at {titleCase(stationName)} are arrivals and are hidden.
      </p>

      {/* Mobile Thumb-Zone Floating Filter Pill (pinned comfortably above the bottom nav) */}
      <div
        role="group"
        aria-label="Mobile departure filter"
        className="sticky bottom-[calc(64px+env(safe-area-inset-bottom))] z-30 mt-2 lg:hidden"
      >
        <div className="nf-elevated grid grid-cols-5 rounded-full p-1">
          {(['NEXT', 'FAST', 'SLOW', 'AC', 'ALL'] as Bar[]).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={bar === value}
              onClick={() => setBar(value)}
              className={`min-h-[38px] rounded-full text-xs font-bold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d93a3e] ${
                bar === value
                  ? 'nf-glow-accent bg-[#d93a3e] text-white'
                  : 'text-zinc-600 dark:text-zinc-300'
              }`}
            >
              {BAR_LABELS[value].mob}
            </button>
          ))}
        </div>
      </div>
    </main>
  )
}
