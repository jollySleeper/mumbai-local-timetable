import { ChevronRight, Star } from 'lucide-react'
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useJson } from '../hooks/useJson'
import { dedupeDepartures, departingTrains, selectNext } from '../lib/board'
import { getDepartures } from '../lib/data'
import { isFavourite, useFavourites, type FavRoute } from '../lib/favourites'
import { titleCase } from '../lib/format'
import { departureCluster, directionGroups, type UnifiedStation } from '../lib/stations'
import { formatMinutes, nowMinutesIST } from '../lib/time'

export default function DestinationGroups({
  station,
  variant = 'panel',
}: {
  station: UnifiedStation
  variant?: 'panel' | 'inline'
}) {
  const groups = useMemo(() => directionGroups(station), [station])
  const [favs, toggleFav] = useFavourites()

  // Quietly load departures for this station so each corridor row can preview its next scheduled train.
  const depsQ = useJson(async () => {
    const perInst = await Promise.all(
      station.instances.map(async (inst) => {
        const file = await getDepartures(inst.lineCode, inst.stationIndex)
        return file.departures.map((d) => ({ ...d, lineCode: inst.lineCode }))
      }),
    )
    return perInst.flat()
  }, [station.name])

  const nextByCluster = useMemo(() => {
    const map = new Map<string, string>()
    if (!depsQ.data) return map
    const now = nowMinutesIST()
    const byLine = new Map(station.instances.map((i) => [i.lineCode, i]))
    const boardable = departingTrains(dedupeDepartures(depsQ.data), station.name)

    for (const g of groups) {
      const inCluster = boardable.filter((d) => {
        const inst = byLine.get(d.lineCode)
        return inst ? departureCluster(inst, d.destinationIndex) === g.cluster : false
      })
      const next = selectNext(inCluster, now, 1)[0]
      if (next) map.set(g.slug, formatMinutes(next.minutes))
    }
    return map
  }, [depsQ.data, station, groups])

  if (variant === 'inline') {
    return (
      <div className="my-2 rounded-2xl border border-[#d93a3e]/30 bg-zinc-900/[0.035] p-3 sm:p-4 dark:border-[#d93a3e]/35 dark:bg-white/[0.04]">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-1">
          <p className="text-[11.5px] font-bold tracking-wider text-zinc-600 uppercase dark:text-zinc-300">
            Directions from {titleCase(station.name)}
          </p>
          <p className="text-[11.5px] text-zinc-500 dark:text-zinc-400">Terminating arrivals hidden</p>
        </div>

        <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
          {groups.map((g) => {
            const route: FavRoute = { stationName: station.name, cluster: g.cluster, slug: g.slug, label: g.label }
            const starred = isFavourite(favs, station.name, g.slug)
            const badges = [...new Set(g.directions.map((d) => d.instance.badge))]
            const nextTime = nextByCluster.get(g.slug)
            return (
              <li
                key={g.slug}
                className="flex items-center rounded-xl border border-zinc-900/8 bg-white/80 pl-3.5 pr-1.5 dark:border-white/10 dark:bg-zinc-950/65"
              >
                <Link
                  to={`/board/${encodeURIComponent(station.name)}/${g.slug}`}
                  className="flex min-h-[48px] min-w-0 flex-1 items-center justify-between gap-2 py-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d93a3e]"
                  aria-label={`Trains from ${titleCase(station.name)} towards ${g.label}`}
                >
                  <span className="min-w-0">
                    <span className="block truncate text-[14.5px] font-semibold">Towards {g.label}</span>
                    <span className="block text-[11.5px] text-zinc-500 dark:text-zinc-400">{badges.join(' · ')}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1">
                    {nextTime && (
                      <span className="font-mono text-xs font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
                        {nextTime}
                      </span>
                    )}
                    <ChevronRight aria-hidden="true" className="h-4 w-4 text-zinc-400" />
                  </span>
                </Link>
                <button
                  type="button"
                  aria-label={
                    starred
                      ? `Remove saved route ${titleCase(station.name)} to ${g.label}`
                      : `Save route ${titleCase(station.name)} to ${g.label}`
                  }
                  aria-pressed={starred}
                  onClick={() => toggleFav(route)}
                  className="flex min-h-[40px] min-w-[38px] shrink-0 items-center justify-center rounded-lg text-[#f5a524] hover:bg-zinc-900/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d93a3e] dark:hover:bg-white/8"
                >
                  <Star aria-hidden="true" className="h-4 w-4" fill={starred ? 'currentColor' : 'none'} />
                </button>
              </li>
            )
          })}
        </ul>
      </div>
    )
  }

  return (
    <div className="nf-panel rounded-3xl p-4 sm:p-5">
      <p className="px-1 pb-2 text-xs font-bold tracking-[0.14em] text-zinc-500 uppercase dark:text-zinc-400">
        Choose direction
      </p>
      <ul className="divide-y divide-zinc-900/6 dark:divide-white/8">
        {groups.map((g) => {
          const route: FavRoute = { stationName: station.name, cluster: g.cluster, slug: g.slug, label: g.label }
          const starred = isFavourite(favs, station.name, g.slug)
          const badges = [...new Set(g.directions.map((d) => d.instance.badge))]
          const nextTime = nextByCluster.get(g.slug)
          return (
            <li key={g.slug} className="flex items-center">
              <Link
                to={`/board/${encodeURIComponent(station.name)}/${g.slug}`}
                className="flex min-h-[56px] flex-1 items-center gap-3 py-2 pr-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d93a3e]"
                aria-label={`Trains from ${titleCase(station.name)} towards ${g.label}`}
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-[17px] font-semibold">Towards {g.label}</span>
                  <span className="block text-xs text-zinc-500 dark:text-zinc-400">{badges.join(' · ')}</span>
                </span>
                {nextTime && (
                  <span className="font-mono text-xs font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
                    Next {nextTime}
                  </span>
                )}
                <ChevronRight aria-hidden="true" className="h-5 w-5 shrink-0 text-zinc-400" />
              </Link>
              <button
                type="button"
                aria-label={
                  starred
                    ? `Remove saved route ${titleCase(station.name)} to ${g.label}`
                    : `Save route ${titleCase(station.name)} to ${g.label}`
                }
                aria-pressed={starred}
                onClick={() => toggleFav(route)}
                className="min-h-[44px] shrink-0 px-2.5 text-[#f5a524] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d93a3e]"
              >
                <Star aria-hidden="true" className="h-5 w-5" fill={starred ? 'currentColor' : 'none'} />
              </button>
            </li>
          )
        })}
      </ul>
      <p className="px-1 pt-3 text-xs text-zinc-500 dark:text-zinc-400">
        Trains terminating at {titleCase(station.name)} are arrivals and are not shown on departure boards.
      </p>
    </div>
  )
}
