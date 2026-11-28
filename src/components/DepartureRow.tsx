import { Link } from 'react-router-dom'
import type { BoardDeparture } from '../lib/board'
import { lineShortName, patternLabel, platformLabel, titleCase } from '../lib/format'
import { sideShort } from '../lib/major'
import { generalDaysLabel, runningDaysLabel, type DepartureService } from '../lib/service'
import { isMetroLine } from '../lib/stations'
import { formatMinutes } from '../lib/time'
import { LivePlaceholder } from './LiveStatus'

export type MergedBoardDeparture = BoardDeparture & { lineCode: string; instanceIndex: number }

// Western and Central are the default reading at their stations; other lines
// are named on shared boards so a Harbour train at Andheri is recognisable.
const UNQUALIFIED_LINES = new Set(['W', 'C'])

const ICON = 'h-3 w-3 shrink-0 fill-none stroke-current'

function FastIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={ICON} strokeWidth={2.6} strokeLinecap="square">
      <path d="m5 6 6 6-6 6M13 6l6 6-6 6" />
    </svg>
  )
}

function SnowIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-[11px] w-[11px] shrink-0 fill-none stroke-current" strokeWidth={2} strokeLinecap="round">
      <path d="M12 2v20M4.5 6.5l15 11M19.5 6.5l-15 11" />
    </svg>
  )
}

function VenusIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-[11px] w-[11px] shrink-0 fill-none stroke-current" strokeWidth={2.6} strokeLinecap="round">
      <circle cx="12" cy="9" r="5.5" />
      <path d="M12 14.5V22M8.5 18.5h7" />
    </svg>
  )
}

function SeatIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={ICON} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M7 3v10h10v8M7 13l-2 8" />
    </svg>
  )
}

function CalendarIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={ICON} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M3 10h18M8 3v4M16 3v4" />
    </svg>
  )
}

