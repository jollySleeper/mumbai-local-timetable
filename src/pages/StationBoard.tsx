import { ArrowLeft, CalendarClock, CircleArrowRight, Info, SlidersHorizontal, Snowflake, Star, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import DepartureRow, { type MergedBoardDeparture } from '../components/DepartureRow'
import { SourcePill } from '../components/LiveStatus'
import { FastIcon, SlowIcon } from '../components/PatternIcons'
import { useJson } from '../hooks/useJson'
import { applyBoardFilters, countdownFor, selectNext, type PatternFilter } from '../lib/board'
import { getMeta, getStationBoard, getStations, type StationBoardData } from '../lib/data'
import { isFavourite, useFavourites, type FavRoute } from '../lib/favourites'
import { titleCase } from '../lib/format'
import { isLiveTrackable, untrackedMode } from '../lib/live'
import { useNavHidden } from '../lib/navVisibility'
import { departureService, weekdayIST } from '../lib/service'
import { mergeStations, type DirectionGroup, type UnifiedStation } from '../lib/stations'
import { formatMinutes, nowMinutesIST } from '../lib/time'

type Bar = 'NEXT' | 'FAST' | 'SLOW' | 'AC' | 'ALL'

const BAR_LABELS: Record<Bar, { desk: string; mob: string }> = {
  NEXT: { desk: 'Next trains', mob: 'Next' },
  FAST: { desk: 'Fast', mob: 'Fast' },
  SLOW: { desk: 'Slow', mob: 'Slow' },
  AC: { desk: 'AC', mob: 'AC' },
  ALL: { desk: 'Full day', mob: 'All' },
}

const RAIL_BARS: Bar[] = ['NEXT', 'FAST', 'SLOW', 'AC', 'ALL']
// Metro has no fast, slow or AC services to tell apart.
const METRO_BARS: Bar[] = ['NEXT', 'ALL']

const BAR_ICON = 'h-[15px] w-[15px] shrink-0'

function BarIcon({ bar }: { bar: Bar }) {
  switch (bar) {
    case 'NEXT':
      return <CircleArrowRight aria-hidden="true" className={BAR_ICON} strokeWidth={2.25} />
    case 'FAST':
      return <FastIcon className={`${BAR_ICON} text-[#c2410c] dark:text-[#fb923c]`} />
    case 'SLOW':
      return <SlowIcon className={BAR_ICON} />
    case 'AC':
      return <Snowflake aria-hidden="true" className={`${BAR_ICON} text-[#0e7490] dark:text-[#22d3ee]`} strokeWidth={2.25} />
    case 'ALL':
      return <CalendarClock aria-hidden="true" className={BAR_ICON} strokeWidth={2.25} />
  }
}

const FILTER_HINT_KEY = 'tt-filter-hint-seen'

function readFilterHintSeen() {
  try {
    return localStorage.getItem(FILTER_HINT_KEY) === '1'
  } catch {
    return true
  }
}

interface BoardData extends StationBoardData {
  station: UnifiedStation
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

function BoardTabs({
  groups,
  slug,
  stationName,
  compact = false,
}: {
  groups: DirectionGroup[]
  slug: string
  stationName: string
  compact?: boolean
}) {
  const navRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const nav = navRef.current
    const current = nav?.querySelector<HTMLElement>('[aria-current="page"]')
    if (nav && current) nav.scrollLeft = Math.max(0, current.offsetLeft - nav.offsetLeft - 12)
  }, [slug, groups.length])

  return (
    <nav
      ref={navRef}
      aria-label="Directions"
      className={`no-scrollbar -mx-1 flex gap-4 overflow-x-auto px-1 sm:gap-6 ${
        compact ? 'mt-1' : 'mt-3 border-b border-zinc-900/8 dark:border-white/8'
      }`}
    >
      {groups.map((g) => {
        const isCurrent = g.slug === slug
        return (
          <Link
            key={g.slug}
            to={`/board/${encodeURIComponent(stationName)}/${g.slug}`}
            replace
            aria-current={isCurrent ? 'page' : undefined}
            aria-label={g.title}
            className={`shrink-0 border-b-2 text-[13px] whitespace-nowrap transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d93a3e] sm:text-[13.5px] ${
              compact ? 'py-2' : 'py-2.5'
            } ${
              isCurrent
                ? 'border-[#d93a3e] font-bold text-zinc-950 dark:text-white'
                : 'border-transparent font-medium text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
            }`}
          >
            {g.metroOnly ? (
              g.title
            ) : (
              <>
                <span className="hidden lg:inline">Towards </span>
                {g.label}
              </>
            )}
          </Link>
        )
      })}
    </nav>
  )
}

