import { House, Monitor, Moon, Rows3, Star, Sun, TrainFront } from 'lucide-react'
import { useEffect, useState } from 'react'
import { BrowserRouter, Link, useLocation, useSearchParams } from 'react-router-dom'
import skylineDark from './assets/night-flare-skyline-dark.jpg'
import skylineLight from './assets/night-flare-skyline-light.jpg'
import UpdatePrompt from './components/UpdatePrompt'
import { ensureCacheVersion } from './lib/cacheVersion'
import { getMeta } from './lib/data'
import { useFavourites } from './lib/favourites'
import { useTheme, type ThemePref } from './lib/theme'
import type { Meta } from './lib/types'
import AppRoutes from './routes'

export default function App() {
  const [meta, setMeta] = useState<Meta | null>(null)

  useEffect(() => {
    getMeta()
      .then((m) => {
        setMeta(m)
        return ensureCacheVersion(m.version)
      })
      .catch(() => {
        /* offline / no data yet: keep serving cached timetable */
      })
  }, [])

  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <Shell meta={meta} />
    </BrowserRouter>
  )
}

function ThemeIcon({ pref }: { pref: ThemePref }) {
  if (pref === 'dark') return <Moon aria-hidden="true" className="h-4 w-4" />
  if (pref === 'light') return <Sun aria-hidden="true" className="h-4 w-4" />
  return <Monitor aria-hidden="true" className="h-4 w-4" />
}

const THEME_LABELS: Record<ThemePref, string> = {
  auto: 'Auto',
  dark: 'Dark',
  light: 'Light',
}

