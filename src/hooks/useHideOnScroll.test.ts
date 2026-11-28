import { describe, expect, it } from 'vitest'
import { scrollHideStep, type ScrollHideState } from './useHideOnScroll'

const run = (start: ScrollHideState, ys: number[]) => ys.reduce(scrollHideStep, start)
const shown: ScrollHideState = { hidden: false, anchor: 400 }

describe('scrollHideStep', () => {
  it('hides after a deliberate scroll down', () => {
    expect(run(shown, [430]).hidden).toBe(true)
  })

  it('ignores small jitter', () => {
    expect(run(shown, [405, 398, 408]).hidden).toBe(false)
  })

  it('adds up a slow scroll down', () => {
    expect(run(shown, [404, 408, 412, 416]).hidden).toBe(true)
  })

  it('shows again on a scroll up, measured from the lowest point', () => {
    const hidden = run(shown, [430, 600])
    expect(hidden.hidden).toBe(true)
    expect(run(hidden, [595]).hidden).toBe(true)
    expect(run(hidden, [590]).hidden).toBe(false)
  })

  it('always shows near the top of the page', () => {
    expect(run({ hidden: true, anchor: 100 }, [110]).hidden).toBe(false)
  })
})
