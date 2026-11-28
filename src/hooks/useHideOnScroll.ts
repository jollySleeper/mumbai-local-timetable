import { useEffect, useState } from 'react'

// Always shown near the top of the page.
const TOP_ZONE = 120
// Distance the page must move in one direction before the bar reacts, so
// momentum-scroll jitter doesn't make it flicker.
const HIDE_AFTER = 12
const SHOW_AFTER = 8

export interface ScrollHideState {
  hidden: boolean
  /** Scroll position the next movement is measured from. */
  anchor: number
}

export function scrollHideStep(prev: ScrollHideState, y: number): ScrollHideState {
  if (y < TOP_ZONE) return { hidden: false, anchor: y }
  const delta = y - prev.anchor
  if (delta > HIDE_AFTER) return { hidden: true, anchor: y }
  if (delta < -SHOW_AFTER) return { hidden: false, anchor: y }
  // Keep measuring from the turning point while the bar is already in the
  // right state, so a slow scroll still adds up.
  if ((prev.hidden && delta > 0) || (!prev.hidden && delta < 0)) return { ...prev, anchor: y }
  return prev
}

/** True while the user is scrolling down the page; false again on any scroll up. */
export function useHideOnScroll(enabled: boolean): boolean {
  const [hidden, setHidden] = useState(false)

  useEffect(() => {
    if (!enabled) return
    let state: ScrollHideState = { hidden: false, anchor: window.scrollY }
    let frame = 0
    const update = () => {
      frame = 0
      const next = scrollHideStep(state, window.scrollY)
      if (next.hidden !== state.hidden) setHidden(next.hidden)
      state = next
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(frame)
      setHidden(false)
    }
  }, [enabled])

  return enabled && hidden
}
