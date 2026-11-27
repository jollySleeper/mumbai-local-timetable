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

export function useTheme() {
  const [pref, setPref] = useState<ThemePref>(readThemePref)

  useEffect(() => {
    applyThemePref(pref)
    try {
      if (pref === 'auto') localStorage.removeItem(KEY)
      else localStorage.setItem(KEY, pref)
    } catch {
      /* ignore */
    }
    if (pref !== 'auto') return
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => applyThemePref('auto')
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [pref])

  const cycleTheme = () => {
    setPref((cur) => (cur === 'auto' ? 'dark' : cur === 'dark' ? 'light' : 'auto'))
  }

  return { pref, setPref, cycleTheme }
}
