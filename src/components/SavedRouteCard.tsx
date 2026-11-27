import { ArrowLeftRight, ChevronRight, Star } from 'lucide-react'
import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useJson } from '../hooks/useJson'
import { dedupeDepartures, departingTrains, relativeFor, selectNext } from '../lib/board'
import { getDepartures } from '../lib/data'
import type { FavRoute } from '../lib/favourites'
import { patternLabel, titleCase } from '../lib/format'
import { sideShort } from '../lib/major'
import { departureCluster, findReturnRoute, type UnifiedStation } from '../lib/stations'
import { formatMinutes } from '../lib/time'
import { isAC } from './NoteChips'

export function SavedRoutePill({
  fav,
  unified,
  now,
}: {
  fav: FavRoute
  unified: UnifiedStation[]
  now: number
}) {
  const station = useMemo(() => unified.find((s) => s.name === fav.stationName), [unified, fav.stationName])

  const nextQ = useJson(async () => {
    if (!station) return null
    const perInst = await Promise.all(
      station.instances.map(async (inst) => {
        const file = await getDepartures(inst.lineCode, inst.stationIndex)
        return file.departures.map((d) => ({ ...d, lineCode: inst.lineCode }))
      }),
    )
    const byLine = new Map(station.instances.map((i) => [i.lineCode, i]))
    const deps = departingTrains(dedupeDepartures(perInst.flat()), station.name).filter((d) => {
      const inst = byLine.get(d.lineCode)
      return inst ? departureCluster(inst, d.destinationIndex) === fav.cluster : false
    })
    return deps
  }, [station?.name, fav.cluster])

  const nextTrain = useMemo(() => {
    if (!nextQ.data) return null
    return selectNext(nextQ.data, now, 1)[0] ?? null
  }, [nextQ.data, now])

  return (
    <Link
      to={`/board/${encodeURIComponent(fav.stationName)}/${fav.slug}`}
      className="nf-panel inline-flex min-h-[40px] items-center gap-2 rounded-full px-3.5 py-1.5 text-[13px] font-medium hover:border-[#d93a3e]/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d93a3e]"
    >
      <Star aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-[#f5a524]" fill="currentColor" />
      <span className="truncate">
        {titleCase(fav.stationName)} → {fav.label}
      </span>
      {nextTrain && (
        <span className="font-mono text-xs font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
          {formatMinutes(nextTrain.minutes)}
        </span>
      )}
    </Link>
  )
}

export default function SavedRouteCard({
  fav,
  unified,
  now,
  onToggle,
}: {
  fav: FavRoute
  unified: UnifiedStation[]
  now: number
  onToggle: (route: FavRoute) => void
}) {
  const navigate = useNavigate()
  const station = useMemo(() => unified.find((s) => s.name === fav.stationName), [unified, fav.stationName])
  const returnTarget = useMemo(() => findReturnRoute(unified, fav), [unified, fav])

  const depsQ = useJson(async () => {
    if (!station) return []
    const perInst = await Promise.all(
      station.instances.map(async (inst) => {
        const file = await getDepartures(inst.lineCode, inst.stationIndex)
        return file.departures.map((d) => ({ ...d, lineCode: inst.lineCode }))
      }),
    )
    const byLine = new Map(station.instances.map((i) => [i.lineCode, i]))
    return departingTrains(dedupeDepartures(perInst.flat()), station.name).filter((d) => {
      const inst = byLine.get(d.lineCode)
      return inst ? departureCluster(inst, d.destinationIndex) === fav.cluster : false
    })
  }, [station?.name, fav.cluster])

  const upcoming = useMemo(() => {
    if (!depsQ.data) return []
    return selectNext(depsQ.data, now, 3)
  }, [depsQ.data, now])

  const badges = station ? station.badges.join(' · ') : ''

  return (
    <article className="nf-panel flex flex-col rounded-3xl p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <Link
            to={`/board/${encodeURIComponent(fav.stationName)}/${fav.slug}`}
            className="group inline-flex items-center gap-1 text-lg font-bold tracking-tight hover:text-[#d93a3e] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d93a3e] dark:hover:text-[#f26d6d]"
          >
            <span>
              {titleCase(fav.stationName)} → {fav.label}
            </span>
            <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 opacity-50 transition-transform group-hover:translate-x-0.5" />
          </Link>
          {badges && <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">{badges}</p>}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {returnTarget && (
            <button
              type="button"
              onClick={() => navigate(`/board/${encodeURIComponent(returnTarget.stationName)}/${returnTarget.slug}`)}
              aria-label={`Flip return commute: ${titleCase(returnTarget.stationName)} towards ${returnTarget.label}`}
              title={`Return: ${titleCase(returnTarget.stationName)} → ${returnTarget.label}`}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-zinc-900/10 bg-zinc-900/4 px-3 text-xs font-semibold text-zinc-700 hover:bg-zinc-900/8 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d93a3e] dark:border-white/12 dark:bg-white/6 dark:text-zinc-200 dark:hover:bg-white/12"
            >
              <ArrowLeftRight aria-hidden="true" className="h-3.5 w-3.5" />
              Flip
            </button>
          )}
          <button
            type="button"
            onClick={() => onToggle(fav)}
            aria-label={`Remove saved route ${titleCase(fav.stationName)} to ${fav.label}`}
            className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-full text-[#f5a524] hover:bg-zinc-900/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d93a3e] dark:hover:bg-white/10"
          >
            <Star aria-hidden="true" className="h-4.5 w-4.5" fill="currentColor" />
          </button>
        </div>
      </div>

      <div className="mt-4 flex-1 border-t border-zinc-900/8 pt-3 dark:border-white/8">
        {depsQ.loading && <p className="py-2 text-xs text-zinc-500">Loading next departures…</p>}
        {!depsQ.loading && upcoming.length === 0 && (
          <p className="py-2 text-xs text-zinc-500">No upcoming departures found.</p>
        )}
        {upcoming.length > 0 && (
          <ul className="space-y-2">
            {upcoming.map((d, i) => {
              const rel = relativeFor(d.minutes, now, d.tomorrow)
              const pat = patternLabel(d.pattern)
              const ac = isAC(d.note)
              const startsHere = d.origin === fav.stationName
              return (
                <li key={`${d.trainId}-${d.minutes}-${i}`} className="flex items-center justify-between gap-2 text-sm">
                  <div className="shrink-0">
                    <span className="font-mono font-bold tabular-nums">{formatMinutes(d.minutes)}</span>
                    {rel && (
                      <span className="ml-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                        {rel}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1 truncate text-xs text-zinc-600 dark:text-zinc-300">
                    {titleCase(d.destination)} · {pat || 'Service'}
                    {ac ? ' · AC' : ''}
                    {startsHere ? ' · Starts here' : ''}
                  </div>
                  {d.platform && (
                    <span className="shrink-0 font-mono text-xs font-bold text-[#3659d6] tabular-nums dark:text-[#7da0ff]">
                      PF {d.platform.replace(/\|/g, '/')}
                      {d.side ? ` ${sideShort(d.side)}` : ''}
                    </span>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <div className="mt-3 pt-1">
        <Link
          to={`/board/${encodeURIComponent(fav.stationName)}/${fav.slug}`}
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#d93a3e] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d93a3e] dark:text-[#f26d6d]"
        >
          Open full departure board
          <ChevronRight aria-hidden="true" className="h-3.5 w-3.5" />
        </Link>
      </div>
    </article>
  )
}
