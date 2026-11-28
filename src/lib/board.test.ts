import { describe, expect, it } from 'vitest'
import {
  applyBoardFilters,
  countdownFor,
  dedupeDepartures,
  departingTrains,
  selectNext,
  selectNextRunning,
} from './board'
import type { Departure } from './types'

function dep(minutes: number, destIndex: number, trainId = `W:${minutes}`): Departure {
  return {
    minutes,
    trainId,
    trainNumber: null,
    destination: 'X',
    destinationIndex: destIndex,
    destinationDisplay: 'X',
    origin: 'Y',
    pattern: 'S',
    note: '',
    platform: '',
    side: '',
    nextIndex: null,
    arrivalMinutes: null,
    stopsAhead: null,
    fromPreviousDay: false,
  }
}

describe('selectNext', () => {
  const deps = [dep(100, 20), dep(200, 20), dep(300, 0), dep(400, 20)]
  it('returns remaining departures from now-1 in order', () => {
    const got = selectNext(deps, 201, 10)
    expect(got.map((d) => d.minutes)).toEqual([200, 300, 400, 100, 200, 300, 400])
    expect(got.map((d) => d.tomorrow)).toEqual([false, false, false, true, true, true, true])
  })
  it('appends next-day departures when today runs out, never empty', () => {
    const got = selectNext(deps, 1439, 3)
    expect(got).toHaveLength(3)
    expect(got.every((d) => d.tomorrow)).toBe(true)
    expect(got[0].minutes).toBe(100)
  })
  it('respects count', () => {
    expect(selectNext(deps, 0, 2)).toHaveLength(2)
  })
})

describe('selectNextRunning', () => {
  const notSunday = { ...dep(500, 20), note: 'Not on Sunday' }
  const daily = dep(600, 20)
  it('skips trains that do not run on their day', () => {
    expect(selectNextRunning([notSunday, daily], 400, 0, 1).map((d) => d.minutes)).toEqual([600])
    expect(selectNextRunning([notSunday, daily], 400, 1, 1).map((d) => d.minutes)).toEqual([500])
  })
  it("judges tomorrow's rows by tomorrow's day", () => {
    const got = selectNextRunning([notSunday, daily], 700, 6, 2)
    expect(got.map((d) => [d.minutes, d.tomorrow])).toEqual([[600, true]])
  })
})

describe('departingTrains + applyBoardFilters (v2)', () => {
  it('excludes trains terminating at the board station', () => {
    const deps = [dep(100, 20), { ...dep(200, 15), destination: 'ANDHERI' }]
    expect(departingTrains(deps, 'ANDHERI')).toHaveLength(1)
  })
  it('originating-from and terminating-at are separate filters', () => {
    const a = { ...dep(100, 20), origin: 'VIRAR', destination: 'CHURCHGATE', pattern: 'F', note: '' }
    const b = { ...dep(200, 20), origin: 'BORIVALI', destination: 'CHURCHGATE', pattern: 'S', note: 'AC' }
    const c = { ...dep(300, 20), origin: 'VIRAR', destination: 'BORIVALI', pattern: 'S', note: '' }
    const all = [a, b, c]
    expect(applyBoardFilters(all, { originatingFrom: 'VIRAR' })).toEqual([a, c])
    expect(applyBoardFilters(all, { terminatingAt: 'CHURCHGATE' })).toEqual([a, b])
    expect(applyBoardFilters(all, { originatingFrom: 'VIRAR', terminatingAt: 'CHURCHGATE' })).toEqual([a])
    expect(applyBoardFilters(all, { pattern: 'AC' })).toEqual([b])
    expect(applyBoardFilters(all, { pattern: 'FAST' })).toEqual([a])
  })
  it('AC filter reads the AC rake, not any "ac" in the note', () => {
    const coaches = { ...dep(100, 20), note: '3 Coaches for Ladies from CSMT end' }
    const memu = { ...dep(110, 20), note: 'Vasai - Diva Memu' }
    const weekendGeneral = { ...dep(120, 20), note: 'AC, General on Saturday and Sunday, (VR PF1)' }
    expect(applyBoardFilters([coaches, memu, weekendGeneral], { pattern: 'AC' })).toEqual([weekendGeneral])
  })
})

describe('dedupeDepartures', () => {
  it('keeps one copy of a numbered train present in two line files', () => {
    const a = { ...dep(18, 0), trainNumber: '98702', lineCode: 'H' }
    const b = { ...dep(18, 0), trainNumber: '98702', lineCode: 'W' }
    const c = { ...dep(18, 0), trainNumber: null, lineCode: 'MM1WD' }
    const d = { ...dep(18, 0), trainNumber: null, lineCode: 'MM3WD' }
    expect(dedupeDepartures([a, b, c, d])).toEqual([a, c, d])
  })

  const lineStations: Record<string, string[]> = {
    W: ['CHURCHGATE', 'MAHIM JN', 'ANDHERI', 'GOREGAON'],
    H: ['CSMT', 'MAHIM JN', 'ANDHERI', 'GOREGAON'],
  }
  const lineHas = (code: string, name: string) => lineStations[code]?.includes(name) ?? false

  it('drops the copy cut short at a junction, whichever line file came first', () => {
    const harbour = { ...dep(500, 0), trainNumber: '98102', lineCode: 'H', destination: 'CSMT' }
    const western = { ...dep(500, 10), trainNumber: '98102', lineCode: 'W', destination: 'MAHIM JN' }
    expect(dedupeDepartures([western, harbour], lineHas)).toEqual([harbour])
    expect(dedupeDepartures([harbour, western], lineHas)).toEqual([harbour])
  })

  it('keeps same-line trains that share a number and minute but differ in destination', () => {
    const a = { ...dep(500, 0), trainNumber: '90001', lineCode: 'W', destination: 'CHURCHGATE' }
    const b = { ...dep(500, 18), trainNumber: '90001', lineCode: 'W', destination: 'GOREGAON' }
    expect(dedupeDepartures([a, b], lineHas)).toEqual([a, b])
  })
})

describe('countdownFor', () => {
  it('shows a countdown only on the first three rows', () => {
    expect(countdownFor(0, 505, 500, false)).toBe('in 5 min')
    expect(countdownFor(2, 510, 500, false)).toBe('in 10 min')
    expect(countdownFor(3, 510, 500, false)).toBe('')
  })
  it('hides countdowns beyond 60 minutes', () => {
    expect(countdownFor(0, 560, 500, false)).toBe('in 1h')
    expect(countdownFor(0, 561, 500, false)).toBe('')
  })
  it('counts across midnight for tomorrow departures', () => {
    expect(countdownFor(0, 5, 1435, true)).toBe('in 10 min')
    expect(countdownFor(0, 240, 1435, true)).toBe('')
  })
})
