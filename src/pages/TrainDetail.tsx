import { ArrowLeft, ChevronDown, Info, Share2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { SourcePill } from '../components/LiveStatus'
import NoteChips from '../components/NoteChips'
import { useJson } from '../hooks/useJson'
import { getTrainByParts } from '../lib/data'
import { patternLabel, platformLabel, titleCase } from '../lib/format'
import { isLiveTrackable, untrackedMode } from '../lib/live'
import { MAJOR_STATIONS, sideShort } from '../lib/major'
import { isMetroLine } from '../lib/stations'

// Stops kept visible before your station when earlier ones are collapsed.
const STOPS_BEFORE_BOARDING = 2

const LINE_NAMES: Record<string, string> = {
  W: 'Western Line',
  C: 'Central Line',
  H: 'Harbour Line',
  T: 'Trans-Harbour Line',
  U: 'Uran Line',
  DPR: 'Diva–Panvel–Roha',
  DVP: 'Diva–Dahanu',
  NM: 'Neral–Matheran',
  P: 'Pune–Lonavla',
  MM1WD: 'Metro 1',
  MM1WE: 'Metro 1',
  MM3WD: 'Metro 3',
  MM3WE: 'Metro 3',
  MONO1: 'Monorail',
  MONO1WE: 'Monorail',
}

export default function TrainDetail() {
  const { line = '', seq = '' } = useParams()
  const [search] = useSearchParams()
  const navigate = useNavigate()
  const [shared, setShared] = useState(false)
  const [showEarlier, setShowEarlier] = useState(false)

  const fromRaw = search.get('from')
  const fromLine = fromRaw?.includes(':') ? fromRaw.split(':')[0] : null
  const fromIndex = fromRaw ? Number(fromRaw.split(':').pop()) : null

  const trainQ = useJson(() => getTrainByParts(line, seq), [line, seq])
  const train = trainQ.data

  const share = async () => {
    const url = window.location.href
    const title = train
      ? `${train.trainNumber ?? ''} ${titleCase(train.origin)} – ${titleCase(train.destination)}`.trim()
      : 'Train'
    try {
      if (navigator.share) {
        await navigator.share({ title, url })
      } else {
        await navigator.clipboard.writeText(url)
        setShared(true)
      }
    } catch {
      /* user cancelled share */
    }
  }

  const stops = train?.stops ?? []
  const boardingIndex = train
    ? stops.findIndex((s) => s.stationIndex === fromIndex && (fromLine === null || fromLine === train.line))
    : -1
  const boardingStop = boardingIndex >= 0 ? stops[boardingIndex] : null
  const trackable = train ? isLiveTrackable(train.line, train.trainNumber) : false
  const untracked = train ? untrackedMode([train.line]) : null
  const hiddenBefore = !showEarlier && boardingIndex > STOPS_BEFORE_BOARDING + 1 ? boardingIndex - STOPS_BEFORE_BOARDING : 0
  const hasPlatforms = stops.some((s) => s.platform)
  const timelineCols = trackable
    ? 'grid-cols-[48px_20px_minmax(0,1fr)_52px] sm:grid-cols-[60px_24px_minmax(0,1fr)_auto_76px]'
    : 'grid-cols-[48px_20px_minmax(0,1fr)] sm:grid-cols-[60px_24px_minmax(0,1fr)_auto]'

  const rawDiff = stops.length > 1 ? stops[stops.length - 1].minutes - stops[0].minutes : 0
  const durationMin = rawDiff >= 0 ? rawDiff : rawDiff + 1440

  const stripStops = train
    ? stops.filter(
        (s, i) =>
          i === 0 ||
          i === stops.length - 1 ||
          i === boardingIndex ||
          MAJOR_STATIONS.has(s.station),
      )
    : []

  const goBack = () => {
    if (fromRaw && window.history.length > 1) {
      navigate(-1)
    } else if (boardingStop) {
      navigate(`/s/${encodeURIComponent(boardingStop.station)}`)
    } else {
      navigate('/')
    }
  }

  return (
    <main className="mx-auto w-full max-w-[920px] px-3.5 pt-3.5 sm:px-8 sm:pt-7">
      <div className="mb-2 flex items-center justify-between gap-2 px-1">
        <button
          type="button"
          onClick={goBack}
          className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-semibold text-zinc-600 hover:text-zinc-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d93a3e] sm:text-[13px] dark:text-zinc-300 dark:hover:text-white"
        >
          <ArrowLeft aria-hidden="true" className="h-4 w-4" />
          {boardingStop ? `Back to ${titleCase(boardingStop.station)} board` : 'All stations'}
        </button>

        {train && (
          <button
            type="button"
            onClick={share}
            aria-label="Share this train"
            className="nf-glow-accent inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full bg-[#d93a3e] px-3.5 text-xs font-semibold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d93a3e] sm:hidden"
          >
            <Share2 aria-hidden="true" className="h-3.5 w-3.5" />
            {shared ? 'Copied' : 'Share'}
          </button>
        )}
      </div>

      {trainQ.loading && (
        <div aria-live="polite" className="mt-3 space-y-2">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-12 animate-pulse rounded-2xl bg-zinc-900/8 dark:bg-white/8" />
          ))}
          <p className="sr-only">Loading train…</p>
        </div>
      )}

      {trainQ.error && (
        <div role="alert" className="nf-panel mt-3 rounded-3xl p-4">
          <p>Couldn&apos;t load timetable — check connection.</p>
          <button
            type="button"
            onClick={trainQ.reload}
            className="mt-2 min-h-[40px] rounded-full bg-[#d93a3e] px-4 text-sm font-semibold text-white"
          >
            Retry
          </button>
        </div>
      )}

      {train && (
        <>
          {/* Calm Header Card + Desktop Route Progress Strip */}
          <section className="nf-panel rounded-3xl p-4 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <h1 className="text-xl font-extrabold tracking-tight sm:text-3xl">
                  {train.trainNumber && (
                    <span className="font-mono tabular-nums">{train.trainNumber} · </span>
                  )}
                  {titleCase(train.origin)} to {titleCase(train.destination)}
                </h1>
                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-zinc-600 sm:text-[13.5px] dark:text-zinc-300">
                  <span>
                    {!isMetroLine(train.line) && (
                      <>
                        {patternLabel(train.pattern) || 'Service'}
                        {train.pattern && train.pattern !== 'S' && train.pattern !== 'F' ? ` (${train.pattern})` : ''}
                        {' · '}
                      </>
                    )}
                    {LINE_NAMES[train.line] ?? `Line ${train.line}`}
                  </span>
                  {!train.trainNumber && stops[0] && (
                    <span className="font-mono tabular-nums">· Departs {stops[0].time}</span>
                  )}
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <NoteChips note={train.note} showRawRemainder />
                  <SourcePill untracked={untracked} />
                  {shared && (
                    <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                      Link copied
                    </span>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={share}
                aria-label="Share this train"
                className="nf-glow-accent hidden min-h-[40px] shrink-0 items-center gap-2 rounded-full bg-[#d93a3e] px-4 text-sm font-semibold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d93a3e] sm:inline-flex"
              >
                <Share2 aria-hidden="true" className="h-4 w-4" />
                {shared ? 'Copied' : 'Share'}
              </button>
            </div>

            {/* Mobile Boarding Summary inside Header Card */}
            {boardingStop && (
              <div className="mt-3.5 rounded-2xl border border-[#d93a3e]/30 bg-[#d93a3e]/[0.08] px-3.5 py-2.5 text-xs lg:hidden dark:border-[#d93a3e]/40 dark:bg-[#d93a3e]/[0.12]">
                <p className="font-bold text-zinc-900 dark:text-zinc-50">
                  Board {titleCase(boardingStop.station)} at{' '}
                  <span className="font-mono tabular-nums">{boardingStop.time}</span>
                  {boardingStop.platform
                    ? ` · ${platformLabel(boardingStop.platform)}${boardingStop.side ? ` (${sideShort(boardingStop.side)})` : ''}`
                    : ''}
                </p>
                <p className="mt-0.5 text-zinc-600 dark:text-zinc-300">
                  {stops.length - 1 - boardingIndex}{' '}
                  {stops.length - 1 - boardingIndex === 1 ? 'stop' : 'stops'} to{' '}
                  {titleCase(train.destination)} · Arrives{' '}
                  <span className="font-mono tabular-nums">{stops[stops.length - 1]?.time}</span>
                </p>
              </div>
            )}

            {/* Desktop Horizontal Route Strip */}
            {stripStops.length > 1 && (
              <div className="mt-5 hidden md:block" aria-hidden="true">
                <div className="flex items-start">
                  {stripStops.map((s, i) => {
                    const isBoarding = stops.indexOf(s) === boardingIndex
                    return (
                      <div key={`${s.stationIndex}-${i}`} className="relative min-w-0 flex-1 text-center">
                        {i > 0 && (
                          <span className="absolute top-[5px] right-1/2 left-[-50%] h-0.5 bg-zinc-900/14 dark:bg-white/14" />
                        )}
                        <span
                          className={`relative z-10 mx-auto block h-3 w-3 rounded-full ${
                            isBoarding
                              ? 'bg-[#d93a3e] shadow-[0_0_12px_rgba(217,58,62,0.9)]'
                              : 'border-2 border-zinc-400 bg-white dark:border-zinc-500 dark:bg-zinc-900'
                          }`}
                        />
                        <span
                          className={`mt-1.5 block truncate px-1 text-xs ${
                            isBoarding
                              ? 'font-bold text-[#d93a3e] dark:text-[#f26d6d]'
                              : 'text-zinc-500 dark:text-zinc-400'
                          }`}
                        >
                          {titleCase(s.station)}
                        </span>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </section>

          {(trackable || untracked) && (
            <div className="nf-panel mt-3 flex items-start gap-2.5 rounded-2xl px-3.5 py-3 text-[12.5px] leading-relaxed text-zinc-600 lg:hidden dark:text-zinc-300">
              {trackable ? (
                <>
                  <span aria-hidden="true" className="nf-ring mt-[5px] text-zinc-500 dark:text-zinc-400" />
                  <p>
                    <b className="text-zinc-900 dark:text-zinc-50">Scheduled only.</b> Expected times, the train&apos;s position
                    and service notices will appear here once live status is connected.
                  </p>
                </>
              ) : (
                <>
                  <Info aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                  <p>{untracked} services aren&apos;t tracked live. All times are from the published timetable.</p>
                </>
              )}
            </div>
          )}

          <div className="mt-3.5 grid grid-cols-1 gap-4 sm:mt-4 lg:grid-cols-[260px_minmax(0,1fr)]">
            {/* Desktop Left Summary Column */}
            <aside className="order-2 space-y-4 lg:order-1" aria-label="Train summary">
              {(trackable || untracked) && (
                <div
                  className="nf-panel hidden rounded-3xl p-5 lg:block"
                  style={trackable ? { borderStyle: 'dashed' } : undefined}
                >
                  <h2 className="text-xs font-bold tracking-wider text-zinc-500 uppercase dark:text-zinc-400">Live status</h2>
                  {trackable ? (
                    <>
                      <p className="mt-2 flex items-center gap-1.5 text-[13.5px] font-semibold">
                        <span aria-hidden="true" className="h-[7px] w-[7px] rounded-full bg-[#8b8b94]" />
                        Scheduled only
                      </p>
                      <p className="mt-1.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
                        Position, delay and service notices will appear here once live status is connected.
                      </p>
                    </>
                  ) : (
                    <p className="mt-2 text-[12.5px] leading-relaxed text-zinc-600 dark:text-zinc-300">
                      Not available for {untracked} services.
                    </p>
                  )}
                </div>
              )}

              {boardingStop && (
                <div className="nf-panel hidden rounded-3xl p-5 lg:block">
                  <p className="text-[11px] font-bold tracking-wider text-[#d93a3e] uppercase dark:text-[#f26d6d]">
                    Your Journey
                  </p>
                  <p className="mt-1.5 text-lg font-bold">
                    Boarding at {titleCase(boardingStop.station)}
                  </p>
                  <p className="mt-0.5 font-mono text-sm font-bold text-[#3659d6] tabular-nums dark:text-[#7da0ff]">
                    {boardingStop.time}
                    {boardingStop.platform
                      ? ` · ${platformLabel(boardingStop.platform)}${boardingStop.side ? ` (${sideShort(boardingStop.side)})` : ''}`
                      : ''}
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
                    {stops.length - 1 - boardingIndex}{' '}
                    {stops.length - 1 - boardingIndex === 1 ? 'stop' : 'stops'} to{' '}
                    {titleCase(train.destination)} · Scheduled arrival{' '}
                    <span className="font-mono font-semibold tabular-nums">
                      {stops[stops.length - 1]?.time}
                    </span>
                    .
                  </p>
                </div>
              )}

              <div className="nf-panel rounded-3xl p-5">
                <h2 className="text-xs font-bold tracking-wider text-zinc-500 uppercase dark:text-zinc-400">
                  Run Details
                </h2>
                <dl className="mt-3 space-y-2 text-sm">
                  <div className="flex justify-between gap-3">
                    <dt className="text-zinc-500 dark:text-zinc-400">Train</dt>
                    <dd className="font-mono font-semibold tabular-nums">{train.trainNumber ?? 'Metro / Service'}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-zinc-500 dark:text-zinc-400">Stops</dt>
                    <dd className="font-semibold tabular-nums">{stops.length}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-zinc-500 dark:text-zinc-400">Duration</dt>
                    <dd className="font-semibold tabular-nums">
                      {durationMin > 0
                        ? `${Math.floor(durationMin / 60) > 0 ? `${Math.floor(durationMin / 60)}h ` : ''}${durationMin % 60}m`
                        : '—'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-zinc-500 dark:text-zinc-400">Pattern</dt>
                    <dd className="font-semibold">{train.pattern || '—'}</dd>
                  </div>
                </dl>
              </div>
            </aside>

            {/* Clean Stop-by-Stop Timeline */}
            <section
              className="nf-panel order-1 overflow-hidden rounded-3xl pb-1.5 lg:order-2"
              aria-label="Stop timetable"
            >
              <div
                aria-hidden="true"
                className={`grid items-center gap-2.5 border-b border-zinc-900/6 px-3.5 py-2.5 text-[10.5px] font-extrabold tracking-[0.08em] text-zinc-500 uppercase sm:px-5 dark:border-white/8 dark:text-zinc-400 ${timelineCols}`}
              >
                <span className="text-right">Sched.</span>
                <span />
                <span>
                  Station<span className="sm:hidden">{hasPlatforms ? ' · platform' : ''}</span>
                </span>
                <span className="hidden text-right sm:block">{hasPlatforms ? 'Platform' : ''}</span>
                {trackable && (
                  <span className="text-right">
                    <span className="sm:hidden">Exp.</span>
                    <span className="hidden sm:inline">Expected</span>
                  </span>
                )}
              </div>

              {hiddenBefore > 0 && (
                <button
                  type="button"
                  onClick={() => setShowEarlier(true)}
                  className="flex min-h-[44px] w-full items-center gap-1.5 border-b border-zinc-900/6 px-3.5 text-left text-[12.5px] font-semibold text-zinc-600 hover:bg-zinc-900/[0.03] focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#d93a3e] sm:px-5 dark:border-white/8 dark:text-zinc-300 dark:hover:bg-white/[0.03]"
                >
                  <ChevronDown aria-hidden="true" className="h-3.5 w-3.5" />
                  Show {hiddenBefore} earlier stops · from {titleCase(stops[0].station)}{' '}
                  <span className="font-mono tabular-nums">{stops[0].time}</span>
                </button>
              )}

              <ol className="relative">
                <span
                  aria-hidden="true"
                  className="absolute top-4 bottom-4 left-[82px] w-px bg-zinc-900/12 sm:left-[102px] dark:bg-white/12"
                />
                {stops.map((stop, i) => {
                  if (i < hiddenBefore) return null
                  const highlighted = i === boardingIndex
                  const passed = boardingIndex > 0 && i < boardingIndex
                  const major = MAJOR_STATIONS.has(stop.station)
                  const isFirst = i === 0
                  const isLast = i === stops.length - 1
                  const tag = highlighted
                    ? 'Your station'
                    : isFirst
                      ? 'Starts here'
                      : isLast
                        ? 'Ends here'
                        : ''
                  const platform = stop.platform
                    ? `${platformLabel(stop.platform)}${stop.side ? ` · ${sideShort(stop.side)}` : ''}`
                    : ''

                  return (
                    <li key={`${stop.stationIndex}-${stop.minutes}-${i}`}>
                      <Link
                        to={`/s/${encodeURIComponent(stop.station)}`}
                        aria-current={highlighted ? 'true' : undefined}
                        aria-label={`${stop.time} ${titleCase(stop.station)}${stop.platform ? `, ${platformLabel(stop.platform)}` : ''} — view departures`}
                        className={`grid min-h-[48px] items-center gap-2.5 px-3.5 py-2 transition-colors hover:bg-zinc-900/[0.03] focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#d93a3e] sm:px-5 dark:hover:bg-white/[0.03] ${timelineCols} ${
                          highlighted ? 'bg-[#d93a3e]/[0.08] dark:bg-[#d93a3e]/[0.14]' : ''
                        } ${passed ? 'opacity-55' : ''}`}
                      >
                        <span className="text-right font-mono text-[13.5px] font-bold tabular-nums sm:text-[14.5px]">
                          {stop.time}
                        </span>

                        <span
                          aria-hidden="true"
                          className={`relative z-10 mx-auto h-3 w-3 rounded-full border-2 ${
                            highlighted
                              ? 'border-[#d93a3e] bg-[#d93a3e] shadow-[0_0_10px_rgba(217,58,62,0.85)]'
                              : 'border-zinc-400 bg-white dark:border-zinc-500 dark:bg-zinc-950'
                          }`}
                        />

                        <span className="min-w-0">
                          <span
                            className={`text-[14.5px] sm:text-[15px] ${
                              major || highlighted ? 'font-extrabold' : 'font-medium'
                            }`}
                          >
                            {titleCase(stop.station)}
                          </span>
                          {tag && (
                            <span
                              className={`block text-[11px] font-semibold sm:ml-2 sm:inline ${
                                highlighted
                                  ? 'text-[#d93a3e] dark:text-[#f26d6d]'
                                  : 'text-zinc-500 dark:text-zinc-400'
                              }`}
                            >
                              {tag}
                            </span>
                          )}
                          {platform && (
                            <span className="block font-mono text-[11.5px] font-semibold text-zinc-600 tabular-nums sm:hidden dark:text-zinc-300">
                              {platform}
                            </span>
                          )}
                        </span>

                        <span className="hidden text-right font-mono text-xs font-semibold text-zinc-600 tabular-nums sm:block dark:text-zinc-300">
                          {platform}
                        </span>

                        {trackable && (
                          <span aria-hidden="true" className="text-right text-zinc-400 dark:text-zinc-500">
                            —
                          </span>
                        )}
                      </Link>
                    </li>
                  )
                })}
              </ol>
            </section>
          </div>
        </>
      )}
    </main>
  )
}
