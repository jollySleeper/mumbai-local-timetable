import { ChevronDown, ChevronRight, Clock3, Search, Star, TrainFront, X } from 'lucide-react'
import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import DestinationGroups from '../components/DestinationGroups'
import { SourcePill } from '../components/LiveStatus'
import SavedRouteCard, { SavedRoutePill } from '../components/SavedRouteCard'
import { useJson } from '../hooks/useJson'
import { getStations, getTrainIndex } from '../lib/data'
import { useFavourites, type FavRoute } from '../lib/favourites'
import { titleCase } from '../lib/format'
import { POPULAR_HUB_ORDER } from '../lib/major'
import { badgeFor, mergeStations, type UnifiedStation } from '../lib/stations'
import { formatMinutes, nowMinutesIST } from '../lib/time'

const RAILWAY = new Set(['W', 'C', 'H', 'T', 'U', 'DPR', 'DVP', 'NM', 'P'])

const TAB_LABELS: Record<string, string> = {
  POPULAR: 'Popular',
  ALL: 'All A–Z',
  W: 'Western',
  C: 'Central',
  H: 'Harbour',
  T: 'Trans-Harbour',
  MM1: 'Metro 1',
  MM3: 'Metro 3',
  MONO: 'Monorail',
  DPR: 'Diva–Roha',
  DVP: 'Diva–Dahanu',
  NM: 'Neral–Matheran',
  P: 'Pune–Lonavla',
  U: 'Uran',
  MMAD: 'Metro · Andheri W',
  MMAD2: 'Metro · Andheri W 2',
  MMAD3: 'Metro · Andheri W 3',
  NMM1: 'Navi Mumbai Metro',
  NMM1_2: 'Navi Mumbai Metro 2',
}

const SAMPLE_TRAINS = ['90171', '94016', '92037', '98717']

// Labels only seed the empty state; saved cards re-derive them from current data.
const SUGGESTED_FAVS: FavRoute[] = [
  { stationName: 'ANDHERI', cluster: 'SOUTH', slug: 'south', label: 'Churchgate · CSMT · Panvel' },
  { stationName: 'ANDHERI', cluster: 'VIRAR', slug: 'virar', label: 'Borivali · Virar · Goregaon' },
  { stationName: 'BORIVALI', cluster: 'SOUTH', slug: 'south', label: 'Churchgate' },
  { stationName: 'THANE', cluster: 'SOUTH', slug: 'south', label: 'CSMT' },
]

function corridorFamily(code: string): string {
  if (code.startsWith('MMAD')) return 'MMAD'
  if (code.startsWith('NMM1')) return 'NMM1'
  return badgeFor(code)
}

function subtitle(st: UnifiedStation): string {
  const codes = st.instances.map((i) => i.lineCode)
  const hasRail = codes.some((c) => RAILWAY.has(c))
  const hasMetro = codes.some((c) => !RAILWAY.has(c))
  if (hasRail && hasMetro) return 'Railway & Metro Station'
  const distinctFamilies = new Set(codes.map(corridorFamily))
  if (distinctFamilies.size > 1) return 'Interchange Station'
  return ''
}

function readLastName(): string | null {
  try {
    const raw = localStorage.getItem('tt-last-station')
    if (!raw) return null
    const v = JSON.parse(raw) as { stationName?: string }
    return v.stationName ?? null
  } catch {
    return null
  }
}