function duration(min: number): string {
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)}h ${min % 60}m`
}

const stopsText = (n: number) => `${n} ${n === 1 ? 'stop' : 'stops'}`

const NOTE_TONE = {
  ok: 'text-emerald-700 dark:text-emerald-400',
  day: 'text-amber-700 dark:text-amber-400',
  ladies: 'text-pink-700 dark:text-pink-400',
  ac: 'text-cyan-700 dark:text-cyan-400',
  muted: 'font-medium text-zinc-600 dark:text-zinc-400',
}

export default function DepartureRow({
  dep,
  service,
  stationName,
  multiLineBoard = false,
  countdown,
  nextScheduled = false,
  livePlaceholder = false,
}: {
  dep: MergedBoardDeparture
  /** How this train runs on its own day (departureService). */
  service: DepartureService
  stationName: string
  multiLineBoard?: boolean
  countdown: string
  nextScheduled?: boolean
  livePlaceholder?: boolean
}) {
  const [trainLine, seq] = dep.trainId.split(':')
  const label = isMetroLine(dep.lineCode) ? '' : patternLabel(dep.pattern)
  const isFast = label === 'Fast'
  const { note, runs, ac, ladies, general } = service
  const when = dep.tomorrow ? 'tomorrow' : 'today'
  const startsHere = dep.origin === stationName
  const doorSide = sideShort(dep.side)
  const lineHint = multiLineBoard && !UNQUALIFIED_LINES.has(dep.lineCode) ? lineShortName(dep.lineCode) : ''
  const destination = titleCase(dep.destination)
  const reach =
    dep.arrivalMinutes !== null && dep.stopsAhead !== null
      ? {
          time: formatMinutes(dep.arrivalMinutes),
          stops: stopsText(dep.stopsAhead),
          duration: duration((dep.arrivalMinutes - dep.minutes + 1440) % 1440),
        }
      : null
  const route = `${titleCase(dep.origin)} → ${destination}${lineHint ? ` · ${lineHint}` : ''}`
  const dim = runs ? '' : 'opacity-50'

  const days = runningDaysLabel(note)
  const notes: { text: string; tone: keyof typeof NOTE_TONE; icon?: 'seat' | 'calendar'; strong?: boolean }[] = []
  if (startsHere) notes.push({ text: 'Starts here', tone: 'ok', icon: 'seat' })
  if (!runs) notes.push({ text: `Doesn't run ${when}${days ? ` · ${days}` : ''}`, tone: 'day', icon: 'calendar', strong: true })
  else if (days) notes.push({ text: days, tone: 'day', icon: 'calendar' })
  if (general) notes.push({ text: note.ac ? `Non-AC ${when}` : `General ${when}`, tone: 'day' })
  else {
    const generalDays = generalDaysLabel(note)
    if (generalDays) notes.push({ text: generalDays, tone: note.ac ? 'ac' : 'ladies' })
  }
  if (note.cars) notes.push({ text: note.cars, tone: 'muted' })
  if (note.ladiesCoaches) notes.push({ text: note.ladiesCoaches, tone: 'muted' })
  if (note.extra) notes.push({ text: note.extra, tone: 'muted' })

  const kinds = [label, ac && 'AC', ladies && 'Ladies Special'].filter(Boolean).join(', ')
  const ariaLabel = [
    `${formatMinutes(dep.minutes)}${dep.tomorrow ? ' tomorrow' : ''} to ${destination}`,
    kinds,
    dep.trainNumber && `train ${dep.trainNumber}`,
    reach && `reaches ${reach.time}, ${reach.stops}`,
    ...notes.map((n) => n.text),
    dep.platform && platformLabel(dep.platform),
    nextScheduled && 'next scheduled',
  ]
    .filter(Boolean)
    .join(', ')

  return (
    <li>
      <Link
        to={`/train/${trainLine}/${seq}?from=${dep.lineCode}:${dep.instanceIndex}`}
        className="nf-row grid min-h-[60px] grid-cols-[60px_minmax(0,1fr)_auto] items-center gap-2.5 py-3 pr-3.5 pl-4 transition-colors hover:bg-zinc-900/[0.025] focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#d93a3e] sm:grid-cols-[78px_minmax(0,1fr)_150px_minmax(64px,auto)] sm:gap-4 sm:py-3.5 sm:pr-6 sm:pl-[26px] dark:hover:bg-white/[0.025]"
        aria-label={ariaLabel}
      >
        {ladies && <span aria-hidden="true" className={`nf-fx ${ac ? 'nf-fx-ladies-low' : 'nf-fx-ladies'} ${dim}`} />}
        {isFast && <span aria-hidden="true" className={`nf-fx nf-fx-fast ${dim}`} />}
        {ac && <span aria-hidden="true" className={`nf-fx nf-fx-ac ${dim}`} />}

        <span className={`shrink-0 ${dim}`}>
          <span className="block font-mono text-[17.5px] leading-tight font-bold tracking-tight tabular-nums sm:text-[19px]">
            {formatMinutes(dep.minutes)}
          </span>
          {dep.tomorrow ? (
            <span className="block text-[11px] text-zinc-500 dark:text-zinc-400">tomorrow</span>
          ) : countdown ? (
            <span className="block text-[11.5px] font-semibold text-emerald-700 dark:text-emerald-400">{countdown}</span>
          ) : null}
        </span>

        <span className="min-w-0">
          <span className={`block ${dim}`}>
            <span className="text-[15.5px] font-semibold sm:text-base">{destination}</span>
            {isFast ? (
              <span className="ml-2 inline-flex items-center gap-0.5 align-[1px] text-xs font-bold text-[#c2410c] dark:text-[#fb923c]">
                <FastIcon />
                Fast
              </span>
            ) : label ? (
              <span className="ml-2 align-[1px] text-xs font-medium text-zinc-500 dark:text-[#8b8b94]">{label}</span>
            ) : null}
            {ac && (
              <span className="ml-2 inline-flex items-center gap-0.5 align-[1px] text-xs font-bold text-[#0e7490] dark:text-[#22d3ee]">
                <SnowIcon />
                AC
              </span>
            )}
            {ladies && (
              <span className="ml-2 inline-flex items-center gap-[3px] align-[1px] text-xs font-bold text-[#be185d] dark:text-[#f9a8d4]">
                <VenusIcon />
                Ladies
              </span>
            )}
          </span>

          <span className={`mt-0.5 block truncate text-xs text-zinc-600 sm:text-[13px] dark:text-zinc-400 ${dim}`}>
            <span className="sm:hidden">
              {reach ? (
                <>
                  Reaches{' '}
                  <b className="font-mono font-bold text-zinc-900 tabular-nums dark:text-zinc-100">{reach.time}</b> ·{' '}
                  {reach.stops}
                  {dep.trainNumber && (
                    <>
                      {' · '}
                      <span className="font-mono tabular-nums">{dep.trainNumber}</span>
                    </>
                  )}
                  {lineHint ? ` · ${lineHint}` : ''}
                </>
              ) : (
                <>
                  {dep.trainNumber && (
                    <>
                      <span className="font-mono tabular-nums">{dep.trainNumber}</span>
                      {' · '}
                    </>
                  )}
                  {route}
                </>
              )}
            </span>
            <span className="hidden sm:inline">
              {dep.trainNumber && (
                <>
                  <span className="font-mono tabular-nums">{dep.trainNumber}</span>
                  {' · '}
                </>
              )}
              {route}
            </span>
          </span>

          {notes.length > 0 && (
            <span className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs font-semibold">
              {notes.map((n) => (
                <span key={n.text} className={`inline-flex items-center gap-1 ${NOTE_TONE[n.tone]} ${n.strong ? 'font-bold' : dim}`}>
                  {n.icon === 'seat' ? <SeatIcon /> : n.icon === 'calendar' ? <CalendarIcon /> : null}
                  {n.text}
                </span>
              ))}
            </span>
          )}
          {livePlaceholder && <LivePlaceholder />}
        </span>

        <span className={`hidden text-right sm:block ${dim}`}>
          {reach && (
            <>
              <span className="block truncate text-[11px] text-zinc-500 dark:text-[#8b8b94]">Reaches {destination}</span>
              <span className="block font-mono text-[15px] font-bold tabular-nums">{reach.time}</span>
              <span className="block text-[11px] whitespace-nowrap text-zinc-500 dark:text-[#8b8b94]">
                {reach.stops} · {reach.duration}
              </span>
            </>
          )}
        </span>

        {dep.platform ? (
          <span className={`shrink-0 text-right ${dim}`}>
            <span className="block font-mono text-base leading-tight font-bold text-[#3659d6] tabular-nums sm:text-[17px] dark:text-[#7da0ff]">
              PF {dep.platform.replace(/\|/g, '/')}
            </span>
            {doorSide && (
              <span className="mt-0.5 block text-[10.5px] font-medium text-zinc-500 dark:text-[#8b8b94]">{doorSide}</span>
            )}
          </span>
        ) : (
          <span />
        )}
      </Link>
    </li>
  )
}
