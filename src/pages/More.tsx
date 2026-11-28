import { ArrowUpRight, CircleCheck, Download } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useJson } from '../hooks/useJson'
import { getMeta } from '../lib/data'
import { downloadOfflinePack, getOfflineStatus, offlineSupported, type OfflineStatus } from '../lib/offline'
import { useTheme, type ThemePref } from '../lib/theme'

const THEME_OPTIONS: { value: ThemePref; label: string }[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
]

const REPO = 'https://github.com/jollySleeper/mumbai-local-timetable'
const ABOUT_LINKS = [
  { label: 'Source code', text: 'github.com/jollySleeper/mumbai-local-timetable', href: REPO },
  { label: 'Report a problem', text: 'GitHub issues', href: `${REPO}/issues` },
]

const COMING_NEXT = ['Live running status', 'Journey planner (A → B)', 'Fares', 'Stations near me']

type PackState = 'idle' | 'downloading' | 'failed'

function OfflinePack() {
  const supported = offlineSupported()
  const [status, setStatus] = useState<OfflineStatus | null>(null)
  const [state, setState] = useState<PackState>('idle')
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    if (!supported) return
    getOfflineStatus()
      .then(setStatus)
      .catch(() => setStatus(null))
    return () => abortRef.current?.abort()
  }, [supported])

  const start = async () => {
    const controller = new AbortController()
    abortRef.current = controller
    setState('downloading')
    try {
      setStatus(await downloadOfflinePack(setStatus, controller.signal))
      setState('idle')
    } catch {
      if (!controller.signal.aborted) setState('failed')
    }
  }

  const complete = !!status && status.total > 0 && status.saved >= status.total
  const percent = status && status.total > 0 ? Math.round((status.saved / status.total) * 100) : 0

  return (
    <section className="nf-panel rounded-3xl p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#3659d6]/15 text-[#3659d6] dark:text-[#7da0ff]">
          <Download aria-hidden="true" className="h-4.5 w-4.5" />
        </span>
        <div>
          <h2 className="text-base font-extrabold">Offline timetable</h2>
          <p className="mt-0.5 text-[12.5px] leading-relaxed text-zinc-600 dark:text-zinc-300">
            Save every station board so the app works with no signal. About 1.1 MB to download and up to 17 MB of
            storage on your device.
          </p>
        </div>
      </div>

      {!supported && (
        <p className="mt-3 text-[12.5px] text-zinc-600 dark:text-zinc-300">
          Offline download isn&apos;t available in this browser.
        </p>
      )}

      {supported && state === 'downloading' && status && (
        <div className="mt-3.5" role="status">
          <div className="flex justify-between text-[12.5px] font-semibold">
            <span>Downloading station boards…</span>
            <span className="font-mono tabular-nums">
              {status.saved} / {status.total}
            </span>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-zinc-900/8 dark:bg-white/10">
            <div className="h-full rounded-full bg-[#d93a3e] transition-[width]" style={{ width: `${percent}%` }} />
          </div>
          <p className="mt-1.5 text-[11.5px] text-zinc-500 dark:text-zinc-400">
            Keep this page open while it downloads. Boards already saved stay saved.
          </p>
        </div>
      )}

      {supported && state !== 'downloading' && complete && (
        <p className="mt-3.5 flex items-center gap-1.5 text-[13px] font-semibold text-emerald-700 dark:text-emerald-400">
          <CircleCheck aria-hidden="true" className="h-4 w-4" />
          All {status?.total} station boards are saved for offline use.
        </p>
      )}

      {supported && state !== 'downloading' && !complete && (
        <div className="mt-3.5">
          {state === 'failed' && (
            <p role="alert" className="mb-2 text-[12.5px] text-amber-800 dark:text-amber-200">
              Download paused — check your connection and try again.
            </p>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={start}
              disabled={!status}
              className="nf-glow-accent inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#d93a3e] px-4 text-[13px] font-semibold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d93a3e] disabled:opacity-60"
            >
              <Download aria-hidden="true" className="h-3.5 w-3.5" />
              {status && status.saved > 0 ? 'Download remaining boards' : 'Download all boards'}
            </button>
            {status && status.saved > 0 && (
              <span className="text-xs text-zinc-500 dark:text-zinc-400">
                {status.saved} of {status.total} already saved
              </span>
            )}
          </div>
        </div>
      )}

      <p className="mt-3 text-[11.5px] leading-relaxed text-zinc-500 dark:text-zinc-400">
        Boards and trains you open are saved automatically. On iPhone, Safari may clear offline data after long
        inactivity.
      </p>
    </section>
  )
}

export default function More() {
  const { pref, setPref } = useTheme()
  const metaQ = useJson(getMeta)
  const { hash } = useLocation()

  useEffect(() => {
    if (hash === '#about') document.getElementById('about')?.scrollIntoView({ block: 'start' })
  }, [hash])

  const row = 'flex items-center justify-between gap-3 border-b border-zinc-900/8 py-3 last:border-b-0 dark:border-white/8'
  const aboutRow = 'flex items-center justify-between gap-3 border-t border-zinc-900/8 min-h-[44px] py-1 dark:border-white/8'

  return (
    <main className="mx-auto w-full max-w-[920px] px-3.5 pt-4 sm:px-8 sm:pt-8">
      <h1 className="mx-1 mb-3 text-2xl font-extrabold tracking-tight sm:text-3xl">
        <span className="lg:hidden">More</span>
        <span className="hidden lg:inline">Offline &amp; settings</span>
      </h1>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 lg:items-start">
        <OfflinePack />

        <div className="space-y-3">
          <section aria-label="Settings" className="nf-panel rounded-3xl px-4 py-1 sm:px-5">
            <div className={row}>
              <span id="appearance-label" className="text-sm font-semibold">
                Appearance
              </span>
              <div
                role="radiogroup"
                aria-labelledby="appearance-label"
                className="flex rounded-full border border-zinc-900/10 bg-zinc-900/4 p-0.5 dark:border-white/10 dark:bg-white/5"
              >
                {THEME_OPTIONS.map((o) => (
                  <button
                    key={o.value}
                    type="button"
                    role="radio"
                    aria-checked={pref === o.value}
                    onClick={() => setPref(o.value)}
                    className={`min-h-[32px] rounded-full px-3 text-xs font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d93a3e] ${
                      pref === o.value ? 'nf-selected' : 'border border-transparent text-zinc-600 dark:text-zinc-300'
                    }`}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            </div>
            <div className={row}>
              <div>
                <p className="text-sm font-semibold">Timetable</p>
                <p className="text-[11.5px] text-zinc-500 dark:text-zinc-400">Checked weekly for updates</p>
              </div>
              <span className="font-mono text-[13px] text-zinc-600 tabular-nums dark:text-zinc-300">
                {metaQ.data?.version ?? '—'}
              </span>
            </div>
            <div className={row}>
              <div>
                <p className="text-sm font-semibold">Live status</p>
                <p className="text-[11.5px] text-zinc-500 dark:text-zinc-400">Crowdsourced train positions</p>
              </div>
              <span className="flex items-center gap-1.5 text-[13px] whitespace-nowrap text-zinc-600 dark:text-zinc-300">
                <span aria-hidden="true" className="h-[7px] w-[7px] rounded-full bg-[#8b8b94]" />
                Not connected yet
              </span>
            </div>
          </section>

          <section className="nf-panel rounded-3xl p-4 sm:p-5">
            <h2 className="text-[11px] font-extrabold tracking-[0.08em] text-zinc-500 uppercase dark:text-zinc-400">
              Coming next
            </h2>
            <ul className="mt-2.5 flex flex-wrap gap-1.5">
              {COMING_NEXT.map((item) => (
                <li key={item} className="nf-pill-muted rounded-full px-2.5 py-1 text-xs font-semibold text-zinc-600 dark:text-zinc-300">
                  {item}
                </li>
              ))}
            </ul>
          </section>

          <section id="about" aria-labelledby="about-title" className="nf-panel scroll-mt-6 rounded-3xl p-4 sm:p-5">
            <h2 id="about-title" className="text-base font-extrabold">
              About
            </h2>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-zinc-600 dark:text-zinc-300">
              Unofficial timetable, not affiliated with any railway operator. Times are scheduled, in 24-hour IST;
              trains may run late, so check station boards before travelling.
            </p>
            <dl className="mt-2 text-[13.5px]">
              {ABOUT_LINKS.map((l) => (
                <div key={l.label} className={aboutRow}>
                  <dt className="shrink-0">{l.label}</dt>
                  <dd className="min-w-0">
                    <a
                      href={l.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex min-h-[32px] items-center gap-1 font-semibold hover:text-[#d93a3e] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d93a3e] dark:hover:text-[#f26d6d]"
                    >
                      <span className="truncate">{l.text}</span>
                      <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                      <span className="sr-only">(opens in a new tab)</span>
                    </a>
                  </dd>
                </div>
              ))}
              <div className={aboutRow}>
                <dt>Timetable</dt>
                <dd className="font-mono text-[13px] text-zinc-600 tabular-nums dark:text-zinc-300">
                  {metaQ.data?.version ?? '—'}
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </div>
    </main>
  )
}
