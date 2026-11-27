import { ArrowUpDown, ChevronRight, Route } from 'lucide-react'
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { titleCase } from '../lib/format'

function readLastStation(): string | null {
  try {
    const raw = localStorage.getItem('tt-last-station')
    return raw ? ((JSON.parse(raw) as { stationName?: string }).stationName ?? null) : null
  } catch {
    return null
  }
}

/** Journey planner (A → B) placeholder: the space is reserved, the feature isn't built yet. */
export default function Journey() {
  const lastStation = useMemo(readLastStation, [])
  const fieldClass =
    'flex min-h-[48px] items-center gap-3 rounded-2xl border border-zinc-900/10 bg-white/70 px-4 text-[15px] dark:border-white/10 dark:bg-white/5'

  return (
    <main className="mx-auto w-full max-w-[920px] px-3.5 pt-4 sm:px-8 sm:pt-8">
      <h1 className="mx-1 mb-3 text-2xl font-extrabold tracking-tight sm:text-3xl">Journey</h1>

      <section aria-label="Journey planner (not available yet)" className="nf-panel rounded-3xl p-3.5 opacity-55 sm:p-5">
        <div className="relative grid grid-cols-1 items-center gap-2 sm:grid-cols-[1fr_44px_1fr]">
          <div className={fieldClass}>
            <span className="w-9 text-xs text-zinc-500 dark:text-zinc-400">From</span>
            <span className="text-zinc-500 dark:text-zinc-400">Station</span>
          </div>
          <span
            aria-hidden="true"
            className="absolute top-[34px] right-3 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-zinc-900/10 bg-white/80 sm:static sm:h-11 sm:w-11 dark:border-white/12 dark:bg-zinc-900/80"
          >
            <ArrowUpDown className="h-4 w-4 sm:rotate-90" />
          </span>
          <div className={fieldClass}>
            <span className="w-9 text-xs text-zinc-500 dark:text-zinc-400">To</span>
            <span className="text-zinc-500 dark:text-zinc-400">Station</span>
          </div>
        </div>
      </section>

      <section className="nf-panel mt-3 rounded-3xl px-5 py-6 text-center">
        <Route aria-hidden="true" className="mx-auto h-5 w-5 text-zinc-500 dark:text-zinc-400" />
        <h2 className="mt-2 text-[17px] font-extrabold">Journey planner is coming</h2>
        <p className="mx-auto mt-1.5 max-w-md text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-300">
          Direct trains between two stations, with travel time, platform and fare. For now, open a station board and use
          the &ldquo;Terminating at&rdquo; filter.
        </p>
        <Link
          to={lastStation ? `/s/${encodeURIComponent(lastStation)}` : '/'}
          className="mt-4 inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-zinc-900/10 bg-white/65 px-4 text-[13px] font-semibold hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d93a3e] dark:border-white/12 dark:bg-white/6 dark:hover:bg-white/12"
        >
          {lastStation ? `Open ${titleCase(lastStation)} board` : 'Browse stations'}
          <ChevronRight aria-hidden="true" className="h-3.5 w-3.5" />
        </Link>
      </section>
    </main>
  )
}