function UnifiedBoard() {
  const { name = '', cluster: slug = '' } = useParams()
  const stationName = decodeURIComponent(name)
  const [now, setNow] = useState(() => nowMinutesIST())
  const [bar, setBar] = useState<Bar>('NEXT')
  const [originatingFrom, setOriginatingFrom] = useState('')
  const [terminatingAt, setTerminatingAt] = useState('')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [online, setOnline] = useState(() => navigator.onLine)
  const [pinned, setPinned] = useState(false)
  // Held in state so the observer follows the header if it remounts (e.g. after a redirect).
  const [headerEl, setHeaderEl] = useState<HTMLDivElement | null>(null)
  const [hintSeen, setHintSeen] = useState(readFilterHintSeen)
  const navHidden = useNavHidden()
  const [favs, toggleFav] = useFavourites()
  const metaQ = useJson(getMeta)

  // Reset corridor-specific station filters when switching stations or corridors
  useEffect(() => {
    setOriginatingFrom('')
    setTerminatingAt('')
  }, [stationName, slug])

  const boardQ = useJson(async (): Promise<BoardData> => {
    const stations = await getStations()
    const station = mergeStations(stations.lines).find((s) => s.name === stationName)
    if (!station) throw new Error(`Unknown station ${stationName}`)
    return { station, ...(await getStationBoard(station)) }
  }, [stationName])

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

  // Pin a compact header once the full one has scrolled out of view.
  useEffect(() => {
    if (!headerEl) return
    const io = new IntersectionObserver(
      ([entry]) => setPinned(!entry.isIntersecting && entry.boundingClientRect.top < 0),
      { rootMargin: '-40px 0px 0px 0px' },
    )
    io.observe(headerEl)
    return () => io.disconnect()
  }, [headerEl])

  const data = boardQ.data?.station.name === stationName ? boardQ.data : null
  const station = data?.station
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

  const allGroups = useMemo(() => data?.groups ?? [], [data])
  const activeGroup = allGroups.find((g) => g.slug === slug)
  const metroOnly = activeGroup?.metroOnly ?? false
  const untracked = activeGroup ? untrackedMode(activeGroup.lineCodes) : null
  const bars = metroOnly ? METRO_BARS : RAIL_BARS
  const activeBar: Bar = bars.includes(bar) ? bar : 'NEXT'

  const clusterDeps = useMemo(() => activeGroup?.departures ?? [], [activeGroup])
  const origins = useMemo(() => [...new Set(clusterDeps.map((d) => d.origin))].sort(), [clusterDeps])
  const destinations = useMemo(() => [...new Set(clusterDeps.map((d) => d.destination))].sort(), [clusterDeps])

  const today = weekdayIST()
  const display: MergedBoardDeparture[] = useMemo(() => {
    const pattern: PatternFilter = activeBar === 'SLOW' || activeBar === 'FAST' || activeBar === 'AC' ? activeBar : 'ALL'
    const filtered = applyBoardFilters(clusterDeps, {
      originatingFrom: originatingFrom || undefined,
      terminatingAt: terminatingAt || undefined,
      pattern,
    })
    if (activeBar === 'ALL') {
      return [...filtered].sort((a, b) => a.minutes - b.minutes).map((d) => ({ ...d, tomorrow: false }))
    }
    return selectNext(filtered, now, 100)
  }, [clusterDeps, originatingFrom, terminatingAt, activeBar, now])

  const rows = useMemo(() => {
    const out = display.map((dep) => ({ dep, service: departureService(dep, today) }))
    // An AC rake running as an ordinary train that day isn't an AC train to the rider.
    return activeBar === 'AC' ? out.filter((r) => r.service.ac) : out
  }, [display, today, activeBar])
  const firstRunning = activeBar === 'ALL' ? -1 : rows.findIndex((r) => r.service.runs)
  // Countdowns go on the first few trains that actually run, not on dimmed rows.
  let runningRow = 0
  const countdowns = rows.map(({ dep, service }) =>
    activeBar !== 'ALL' && service.runs ? countdownFor(runningRow++, dep.minutes, now, dep.tomorrow) : '',
  )

  if (data && !activeGroup && allGroups.length > 0) {
    return <Navigate to={`/board/${encodeURIComponent(stationName)}/${allGroups[0].slug}`} replace />
  }

  const multiLineBoard = (activeGroup?.lineCodes.length ?? 0) > 1
  const route: FavRoute | null = activeGroup
    ? { stationName, cluster: activeGroup.cluster, slug, label: activeGroup.label }
    : null
  const starred = route ? isFavourite(favs, route.stationName, route.slug) : false
  const activeFilterCount = (originatingFrom ? 1 : 0) + (terminatingAt ? 1 : 0)
  const showFilters = !metroOnly

  const filterFieldClass =
    'min-h-[44px] w-full rounded-2xl border border-zinc-900/12 bg-white/85 px-3 text-sm outline-none focus:border-[#d93a3e] dark:border-white/12 dark:bg-zinc-900/85'
  const roundButton =
    'inline-flex items-center gap-1.5 rounded-full text-xs font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d93a3e]'
  const quietButton =
    'border border-zinc-900/10 bg-white/65 text-zinc-700 hover:bg-white dark:border-white/12 dark:bg-white/6 dark:text-zinc-200 dark:hover:bg-white/12'
  const accentButton = 'nf-selected'

  const dismissFilterHint = () => {
    setHintSeen(true)
    try {
      localStorage.setItem(FILTER_HINT_KEY, '1')
    } catch {
      /* ignore */
    }
  }

  const starButton = (compact: boolean) => (
    <button
      type="button"
      aria-label={starred ? 'Remove saved route' : 'Save this route'}
      aria-pressed={starred}
      onClick={() => route && toggleFav(route)}
      className={`${roundButton} ${quietButton} ${compact ? 'min-h-[32px] px-2.5' : 'min-h-[38px] px-3'}`}
    >
      <Star aria-hidden="true" className="h-4 w-4 text-[#f5a524]" fill={starred ? 'currentColor' : 'none'} />
      {!compact && <span className="hidden sm:inline">{starred ? 'Saved' : 'Save'}</span>}
    </button>
  )

  const filterButton = (compact: boolean) =>
    showFilters && (
      <button
        type="button"
        aria-label="Filters: originating from and terminating at"
        aria-expanded={filtersOpen}
        onClick={() => {
          if (compact) {
            setFiltersOpen(true)
            window.scrollTo({ top: 0, behavior: 'smooth' })
          } else {
            setFiltersOpen((v) => !v)
          }
        }}
        className={`${roundButton} ${compact ? 'min-h-[32px] px-2.5 lg:px-3' : 'min-h-[38px] px-3'} ${
          filtersOpen || activeFilterCount > 0 ? accentButton : quietButton
        }`}
      >
        <SlidersHorizontal aria-hidden="true" className="h-3.5 w-3.5" />
        <span className={compact ? 'hidden lg:inline' : ''}>
          Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
        </span>
      </button>
    )

  const barChips = (compact: boolean) => (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Departure view">
      {bars.map((value) => (
        <button
          key={value}
          type="button"
          aria-pressed={activeBar === value}
          onClick={() => setBar(value)}
          className={`rounded-full font-bold focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d93a3e] ${
            compact ? 'min-h-[32px] px-3 text-[12px]' : 'min-h-[36px] px-3.5 text-xs'
          } ${
            activeBar === value
              ? accentButton
              : 'border border-zinc-900/10 bg-white/60 text-zinc-700 hover:bg-white dark:border-white/10 dark:bg-white/5 dark:text-zinc-200 dark:hover:bg-white/10'
          }`}
        >
          {BAR_LABELS[value].desk}
        </button>
      ))}
    </div>
  )

  return (
    <main className="mx-auto w-full max-w-[920px] px-3.5 pt-3.5 sm:px-8 sm:pt-7">
      <div ref={setHeaderEl} className="nf-panel rounded-3xl px-4 pt-3.5 pb-0 sm:px-6 sm:pt-5">
        <div className="flex items-center justify-between gap-2">
          <Link
            to="/"
            className="inline-flex min-h-[32px] items-center gap-1.5 text-xs font-semibold text-zinc-600 hover:text-zinc-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d93a3e] sm:text-[13px] dark:text-zinc-300 dark:hover:text-white"
          >
            <ArrowLeft aria-hidden="true" className="h-4 w-4" />
            All stations
          </Link>
          <div className="flex shrink-0 items-center gap-1.5">
            {starButton(false)}
            {filterButton(false)}
          </div>
        </div>

        <h1 className="mt-1 truncate text-[28px] font-extrabold tracking-tight sm:text-4xl">{titleCase(stationName)}</h1>
        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          <SourcePill untracked={untracked} />
          <span className="text-xs text-zinc-600 dark:text-zinc-300">
            <span className="font-mono tabular-nums">{formatMinutes(now)}</span> IST
            {metaQ.data && <span className="text-zinc-500 dark:text-zinc-400"> · timetable {metaQ.data.version}</span>}
          </span>
        </div>

        {!online && (
          <p
            role="status"
            className="mt-3 rounded-2xl bg-[#f5a524]/20 px-3 py-2 text-xs font-medium text-amber-900 dark:text-amber-100"
          >
            Offline — showing saved timetable
          </p>
        )}

        {filtersOpen && showFilters && (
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
                onChange={(e) => setOriginatingFrom(e.target.value)}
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

        {(originatingFrom || terminatingAt) && (
          <div className="mt-3 flex flex-wrap gap-1.5">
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

        {allGroups.length > 0 ? (
          <BoardTabs groups={allGroups} slug={slug} stationName={stationName} />
        ) : (
          <div className="mt-3 h-[42px] border-b border-zinc-900/8 dark:border-white/8" />
        )}

        <div className="hidden py-3 lg:block">{barChips(false)}</div>
        <div className="h-2.5 lg:hidden" />
      </div>

      {/* Compact header pinned while scrolling, so direction and filters stay in reach */}
      <div
        inert={!pinned}
        className={`fixed inset-x-0 top-0 z-30 px-2.5 pt-2 transition-[opacity,transform] duration-200 before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:-z-10 before:h-7 before:bg-gradient-to-b before:from-[#f7f4ee] before:from-40% before:to-transparent before:content-[''] lg:left-[244px] lg:px-8 lg:pt-2.5 dark:before:from-[#0a0a10] ${
          pinned ? 'translate-y-0 opacity-100' : 'pointer-events-none -translate-y-2.5 opacity-0'
        }`}
      >
        <div className="nf-elevated mx-auto max-w-[856px] rounded-[18px] px-3.5 pt-2 lg:rounded-[20px] lg:px-[18px] lg:pt-2.5">
          <div className="flex items-center gap-2 lg:gap-2.5">
            <Link
              to="/"
              aria-label="All stations"
              className="flex min-h-[32px] items-center text-zinc-600 hover:text-zinc-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d93a3e] dark:text-zinc-300 dark:hover:text-white"
            >
              <ArrowLeft aria-hidden="true" className="h-4 w-4" />
            </Link>
            <span className="min-w-0 truncate text-[17px] font-extrabold tracking-tight lg:text-lg">
              {titleCase(stationName)}
            </span>
            <SourcePill untracked={untracked} short />
            <span className="ml-auto hidden lg:block">{barChips(true)}</span>
            <span className="ml-auto lg:ml-0" />
            {starButton(true)}
            {filterButton(true)}
          </div>
          {allGroups.length > 0 && <BoardTabs groups={allGroups} slug={slug} stationName={stationName} compact />}
        </div>
      </div>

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
        {data && allGroups.length === 0 && (
          <p className="p-6 text-center text-sm text-zinc-600 dark:text-zinc-300">
            No trains depart from {titleCase(stationName)} in this timetable.
          </p>
        )}
        {activeGroup && rows.length === 0 && (
          <div className="p-6 text-center text-sm text-zinc-600 dark:text-zinc-300">
            <p>No departures match these filters.</p>
            {(originatingFrom || terminatingAt || activeBar !== 'NEXT') && (
              <button
                type="button"
                onClick={() => {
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
        {activeGroup && rows.length > 0 && (
          <ul className="divide-y divide-zinc-900/6 dark:divide-white/7">
            {rows.map(({ dep, service }, i) => (
              <DepartureRow
                key={`${dep.trainId}-${dep.minutes}-${dep.tomorrow ? 't' : 'd'}-${i}`}
                dep={dep}
                service={service}
                stationName={stationName}
                multiLineBoard={multiLineBoard}
                countdown={countdowns[i]}
                nextScheduled={i === firstRunning}
                livePlaceholder={i === firstRunning && isLiveTrackable(dep.lineCode, dep.trainNumber)}
              />
            ))}
          </ul>
        )}
        {untracked && (
          <p className="flex items-center gap-1.5 border-t border-zinc-900/6 px-4 py-3 text-[11.5px] text-zinc-500 sm:px-6 dark:border-white/7 dark:text-zinc-400">
            <Info aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
            {untracked} times are scheduled. Live tracking isn&apos;t available for {untracked} services.
          </p>
        )}
      </section>

      <p className="px-1 pt-3 pb-2 text-xs text-zinc-500 dark:text-zinc-400">
        Next shows upcoming scheduled departures from now; trains terminating at {titleCase(stationName)} are arrivals and are hidden.
      </p>

      {/* Mobile thumb-zone filter, floating above the bottom nav and dropping to the screen edge while the nav is hidden */}
      <div
        className={`sticky z-30 mt-2 transition-[bottom] duration-300 ease-out motion-reduce:transition-none lg:hidden ${
          navHidden ? 'bottom-[calc(12px+env(safe-area-inset-bottom))]' : 'bottom-[calc(70px+env(safe-area-inset-bottom))]'
        }`}
      >
        {!hintSeen && data && (
          <div className="relative mb-3 flex items-center gap-3 rounded-2xl bg-zinc-900 py-2.5 pr-2.5 pl-3.5 text-white shadow-[0_10px_30px_rgba(24,24,27,0.25)] dark:bg-zinc-50 dark:text-zinc-900 dark:shadow-[0_14px_36px_rgba(0,0,0,0.7)]">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold">Filter trains here</p>
              <p className="text-[12.5px] opacity-75">
                {metroOnly ? "Upcoming trains or the full day's timetable" : "Fast, Slow, AC, or the full day's timetable"}
              </p>
            </div>
            <button
              type="button"
              onClick={dismissFilterHint}
              className="min-h-[36px] shrink-0 rounded-full bg-white/15 px-3.5 text-[13px] font-bold focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d93a3e] dark:bg-zinc-900/10"
            >
              Got it
            </button>
            <span
              aria-hidden="true"
              className="absolute -bottom-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 rounded-[2px] bg-zinc-900 dark:bg-zinc-50"
            />
          </div>
        )}
        <div
          role="group"
          aria-label="Mobile departure filter"
          className={`nf-dock grid gap-0.5 rounded-[18px] p-1 ${metroOnly ? 'mx-auto max-w-[240px] grid-cols-2' : 'grid-cols-5'}`}
        >
          {bars.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={activeBar === value}
              onClick={() => {
                setBar(value)
                if (!hintSeen) dismissFilterHint()
              }}
              className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-[13px] border text-[13px] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d93a3e] ${
                activeBar === value ? `${accentButton} font-bold` : 'border-transparent font-semibold text-zinc-600 dark:text-zinc-300'
              }`}
            >
              <BarIcon bar={value} />
              {BAR_LABELS[value].mob}
            </button>
          ))}
        </div>
      </div>
    </main>
  )
}
