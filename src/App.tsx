import { Download, Ellipsis, Monitor, Moon, Route, Rows3, Star, Sun } from 'lucide-react'
import { useEffect, useState } from 'react'
import { BrowserRouter, Link, useLocation, useSearchParams } from 'react-router-dom'
import skylineDark from './assets/night-flare-skyline-dark.jpg'
import skylineLight from './assets/night-flare-skyline-light.jpg'
import TrainIcon from './components/TrainIcon'
import UpdatePrompt from './components/UpdatePrompt'
import { useHideOnScroll } from './hooks/useHideOnScroll'
import { ensureCacheVersion } from './lib/cacheVersion'
import { getMeta } from './lib/data'
import { useFavourites } from './lib/favourites'
import { NavHiddenContext } from './lib/navVisibility'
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

const HERO_FADE = 'linear-gradient(to bottom, #000 15%, rgba(0, 0, 0, 0.6) 50%, rgba(0, 0, 0, 0.22) 78%, transparent)'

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

  // A train opened from a board (?from=) stays under Stations; one looked up by number is under Train No.
  const activeNav: 'stations' | 'journey' | 'train' | 'saved' | 'more' =
    pathname === '/' && mode === 'saved'
      ? 'saved'
      : (pathname === '/' && mode === 'train') || (pathname.startsWith('/train/') && !searchParams.has('from'))
        ? 'train'
        : pathname === '/journey'
          ? 'journey'
          : pathname === '/more'
            ? 'more'
            : 'stations'

  const navHidden = useHideOnScroll(pathname.startsWith('/board/'))

  const isHeroRoute = pathname === '/'
  const showMobileBar = pathname === '/' || pathname.startsWith('/s/') || pathname === '/journey' || pathname === '/more'

  const scrollHome = () => {
    if (pathname === '/' && !mode) {
      document.getElementById('top')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  const sideLinkClass = (active: boolean) =>
    `flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-[14.5px] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d93a3e] ${
      active
        ? 'border border-zinc-900/10 bg-zinc-900/6 font-semibold text-zinc-950 dark:border-white/10 dark:bg-white/8 dark:text-zinc-50'
        : 'font-medium text-zinc-600 hover:bg-zinc-900/5 dark:text-zinc-300 dark:hover:bg-white/6'
    }`

  const mobNavClass = (active: boolean) =>
    `flex min-h-[58px] flex-col items-center justify-center gap-[3px] text-[11px] focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#d93a3e] ${
      active ? 'font-bold text-zinc-950 dark:text-zinc-50' : 'font-medium text-zinc-600 dark:text-zinc-300'
    }`
  const mobNavPill = (active: boolean) =>
    `flex h-[30px] w-[52px] items-center justify-center rounded-full ${
      active ? 'bg-[#d93a3e]/11 text-[#d93a3e] dark:bg-[#f26d6d]/17 dark:text-[#f26d6d]' : ''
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
          onClick={scrollHome}
          className="flex items-center gap-2.5 px-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d93a3e]"
        >
          <span className="nf-glow-accent flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#d93a3e] text-white">
            <TrainIcon className="h-5 w-5" />
          </span>
          <span className="leading-tight">
            <span className="block text-[13px] font-extrabold tracking-wider uppercase">Mumbai Local</span>
            <span className="block text-[13px] font-extrabold tracking-wider uppercase">Timetable</span>
          </span>
        </Link>

        <nav aria-label="Primary" className="mt-7 space-y-1">
          <Link to="/" onClick={scrollHome} className={sideLinkClass(activeNav === 'stations')}>
            <Rows3 aria-hidden="true" className="h-4.5 w-4.5" />
            Stations
          </Link>
          <Link to="/journey" aria-label="Journey (coming soon)" className={sideLinkClass(activeNav === 'journey')}>
            <Route aria-hidden="true" className="h-4.5 w-4.5" />
            Journey
            <span className="ml-auto rounded-md border border-zinc-900/10 bg-zinc-900/4 px-1.5 py-0.5 text-[9.5px] font-extrabold tracking-[0.05em] text-zinc-600 uppercase dark:border-white/12 dark:bg-white/6 dark:text-zinc-300">
              Soon
            </span>
          </Link>
          <Link to="/?mode=train" className={sideLinkClass(activeNav === 'train')}>
            <TrainIcon className="h-4.5 w-4.5" />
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
          <Link to="/more" className={sideLinkClass(activeNav === 'more')}>
            <Download aria-hidden="true" className="h-4.5 w-4.5" />
            Offline &amp; settings
          </Link>
        </nav>

        <div className="mt-auto border-t border-zinc-900/8 pt-4 dark:border-white/8">
          <p className="px-1 text-[11.5px] leading-relaxed text-zinc-500 dark:text-zinc-400">
            <span className="block font-semibold text-zinc-700 dark:text-zinc-200">Scheduled · 24h IST</span>
            {meta ? `Timetable ${meta.version} · ` : ''}Unofficial
            <span className="mt-1 flex items-center gap-1.5">
              <span aria-hidden="true" className="h-[7px] w-[7px] shrink-0 rounded-full bg-[#8b8b94]" />
              Live status: not connected yet
            </span>
          </p>
          <Link
            to="/more#about"
            className="mt-2 inline-flex min-h-[32px] items-center px-1 text-[12px] font-semibold text-zinc-700 hover:text-zinc-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d93a3e] dark:text-zinc-200 dark:hover:text-white"
          >
            About &amp; source
          </Link>
        </div>
      </aside>

      {/* Mobile Top Bar (shown on Home / Train No. / Saved / Station; Board & Train have their own compact back header) */}
      {showMobileBar && (
        <header className="sticky top-0 z-30 flex items-center gap-2.5 border-b border-zinc-900/8 bg-[#f7f4ee]/88 px-4 py-2.5 backdrop-blur-xl lg:hidden dark:border-white/10 dark:bg-[#0a0a10]/88">
          <Link
            to="/"
            onClick={scrollHome}
            className="flex min-w-0 flex-1 items-center gap-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d93a3e]"
          >
            <span className="nf-glow-accent flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#d93a3e] text-white">
              <TrainIcon className="h-4.5 w-4.5" />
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
        {/* Faded with a mask rather than an opaque gradient overlay, which bands on 8-bit screens. */}
        <div
          aria-hidden="true"
          style={{ maskImage: HERO_FADE, WebkitMaskImage: HERO_FADE }}
          className={`pointer-events-none absolute inset-x-0 top-0 overflow-hidden ${
            isHeroRoute ? 'h-[235px] sm:h-[310px]' : 'h-[165px] sm:h-[220px]'
          }`}
        >
          <img src={skylineLight} alt="" className="h-full w-full object-cover object-[center_42%] dark:hidden" />
          <img src={skylineDark} alt="" className="hidden h-full w-full object-cover object-[center_42%] dark:block" />
          <div className="absolute inset-0 bg-[#f7f4ee]/45 dark:bg-[#0a0a10]/40" />
        </div>

        <div className="relative z-10">
          <NavHiddenContext value={navHidden}>
            <AppRoutes />
          </NavHiddenContext>
        </div>
      </div>

      {/* Persistent Mobile Bottom Navigation across every page; slides away while scrolling down a board */}
      <nav
        aria-label="Mobile navigation"
        className={`fixed inset-x-0 bottom-0 z-40 rounded-t-[22px] border border-b-0 border-zinc-900/10 bg-white pb-[env(safe-area-inset-bottom)] transition-[translate,box-shadow] duration-300 ease-out focus-within:translate-y-0 motion-reduce:transition-none lg:hidden dark:border-white/10 dark:bg-[#17171f] ${
          navHidden
            ? 'translate-y-full shadow-none'
            : 'translate-y-0 shadow-[0_-10px_28px_rgba(24,24,27,0.07)] dark:shadow-[0_-12px_32px_rgba(0,0,0,0.55)]'
        }`}
      >
        <div className="grid grid-cols-5 px-1">
          <Link to="/" onClick={scrollHome} className={mobNavClass(activeNav === 'stations')}>
            <span className={mobNavPill(activeNav === 'stations')}>
              <Rows3 aria-hidden="true" className="h-5 w-5" />
            </span>
            <span>Stations</span>
          </Link>
          <Link to="/journey" aria-label="Journey (coming soon)" className={mobNavClass(activeNav === 'journey')}>
            <span className={`relative ${mobNavPill(activeNav === 'journey')}`}>
              <Route aria-hidden="true" className="h-5 w-5" />
              <span className="absolute -top-1 left-[calc(50%+8px)] rounded-[5px] border border-zinc-900/10 bg-white px-1 text-[8px] leading-[13px] font-extrabold tracking-[0.04em] text-zinc-600 uppercase dark:border-white/12 dark:bg-[#17171f] dark:text-zinc-300">
                Soon
              </span>
            </span>
            <span>Journey</span>
          </Link>
          <Link to="/?mode=train" className={mobNavClass(activeNav === 'train')}>
            <span className={mobNavPill(activeNav === 'train')}>
              <TrainIcon className="h-5 w-5" />
            </span>
            <span>Train No.</span>
          </Link>
          <Link to="/?mode=saved" className={mobNavClass(activeNav === 'saved')}>
            <span className={mobNavPill(activeNav === 'saved')}>
              <span className="relative">
                <Star
                  aria-hidden="true"
                  className={`h-5 w-5 ${activeNav === 'saved' ? 'text-[#d93a3e] dark:text-[#f26d6d]' : 'text-[#f5a524]'}`}
                  fill={favs.length > 0 ? 'currentColor' : 'none'}
                />
                {favs.length > 0 && (
                  <span className="absolute -top-1 -right-2.5 rounded-full bg-[#d93a3e] px-1 text-[9px] leading-tight font-bold text-white tabular-nums">
                    {favs.length}
                  </span>
                )}
              </span>
            </span>
            <span>Saved</span>
          </Link>
          <Link to="/more" className={mobNavClass(activeNav === 'more')}>
            <span className={mobNavPill(activeNav === 'more')}>
              <Ellipsis aria-hidden="true" className="h-5 w-5" />
            </span>
            <span>More</span>
          </Link>
        </div>
      </nav>

      <UpdatePrompt />
    </div>
  )
}
