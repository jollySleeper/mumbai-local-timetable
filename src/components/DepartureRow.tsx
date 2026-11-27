import { Link } from 'react-router-dom'
import type { BoardDeparture } from '../lib/board'
import { lineShortName, patternLabel, platformLabel, titleCase } from '../lib/format'
import { sideShort } from '../lib/major'
import { isMetroLine } from '../lib/stations'
import { formatMinutes } from '../lib/time'
import { LivePlaceholder } from './LiveStatus'
import NoteChips, { isAC } from './NoteChips'

export type MergedBoardDeparture = BoardDeparture & { lineCode: string; instanceIndex: number }

// Western and Central are the default reading at their stations; other lines
// are named on shared boards so a Harbour train at Andheri is recognisable.
const UNQUALIFIED_LINES = new Set(['W', 'C'])

export default function DepartureRow({
  dep,
  stationName,
  multiLineBoard = false,
  countdown,
  nextScheduled = false,
  livePlaceholder = false,
}: {
  dep: MergedBoardDeparture
  stationName: string
  multiLineBoard?: boolean
  countdown: string
  nextScheduled?: boolean
  livePlaceholder?: boolean
}) {
  const [trainLine, seq] = dep.trainId.split(':')
  const label = isMetroLine(dep.lineCode) ? '' : patternLabel(dep.pattern)
  const isFast = label === 'Fast'
  const rawPat = dep.pattern.trim()
  const fastBadgeText = isFast && rawPat !== 'F' ? `Fast · ${rawPat}` : 'Fast'
  const ac = isAC(dep.note)
  const startsHere = dep.origin === stationName
  const doorSide = sideShort(dep.side)
  const lineHint = multiLineBoard && !UNQUALIFIED_LINES.has(dep.lineCode) ? lineShortName(dep.lineCode) : undefined

  return (
    <li>
      <Link
        to={`/train/${trainLine}/${seq}?from=${dep.lineCode}:${dep.instanceIndex}`}
        className={`grid min-h-[60px] grid-cols-[64px_minmax(0,1fr)_auto] items-center gap-3 px-4 py-2.5 transition-colors hover:bg-zinc-900/[0.025] focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#d93a3e] sm:grid-cols-[76px_minmax(0,1fr)_auto] sm:gap-4 sm:px-6 sm:py-3 dark:hover:bg-white/[0.025] ${
          nextScheduled
            ? 'border-l-[3.5px] border-l-[#d93a3e] bg-[#d93a3e]/[0.045] dark:bg-[#d93a3e]/[0.09]'
            : 'border-l-[3.5px] border-l-transparent'
        }`}
        aria-label={`${formatMinutes(dep.minutes)} to ${titleCase(dep.destination)}${dep.trainNumber ? `, train ${dep.trainNumber}` : ''}${startsHere ? ', starts here' : ''}${nextScheduled ? ', next scheduled' : ''}`}
      >
        <span className="shrink-0">
          <span className="block font-mono text-[17.5px] leading-tight font-bold tracking-tight tabular-nums sm:text-[19px]">
            {formatMinutes(dep.minutes)}
          </span>
          {dep.tomorrow ? (
            <span className="block text-[11px] text-zinc-500 dark:text-zinc-400">tomorrow</span>
          ) : countdown ? (
            <span className="block text-[11.5px] font-semibold text-emerald-700 dark:text-emerald-400">
              {countdown}
            </span>
          ) : null}
        </span>

        <span className="min-w-0">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-[15.5px] font-semibold sm:text-base">{titleCase(dep.destination)}</span>
            {isFast ? (
              <span className="nf-pill-fast inline-flex rounded-full px-2 py-0.5 text-[10.5px] font-bold tracking-wide uppercase">
                {fastBadgeText}
              </span>
            ) : label ? (
              <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">{label}</span>
            ) : null}
            {ac && (
              <span className="nf-pill-ac inline-flex rounded-full px-2 py-0.5 text-[10.5px] font-bold">
                ❄ AC
              </span>
            )}
            {startsHere && (
              <span className="nf-pill-origin inline-flex rounded-full px-2 py-0.5 text-[10.5px] font-bold">
                Starts here
              </span>
            )}
            <NoteChips note={dep.note} hideAC />
          </span>

          <span className="mt-0.5 block truncate text-xs text-zinc-600 sm:text-[13px] dark:text-zinc-400">
            {dep.trainNumber && <span className="font-mono tabular-nums">{dep.trainNumber} · </span>}
            {titleCase(dep.origin)} — {titleCase(dep.destination)}
            {lineHint ? ` · ${lineHint}` : ''}
          </span>
          {livePlaceholder && <LivePlaceholder />}
        </span>

        {dep.platform ? (
          <span className="shrink-0 text-right">
            <span className="block font-mono text-base leading-tight font-bold text-[#3659d6] tabular-nums sm:text-[17.5px] dark:text-[#7da0ff]">
              PF {dep.platform.replace(/\|/g, '/')}
            </span>
            {doorSide && (
              <span className="block text-[10.5px] font-medium text-zinc-500 dark:text-zinc-400">
                {doorSide}
              </span>
            )}
            <span className="sr-only">{platformLabel(dep.platform)}</span>
          </span>
        ) : (
          <span />
        )}
      </Link>
    </li>
  )
}