function Shell({ meta }: { meta: Meta | null }) {
  const { pathname } = useLocation()
  const [searchParams] = useSearchParams()
  const mode = searchParams.get('mode')
  const [favs] = useFavourites()
  const { pref, cycleTheme } = useTheme()

  const activeNav: 'home' | 'stations' | 'train' | 'saved' =
    pathname === '/' && mode === 'saved'
      ? 'saved'
      : (pathname === '/' && mode === 'train') || pathname.startsWith('/train/')
        ? 'train'
        : (pathname === '/' && mode === 'stations') ||
            pathname.startsWith('/s/') ||
            pathname.startsWith('/board/') ||
            pathname.startsWith('/station/')
          ? 'stations'
          : 'home'

  const isHeroRoute = pathname === '/'
  const showMobileBar = pathname === '/' || pathname.startsWith('/s/')

  const scrollHome = (id: string) => {
    if (pathname === '/' && !mode) {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  const sideLinkClass = (active: boolean) =>
    `flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-[14.5px] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d93a3e] ${
      active
        ? 'border border-zinc-900/10 bg-zinc-900/6 font-semibold text-zinc-950 dark:border-white/10 dark:bg-white/8 dark:text-zinc-50'
        : 'font-medium text-zinc-600 hover:bg-zinc-900/5 dark:text-zinc-300 dark:hover:bg-white/6'
    }`

  const mobNavClass = (active: boolean) =>
    `flex min-h-[54px] flex-col items-center justify-center gap-0.5 text-[11px] focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#d93a3e] ${
      active ? 'font-bold text-[#d93a3e]' : 'font-medium text-zinc-600 dark:text-zinc-300'
    }`

  return (
    <div className="min-h-dvh bg-[#f7f4ee] font-sans text-base text-zinc-900 antialiased dark:bg-[#0a0a10] dark:text-zinc-50">
      <div aria-hidden="true" className="nf-glow" />

      {/* Persistent Desktop Sidebar across every page */}
      <aside
        aria-label="Primary sidebar"
        className="fixed inset-y-0 left-0 z-30 hidden w-[244px] flex-col border-r border-zinc-900/8 bg-[#f7f4ee]/90 px-4 py-5 backdrop-blur-xl lg:flex dark:border-white/9 dark:bg-[#0c0c13]/90"
      >
        <Link
          to="/"
          onClick={() => scrollHome('top')}
          className="flex items-center gap-2.5 px-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d93a3e]"
        >
          <span className="nf-glow-accent flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#d93a3e] text-white">
            <TrainFront aria-hidden="true" className="h-5 w-5" />
          </span>
          <span className="leading-tight">
            <span className="block text-[13px] font-extrabold tracking-wider uppercase">Mumbai Local</span>
            <span className="block text-[13px] font-extrabold tracking-wider uppercase">Timetable</span>
          </span>
        </Link>

        <nav aria-label="Primary" className="mt-7 space-y-1">
          <Link to="/" onClick={() => scrollHome('top')} className={sideLinkClass(activeNav === 'home')}>
            <House aria-hidden="true" className="h-4.5 w-4.5" />
            Home
          </Link>
          <Link
            to="/?mode=stations"
            onClick={() => {
              if (pathname === '/') {
                setTimeout(() => document.getElementById('browse-stations')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 40)
              }
            }}
            className={sideLinkClass(activeNav === 'stations')}
          >
            <Rows3 aria-hidden="true" className="h-4.5 w-4.5" />
            Stations
          </Link>
          <Link to="/?mode=train" className={sideLinkClass(activeNav === 'train')}>
            <TrainFront aria-hidden="true" className="h-4.5 w-4.5" />
            Train No.
          </Link>
          <Link to="/?mode=saved" className={sideLinkClass(activeNav === 'saved')}>
            <Star
              aria-hidden="true"
              className="h-4.5 w-4.5 text-[#f5a524]"
              fill={favs.length > 0 ? 'currentColor' : 'none'}
            />
            <span>Saved</span>
            {favs.length > 0 && (
              <span className="ml-auto rounded-full bg-zinc-900/8 px-2 py-0.5 text-[11px] font-bold text-zinc-700 tabular-nums dark:bg-white/10 dark:text-zinc-200">
                {favs.length}
              </span>
            )}
          </Link>
        </nav>

        <div className="mt-auto space-y-3 border-t border-zinc-900/8 pt-4 dark:border-white/8">
          <button
            type="button"
            onClick={cycleTheme}
            aria-label={`Appearance: ${THEME_LABELS[pref]}. Click to switch theme`}
            className="flex min-h-[40px] w-full items-center justify-between rounded-xl border border-zinc-900/10 bg-zinc-900/4 px-3 text-xs font-medium text-zinc-700 hover:bg-zinc-900/8 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d93a3e] dark:border-white/10 dark:bg-white/5 dark:text-zinc-200 dark:hover:bg-white/10"
          >
            <span className="text-zinc-500 dark:text-zinc-400">Appearance</span>
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <ThemeIcon pref={pref} />
              {THEME_LABELS[pref]}
            </span>
          </button>

          <p className="px-1 text-[11.5px] leading-relaxed text-zinc-500 dark:text-zinc-400">
            <span className="block font-semibold text-zinc-700 dark:text-zinc-200">Scheduled · 24h IST</span>
            {meta ? `Timetable ${meta.version} · ` : ''}Always check platform indicators before boarding.
          </p>
        </div>
      </aside>

      {/* Mobile Top Bar (shown on Home / Train No. / Saved / Station; Board & Train have their own compact back header) */}
      {showMobileBar && (
        <header className="sticky top-0 z-30 flex items-center gap-2.5 border-b border-zinc-900/8 bg-[#f7f4ee]/88 px-4 py-2.5 backdrop-blur-xl lg:hidden dark:border-white/10 dark:bg-[#0a0a10]/88">
          <Link
            to="/"
            onClick={() => scrollHome('top')}
            className="flex min-w-0 flex-1 items-center gap-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d93a3e]"
          >
            <span className="nf-glow-accent flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#d93a3e] text-white">
              <TrainFront aria-hidden="true" className="h-4.5 w-4.5" />
            </span>
            <span className="truncate text-[13px] font-extrabold tracking-wider uppercase">
              Mumbai Local Timetable
            </span>
          </Link>
          <button
            type="button"
            onClick={cycleTheme}
            aria-label={`Appearance: ${THEME_LABELS[pref]}. Tap to switch theme`}
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full text-zinc-600 hover:bg-zinc-900/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d93a3e] dark:text-zinc-300 dark:hover:bg-white/10"
          >
            <ThemeIcon pref={pref} />
          </button>
        </header>
      )}

      {/* Main Content Stage with Ambient Skyline Crown */}
      <div className="relative z-10 pb-24 lg:pl-[244px] lg:pb-10">
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-0 top-0 overflow-hidden ${
            isHeroRoute ? 'h-[235px] sm:h-[310px]' : 'h-[165px] sm:h-[220px]'
          }`}
        >
          <img src={skylineLight} alt="" className="h-full w-full object-cover object-[center_42%] dark:hidden" />
          <img src={skylineDark} alt="" className="hidden h-full w-full object-cover object-[center_42%] dark:block" />
          <div className="absolute inset-0 bg-gradient-to-b from-[#f7f4ee]/40 via-[#f7f4ee]/65 to-[#f7f4ee] dark:from-[#0a0a10]/35 dark:via-[#0a0a10]/60 dark:to-[#0a0a10]" />
        </div>

        <div className="relative z-10">
          <AppRoutes />
        </div>

        <footer className="relative z-10 mx-auto w-full max-w-[920px] px-4 pt-8 pb-4 text-xs leading-relaxed text-zinc-500 sm:px-8 dark:text-zinc-400">
          Unofficial timetable — not affiliated with any railway operator. Times are scheduled data in 24-hour IST; trains may run late, so check station boards before travelling.
        </footer>
      </div>

      {/* Persistent Mobile Bottom Navigation across every page */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-zinc-900/8 bg-[#f7f4ee]/92 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden dark:border-white/10 dark:bg-[#0c0c13]/92"
      >
        <div className="grid grid-cols-4">
          <Link to="/" onClick={() => scrollHome('top')} className={mobNavClass(activeNav === 'home')}>
            <House aria-hidden="true" className="h-5 w-5" />
            <span>Home</span>
          </Link>
          <Link
            to="/?mode=stations"
            onClick={() => {
              if (pathname === '/') {
                setTimeout(() => document.getElementById('browse-stations')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 40)
              }
            }}
            className={mobNavClass(activeNav === 'stations')}
          >
            <Rows3 aria-hidden="true" className="h-5 w-5" />
            <span>Stations</span>
          </Link>
          <Link to="/?mode=train" className={mobNavClass(activeNav === 'train')}>
            <TrainFront aria-hidden="true" className="h-5 w-5" />
            <span>Train No.</span>
          </Link>
          <Link to="/?mode=saved" className={mobNavClass(activeNav === 'saved')}>
            <span className="relative">
              <Star
                aria-hidden="true"
                className={`h-5 w-5 ${activeNav === 'saved' ? 'text-[#d93a3e]' : 'text-[#f5a524]'}`}
                fill={favs.length > 0 ? 'currentColor' : 'none'}
              />
              {favs.length > 0 && (
                <span className="absolute -top-1 -right-2.5 rounded-full bg-[#d93a3e] px-1 text-[9px] leading-tight font-bold text-white tabular-nums">
                  {favs.length}
                </span>
              )}
            </span>
            <span>Saved</span>
          </Link>
        </div>
      </nav>

      <UpdatePrompt />
    </div>
  )
}