export default function Home() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const mode = searchParams.get('mode') // null | 'stations' | 'train' | 'saved'

  const stationsQ = useJson(getStations)
  const indexQ = useJson(getTrainIndex)
  const [favs, toggleFav] = useFavourites()

  const [now, setNow] = useState(() => nowMinutesIST())
  const [query, setQuery] = useState('')
  const [trainQuery, setTrainQuery] = useState('')
  const [browseTab, setBrowseTab] = useState<string>('POPULAR')
  const [expandedStation, setExpandedStation] = useState<string | null>(null)
  const [showAllStations, setShowAllStations] = useState(false)

  const stationInputRef = useRef<HTMLInputElement>(null)
  const trainInputRef = useRef<HTMLInputElement>(null)
  const lastName = useMemo(readLastName, [])

  useEffect(() => {
    const t = setInterval(() => setNow(nowMinutesIST()), 30_000)
    return () => clearInterval(t)
  }, [])

  // Keyboard "/" shortcut focuses the active search input.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      e.preventDefault()
      if (mode === 'train') trainInputRef.current?.focus()
      else stationInputRef.current?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [mode])

  useEffect(() => {
    if (mode === 'stations') {
      const t = setTimeout(() => {
        document.getElementById('browse-stations')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }, 50)
      return () => clearTimeout(t)
    }
    if (mode === 'train') {
      window.scrollTo({ top: 0, behavior: 'smooth' })
      const t = setTimeout(() => trainInputRef.current?.focus(), 60)
      return () => clearTimeout(t)
    }
    if (mode === 'saved') {
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }, [mode])

  useEffect(() => {
    setShowAllStations(false)
    setExpandedStation(null)
  }, [browseTab])

  const lines = stationsQ.data?.lines ?? []
  const unified = useMemo(() => mergeStations(lines), [lines])

  const browseTabs = useMemo(() => {
    const badges = [...new Set(unified.flatMap((s) => s.badges))]
    const preferred = ['W', 'C', 'H', 'T', 'MM1', 'MM3', 'MONO']
    const head = preferred.filter((b) => badges.includes(b))
    const rest = badges.filter((b) => !head.includes(b)).sort()
    return ['POPULAR', ...head, 'ALL', ...rest]
  }, [unified])

  const lineNameFor = (badge: string): string => {
    if (badge === 'POPULAR') return 'Major Mumbai hubs'
    if (badge === 'ALL') return `${unified.length} stations A–Z`
    const line = lines.find((l) => badgeFor(l.code) === badge)
    return line ? line.name : badge
  }

  // Unified search on Home handles both station names AND numeric train queries!
  const trimmedQuery = query.trim()
  const isNumericHomeQuery = /^\d{2,}$/.test(trimmedQuery)

  const homeTrainMatches = useMemo(() => {
    if (!isNumericHomeQuery || !indexQ.data) return []
    const prefix = indexQ.data.filter((t) => t.no.startsWith(trimmedQuery))
    const sub = indexQ.data.filter((t) => !t.no.startsWith(trimmedQuery) && t.no.includes(trimmedQuery))
    return [...prefix, ...sub].slice(0, 8)
  }, [isNumericHomeQuery, trimmedQuery, indexQ.data])

  const displayStations: UnifiedStation[] = useMemo(() => {
    const q = trimmedQuery.toUpperCase()
    if (q) {
      if (isNumericHomeQuery) return []
      const starts = unified.filter((s) => s.name.startsWith(q))
      const contains = unified.filter((s) => !s.name.startsWith(q) && s.name.includes(q))
      return [...starts, ...contains]
    }
    if (browseTab === 'POPULAR') {
      const byName = new Map(unified.map((s) => [s.name, s]))
      const ordered = POPULAR_HUB_ORDER.map((n) => byName.get(n)).filter((s): s is UnifiedStation => !!s)
      if (lastName && byName.has(lastName)) {
        const last = byName.get(lastName)!
        return [last, ...ordered.filter((s) => s.name !== lastName)]
      }
      return ordered
    }
    if (browseTab !== 'ALL') {
      const inTab = unified.filter((s) => s.badges.includes(browseTab))
      const rawLine = lines.find((l) => l.code === browseTab)
      if (!rawLine) return inTab
      const byName = new Map(unified.map((s) => [s.name, s]))
      const ordered = rawLine.stations.map((st) => byName.get(st.name)).filter((s): s is UnifiedStation => !!s)
      return ordered.length ? ordered : inTab
    }
    if (lastName && unified.some((s) => s.name === lastName)) {
      return [unified.find((s) => s.name === lastName)!, ...unified.filter((s) => s.name !== lastName)]
    }
    return unified
  }, [unified, lines, browseTab, trimmedQuery, isNumericHomeQuery, lastName])

  // Auto-expand when station search narrows to 1 station
  const activeExpanded =
    displayStations.length === 1 && trimmedQuery && !isNumericHomeQuery
      ? displayStations[0].name
      : expandedStation

  // Dedicated Train No. mode prefix search
  const trimmedTrainQ = trainQuery.trim()
  const trainModeResults = useMemo(() => {
    if (!indexQ.data) return []
    if (!trimmedTrainQ) {
      return SAMPLE_TRAINS.map((no) => indexQ.data!.find((t) => t.no === no)).filter(
        (t): t is NonNullable<typeof t> => !!t,
      )
    }
    const prefix = indexQ.data.filter((t) => t.no.startsWith(trimmedTrainQ))
    const sub = indexQ.data.filter((t) => !t.no.startsWith(trimmedTrainQ) && t.no.includes(trimmedTrainQ))
    return [...prefix, ...sub].slice(0, 30)
  }, [indexQ.data, trimmedTrainQ])

  const onHomeSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (isNumericHomeQuery && homeTrainMatches.length > 0) {
      const exact = homeTrainMatches.find((t) => t.no === trimmedQuery) ?? homeTrainMatches[0]
      const [l, seq] = exact.trainId.split(':')
      navigate(`/train/${l}/${seq}`)
      return
    }
    if (displayStations.length === 1) {
      setExpandedStation(displayStations[0].name)
    }
  }

  const onTrainModeSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!trimmedTrainQ || trainModeResults.length === 0) return
    const exact = trainModeResults.find((t) => t.no === trimmedTrainQ) ?? trainModeResults[0]
    const [l, seq] = exact.trainId.split(':')
    navigate(`/train/${l}/${seq}`)
  }

  // --- DEDICATED VIEW: SAVED ROUTES (/?mode=saved) ---
  if (mode === 'saved') {
    return (
      <main id="top" className="mx-auto w-full max-w-[920px] px-4 pt-6 sm:px-8 sm:pt-12">
        <header className="mx-auto max-w-xl text-center">
          <p className="mb-1.5 inline-flex items-center gap-1.5 text-[11.5px] font-bold tracking-[0.16em] text-zinc-600 uppercase dark:text-zinc-300">
            <Clock3 aria-hidden="true" className="h-3.5 w-3.5 text-[#d93a3e] dark:text-[#f5a524]" />
            Scheduled · {formatMinutes(now)} IST
          </p>
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-5xl">Saved routes</h1>
          <p className="mt-2 text-sm text-zinc-600 sm:text-base dark:text-zinc-300">
            Your starred station corridors with their next scheduled departures right now.
          </p>
          <p className="mt-2.5">
            <SourcePill />
          </p>
        </header>

        {favs.length === 0 ? (
          <section className="nf-panel mx-auto mt-8 max-w-2xl rounded-3xl p-6 text-center sm:p-8">
            <Star aria-hidden="true" className="mx-auto h-8 w-8 text-[#f5a524]" />
            <h2 className="mt-3 text-lg font-bold">Pin your daily commute</h2>
            <p className="mx-auto mt-1 max-w-md text-sm text-zinc-600 dark:text-zinc-300">
              Star any station direction to see its next 3 scheduled departures here at a glance — or tap one below to try it now:
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {SUGGESTED_FAVS.map((s) => (
                <button
                  key={`${s.stationName}:${s.slug}`}
                  type="button"
                  onClick={() => toggleFav(s)}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-zinc-900/12 bg-white/75 px-4 text-sm font-semibold hover:border-[#d93a3e]/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d93a3e] dark:border-white/15 dark:bg-white/6"
                >
                  <Star aria-hidden="true" className="h-4 w-4 text-[#f5a524]" />
                  {titleCase(s.stationName)} → {s.label}
                </button>
              ))}
            </div>
          </section>
        ) : (
          <section
            aria-label="Saved commute cards"
            className="mt-7 grid grid-cols-1 gap-4 md:grid-cols-2"
          >
            {favs.map((f) => (
              <SavedRouteCard
                key={`${f.stationName}:${f.slug}`}
                fav={f}
                unified={unified}
                now={now}
                onToggle={toggleFav}
              />
            ))}
          </section>
        )}
      </main>
    )
  }

  // --- DEDICATED VIEW: TRAIN NUMBER LOOKUP (/?mode=train) ---
  if (mode === 'train') {
    return (
      <main id="top" className="mx-auto w-full max-w-[920px] px-4 pt-6 sm:px-8 sm:pt-12">
        <header className="mx-auto max-w-xl text-center">
          <p className="mb-1.5 inline-flex items-center gap-1.5 text-[11.5px] font-bold tracking-[0.16em] text-zinc-600 uppercase dark:text-zinc-300">
            <TrainFront aria-hidden="true" className="h-3.5 w-3.5 text-[#d93a3e]" />
            3,442 Numbered Services
          </p>
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-5xl">Find by train number</h1>
          <p className="mt-2 text-sm text-zinc-600 sm:text-base dark:text-zinc-300">
            Type the first few digits to filter matching runs instantly across all suburban lines.
          </p>

          <form onSubmit={onTrainModeSubmit} className="nf-elevated mt-5 flex items-center rounded-full py-1.5 pr-2 pl-4">
            <Search aria-hidden="true" className="h-5 w-5 shrink-0 text-[#d93a3e]" />
            <label htmlFor="train-search" className="sr-only">
              Train number
            </label>
            <input
              ref={trainInputRef}
              id="train-search"
              inputMode="numeric"
              type="search"
              value={trainQuery}
              onChange={(e) => setTrainQuery(e.target.value)}
              placeholder="Enter train number — try 901 or 90171"
              className="min-h-[44px] w-full bg-transparent px-2.5 font-mono text-base font-semibold outline-none placeholder:font-sans placeholder:font-normal placeholder:text-zinc-400"
            />
            {trimmedTrainQ && indexQ.data && (
              <span className="mr-2 hidden shrink-0 text-xs font-semibold text-emerald-700 sm:inline dark:text-emerald-400">
                {trainModeResults.length} {trainModeResults.length === 1 ? 'match' : 'matches'}
              </span>
            )}
            {trainQuery && (
              <button
                type="button"
                aria-label="Clear train number"
                onClick={() => setTrainQuery('')}
                className="flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-full text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
              >
                <X aria-hidden="true" className="h-4.5 w-4.5" />
              </button>
            )}
          </form>
        </header>

        <section
          aria-label={trimmedTrainQ ? 'Matching trains' : 'Sample numbered trains'}
          className="nf-panel mx-auto mt-6 max-w-2xl overflow-hidden rounded-3xl"
        >
          <div className="flex items-center justify-between border-b border-zinc-900/6 px-5 py-3 text-xs font-semibold text-zinc-500 dark:border-white/8 dark:text-zinc-400">
            <span>{trimmedTrainQ ? 'Matching runs' : 'Popular numbered runs'}</span>
            {trimmedTrainQ && (
              <span className="text-emerald-700 sm:hidden dark:text-emerald-400">
                {trainModeResults.length} matches
              </span>
            )}
          </div>

          {indexQ.loading && <p className="p-5 text-sm text-zinc-500">Loading train index…</p>}
          {!indexQ.loading && trainModeResults.length === 0 && (
            <p className="p-5 text-sm text-zinc-500">
              No numbered train matches &ldquo;{trimmedTrainQ}&rdquo;. Metro and Monorail services do not use train numbers — browse them by station instead.
            </p>
          )}
          {trainModeResults.length > 0 && (
            <ul className="divide-y divide-zinc-900/6 dark:divide-white/8">
              {trainModeResults.map((t) => {
                const [l, seq] = t.trainId.split(':')
                return (
                  <li key={t.trainId}>
                    <Link
                      to={`/train/${l}/${seq}`}
                      className="flex min-h-[58px] items-center gap-3.5 px-5 py-3 hover:bg-zinc-900/[0.03] focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#d93a3e] dark:hover:bg-white/[0.03]"
                    >
                      <span className="w-[64px] shrink-0 font-mono text-base font-extrabold text-[#d93a3e] tabular-nums dark:text-[#f26d6d]">
                        {t.no}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] font-semibold">
                          {titleCase(t.origin)} → {titleCase(t.destination)}
                        </span>
                        <span className="block text-xs text-zinc-500 dark:text-zinc-400">
                          {TAB_LABELS[t.line] ?? `Line ${t.line}`} · Starts at{' '}
                          <span className="font-mono font-semibold tabular-nums">{t.firstTime}</span>
                        </span>
                      </span>
                      <ChevronRight aria-hidden="true" className="h-4.5 w-4.5 shrink-0 text-zinc-400" />
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </main>
    )
  }

  // --- DEFAULT HOME & STATION EXPLORER (/ and /?mode=stations) ---
  const visibleStations = showAllStations ? displayStations : displayStations.slice(0, 48)

  return (
    <main id="top" className="mx-auto w-full max-w-[920px] px-4 pt-5 sm:px-8 sm:pt-11">
      {/* Calm, centered Night Flare Hero */}
      <section className="mx-auto max-w-xl text-center">
        <p className="mb-1.5 inline-flex items-center gap-1.5 text-[11.5px] font-bold tracking-[0.16em] text-zinc-600 uppercase dark:text-zinc-300">
          <Clock3 aria-hidden="true" className="h-3.5 w-3.5 text-[#d93a3e] dark:text-[#f5a524]" />
          Scheduled · 24-Hour IST · <span className="font-mono tabular-nums">{formatMinutes(now)}</span>
        </p>
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-5xl">Find your station</h1>
        <p className="mt-1.5 hidden text-[15px] text-zinc-700 sm:block dark:text-zinc-300">
          Search any station or 5-digit train number, or jump straight to a saved route.
        </p>

        {/* Single Unified Search Pill */}
        <form onSubmit={onHomeSearchSubmit} className="nf-elevated mt-3.5 flex items-center rounded-full py-1 pr-2 pl-4 sm:mt-5 sm:py-1.5">
          <Search aria-hidden="true" className="h-5 w-5 shrink-0 text-[#d93a3e]" />
          <label className="sr-only" htmlFor="station-search">
            Search stations or train number
          </label>
          <input
            ref={stationInputRef}
            id="station-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search station or train # (try Andheri)"
            className="min-h-[44px] w-full bg-transparent px-2.5 text-[15px] outline-none placeholder:text-zinc-400 sm:text-base"
          />
          {!query && (
            <kbd className="mr-1.5 hidden rounded-md border border-zinc-900/12 px-2 py-0.5 font-mono text-xs text-zinc-400 lg:inline dark:border-white/15">
              /
            </kbd>
          )}
          {query && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setQuery('')}
              className="flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-full text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
            >
              <X aria-hidden="true" className="h-4.5 w-4.5" />
            </button>
          )}
        </form>

        {/* Saved route quick-pills or last-station shortcut */}
        {(favs.length > 0 || lastName) && (
          <div aria-label="Quick routes" className="no-scrollbar mt-3 flex items-center justify-center gap-2 overflow-x-auto py-0.5 sm:flex-wrap">
            {favs.map((f) => (
              <SavedRoutePill key={`${f.stationName}:${f.slug}`} fav={f} unified={unified} now={now} />
            ))}
            {favs.length === 0 && lastName && (
              <button
                type="button"
                onClick={() => {
                  setExpandedStation(lastName)
                  document.getElementById('browse-stations')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                }}
                className="nf-panel inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold text-[#d93a3e] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d93a3e] dark:text-[#f26d6d]"
              >
                <TrainFront aria-hidden="true" className="h-3.5 w-3.5" />
                Continue at {titleCase(lastName)}
                <ChevronRight aria-hidden="true" className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}
      </section>

      {/* Numeric train matches directly inside Home unified search */}
      {isNumericHomeQuery && (
        <section aria-label="Matching train numbers" className="nf-panel mt-5 overflow-hidden rounded-3xl">
          <div className="flex items-center justify-between border-b border-zinc-900/6 px-5 py-3 text-xs font-semibold text-zinc-500 dark:border-white/8 dark:text-zinc-400">
            <span>Matching train numbers</span>
            <span>{homeTrainMatches.length} shown</span>
          </div>
          {homeTrainMatches.length === 0 ? (
            <p className="p-5 text-sm text-zinc-500">No numbered train matches &ldquo;{trimmedQuery}&rdquo;.</p>
          ) : (
            <ul className="divide-y divide-zinc-900/6 dark:divide-white/8">
              {homeTrainMatches.map((t) => {
                const [l, seq] = t.trainId.split(':')
                return (
                  <li key={t.trainId}>
                    <Link
                      to={`/train/${l}/${seq}`}
                      className="flex min-h-[54px] items-center gap-3 px-5 py-2.5 hover:bg-zinc-900/[0.03] focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#d93a3e] dark:hover:bg-white/[0.03]"
                    >
                      <span className="w-[62px] shrink-0 font-mono font-bold text-[#d93a3e] tabular-nums dark:text-[#f26d6d]">
                        {t.no}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">
                          {titleCase(t.origin)} → {titleCase(t.destination)}
                        </span>
                        <span className="block text-xs text-zinc-500 dark:text-zinc-400">
                          {TAB_LABELS[t.line] ?? `Line ${t.line}`} · Starts {t.firstTime}
                        </span>
                      </span>
                      <ChevronRight aria-hidden="true" className="h-4 w-4 text-zinc-400" />
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      )}

      {/* Browse stations card */}
      {!isNumericHomeQuery && (
        <section
          id="browse-stations"
          aria-label="Browse stations"
          className="nf-panel mt-5 scroll-mt-16 rounded-3xl p-4 sm:mt-7 sm:p-6"
        >
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-bold tracking-tight">Browse stations</h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {trimmedQuery ? `${displayStations.length} matching` : lineNameFor(browseTab)}
            </p>
          </div>

          {!trimmedQuery && (
            <div
              id="line-tabs"
              role="tablist"
              aria-label="Line filter"
              className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-2"
            >
              {browseTabs.map((badge) => (
                <button
                  key={badge}
                  role="tab"
                  aria-selected={browseTab === badge}
                  onClick={() => setBrowseTab(badge)}
                  className={`min-h-[38px] shrink-0 rounded-full px-3.5 text-[13px] font-semibold whitespace-nowrap transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d93a3e] ${
                    browseTab === badge
                      ? 'nf-glow-accent bg-[#d93a3e] text-white'
                      : 'border border-zinc-900/10 bg-white/60 text-zinc-700 hover:bg-white dark:border-white/10 dark:bg-white/5 dark:text-zinc-200 dark:hover:bg-white/10'
                  }`}
                >
                  {TAB_LABELS[badge] ?? badge}
                </button>
              ))}
            </div>
          )}

          {stationsQ.loading && <p className="py-4 text-sm text-zinc-500" aria-live="polite">Loading stations…</p>}
          {stationsQ.error && (
            <div role="alert" className="mt-2 rounded-2xl border border-red-300 p-4 dark:border-red-800">
              <p className="text-sm">Couldn&apos;t load timetable — check connection.</p>
              <button
                type="button"
                onClick={stationsQ.reload}
                className="mt-2 min-h-[40px] rounded-full bg-[#d93a3e] px-4 text-sm font-semibold text-white"
              >
                Retry
              </button>
            </div>
          )}

          <ul className="mt-1 grid grid-cols-1 gap-x-8 md:grid-flow-row-dense md:grid-cols-2">
            {visibleStations.map((st) => {
              const sub = subtitle(st)
              const isOpen = activeExpanded === st.name
              const isHighlighted = isOpen || (lastName === st.name && !trimmedQuery)
              const showBadges = browseTab === 'POPULAR' || browseTab === 'ALL' || !!trimmedQuery
              return (
                <Fragment key={st.name}>
                  <li className="border-b border-zinc-900/6 dark:border-white/7">
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setExpandedStation(isOpen ? null : st.name)}
                      className="flex min-h-[52px] w-full items-center gap-2.5 py-2 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d93a3e]"
                    >
                      <span
                        aria-hidden="true"
                        className={`h-2 w-2 shrink-0 rounded-full ${
                          isHighlighted
                            ? 'bg-[#d93a3e] shadow-[0_0_10px_rgba(217,58,62,0.85)]'
                            : 'bg-zinc-400/70 dark:bg-zinc-500/70'
                        }`}
                      />
                      <span className="min-w-0 flex-1">
                        <span className={`block text-[16px] leading-snug ${isOpen ? 'font-bold' : 'font-medium'}`}>
                          {titleCase(st.name)}
                        </span>
                        {sub && <span className="block text-[11.5px] text-zinc-500 dark:text-zinc-400">{sub}</span>}
                      </span>

                      {showBadges && (
                        <span className="flex shrink-0 gap-1">
                          <span className="rounded-full border border-zinc-900/12 px-2 py-0.5 text-[11px] font-semibold text-zinc-600 sm:hidden dark:border-white/14 dark:text-zinc-300">
                            {st.badges.slice(0, 2).join(' · ')}
                            {st.badges.length > 2 ? ` +${st.badges.length - 2}` : ''}
                          </span>
                          <span className="hidden gap-1 sm:flex">
                            {st.badges.map((b) => (
                              <span
                                key={b}
                                className="rounded-full border border-zinc-900/12 px-2 py-0.5 text-[11px] font-semibold text-zinc-600 dark:border-white/14 dark:text-zinc-300"
                              >
                                {b}
                              </span>
                            ))}
                          </span>
                        </span>
                      )}

                      {isOpen ? (
                        <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0 text-[#d93a3e]" />
                      ) : (
                        <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-zinc-400" />
                      )}
                    </button>
                  </li>

                  {isOpen && (
                    <li className="col-span-full">
                      <DestinationGroups station={st} variant="inline" />
                    </li>
                  )}
                </Fragment>
              )
            })}
          </ul>

          {stationsQ.data && displayStations.length === 0 && (
            <p className="py-5 text-sm text-zinc-500">No station matches &ldquo;{trimmedQuery}&rdquo;.</p>
          )}

          {browseTab === 'POPULAR' && !trimmedQuery && unified.length > visibleStations.length && (
            <button
              type="button"
              onClick={() => setBrowseTab('ALL')}
              className="mt-4 min-h-[44px] w-full rounded-full border border-zinc-900/12 text-sm font-semibold text-zinc-700 hover:bg-zinc-900/4 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d93a3e] dark:border-white/14 dark:text-zinc-200 dark:hover:bg-white/6"
            >
              Browse all {unified.length} stations A–Z
            </button>
          )}

          {browseTab !== 'POPULAR' && !showAllStations && displayStations.length > 48 && (
            <button
              type="button"
              onClick={() => setShowAllStations(true)}
              className="mt-4 min-h-[44px] w-full rounded-full border border-zinc-900/12 text-sm font-semibold text-zinc-700 hover:bg-zinc-900/4 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d93a3e] dark:border-white/14 dark:text-zinc-200 dark:hover:bg-white/6"
            >
              Show all {displayStations.length} stations
            </button>
          )}
        </section>
      )}
    </main>
  )
}
