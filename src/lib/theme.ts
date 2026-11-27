import { useEffect, useState } from 'react'

export type ThemePref = 'auto' | 'dark' | 'light'

const KEY = 'tt-theme'

export function readThemePref(): ThemePref {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw === 'dark' || raw === 'light' || raw === 'auto') return raw
  } catch {
    /* storage unavailable */
  }
  return 'auto'
}

export function applyThemePref(pref: ThemePref): void {
  if (typeof window === 'undefined') return
  const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches
  const isDark = pref === 'dark' || (pref === 'auto' && systemDark)
  document.documentElement.classList.toggle('dark', isDark)
}

const EVT = 'tt-theme-changed'

/** Theme preference shared by every caller (shell toggle and settings page stay in sync). */
export function useTheme() {
  const [pref, setPrefState] = useState<ThemePref>(readThemePref)

  useEffect(() => {
    const sync = () => setPrefState(readThemePref())
    window.addEventListener(EVT, sync)
    return () => window.removeEventListener(EVT, sync)
  }, [])

  useEffect(() => {
    applyThemePref(pref)
    if (pref !== 'auto') return
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => applyThemePref('auto')
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [pref])

  const setPref = (next: ThemePref) => {
    try {
      if (next === 'auto') localStorage.removeItem(KEY)
      else localStorage.setItem(KEY, next)
    } catch {
      /* ignore */
    }
    setPrefState(next)
    window.dispatchEvent(new Event(EVT))
  }

  const cycleTheme = () => {
    setPref(pref === 'auto' ? 'dark' : pref === 'dark' ? 'light' : 'auto')
  }

  return { pref, setPref, cycleTheme }
}
