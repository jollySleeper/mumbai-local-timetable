import { departureService, noteInfo, type Weekday } from './service'
import type { Departure } from './types'

export interface BoardDeparture extends Departure {
  tomorrow: boolean
}

export type PatternFilter = 'ALL' | 'SLOW' | 'FAST' | 'AC'

type DedupeInput = { trainNumber: string | null; minutes: number; destination: string; origin: string; lineCode?: string }

/**
 * Dedupe merged departures: the same numbered train can appear in two line
 * files at an interchange (e.g. 98702 Goregaon-CSMT in both H and W at
 * Andheri). The copies can disagree on destination because one line's file
 * cuts the run short at the junction (W lists that train to Mahim Jn), so
 * with `lineHas` the copy ending at a station of the other line is dropped.
 * Numberless (metro) trains keep their line identity.
 */
export function dedupeDepartures<T extends DedupeInput>(
  deps: T[],
  lineHas?: (lineCode: string, stationName: string) => boolean,
): T[] {
  const out: T[] = []
  const numbered = new Map<string, number>()
  const seen = new Set<string>()
  for (const d of deps) {
    if (!d.trainNumber) {
      const key = `${d.origin}|${d.destination}|${d.minutes}|${d.lineCode ?? ''}`
      if (!seen.has(key)) {
        seen.add(key)
        out.push(d)
      }
      continue
    }
    const key = `${d.trainNumber}|${d.minutes}`
    const at = numbered.get(key)
    if (at === undefined) {
      numbered.set(key, out.length)
      out.push(d)
      continue
    }
    const kept = out[at]
    if (kept.destination === d.destination) continue
    if (lineHas && kept.lineCode && d.lineCode && kept.lineCode !== d.lineCode) {
      const keptTruncated = lineHas(d.lineCode, kept.destination) && !lineHas(kept.lineCode, d.destination)
      const newTruncated = lineHas(kept.lineCode, d.destination) && !lineHas(d.lineCode, kept.destination)
      if (keptTruncated) {
        out[at] = d
        continue
      }
      if (newTruncated) continue
    }
    out.push(d)
  }
  return out
}

/** Trains you can actually board: exclude trains terminating at this station. */
export function departingTrains<T extends { destination: string }>(deps: T[], stationName: string): T[] {
  return deps.filter((d) => d.destination !== stationName)
}

/**
 * Specific filters (redesign v2, per user request — kept separate, never a
 * guessed combined list):
 * - originatingFrom: only trains whose journey starts at that station
 * - terminatingAt: only trains whose final destination is that station
 * - pattern: ALL / SLOW / FAST / AC (AC rakes, read from the note; whether
 *   one runs as AC on a given day is the caller's to check)
 */
export function applyBoardFilters<T extends { origin: string; destination: string; pattern: string; note: string }>(
  deps: T[],
  opts: { originatingFrom?: string; terminatingAt?: string; pattern?: PatternFilter },
): T[] {
  let out = deps
  if (opts.originatingFrom) out = out.filter((d) => d.origin === opts.originatingFrom)
  if (opts.terminatingAt) out = out.filter((d) => d.destination === opts.terminatingAt)
  if (opts.pattern && opts.pattern !== 'ALL') {
    out = out.filter((d) => {
      if (opts.pattern === 'AC') return noteInfo(d.note).ac
      const p = d.pattern.trim()
      const isFast = p.startsWith('F') || p.startsWith('SF')
      const isSlow = p.startsWith('S') && !p.startsWith('SF')
      return opts.pattern === 'FAST' ? isFast : isSlow
    })
  }
  return out
}

/**
 * Next-trains list (§6.1): departures with minutes >= now-1 first, in order;
 * filled up to `count` with the first departures of the day labelled tomorrow,
 * so the board never shows an empty screen at end of service.
 */
export function selectNext<T extends Departure>(deps: T[], now: number, count = 50): (T & { tomorrow: boolean })[] {
  const sorted = [...deps].sort((a, b) => a.minutes - b.minutes)
  const remaining = sorted.filter((d) => d.minutes >= now - 1)
  const result: (T & { tomorrow: boolean })[] = remaining.slice(0, count).map((d) => ({ ...d, tomorrow: false }))
  if (result.length < count) {
    for (const d of sorted) {
      if (result.length >= count) break
      result.push({ ...d, tomorrow: true })
    }
  }
  return result
}

/** Like selectNext, but only trains that run on their day (for "next train" summaries). */
export function selectNextRunning<T extends Departure>(
  deps: T[],
  now: number,
  today: Weekday,
  count: number,
): (T & { tomorrow: boolean })[] {
  return selectNext(deps, now, deps.length + count)
    .filter((d) => departureService(d, today).runs)
    .slice(0, count)
}

export const COUNTDOWN_ROWS = 3
export const COUNTDOWN_WINDOW_MIN = 60

/**
 * Countdown shown only on the first few rows and only within the hour, so
 * the list reads as a timetable rather than a wall of "in N min" labels.
 */
export function countdownFor(row: number, minutes: number, now: number, tomorrow: boolean): string {
  if (row >= COUNTDOWN_ROWS) return ''
  if (minutes + (tomorrow ? 1440 : 0) - now > COUNTDOWN_WINDOW_MIN) return ''
  return relativeFor(minutes, now, tomorrow)
}

/** Relative label taking tomorrow into account: minutes may be +1440. */
export function relativeFor(minutes: number, now: number, tomorrow: boolean): string {
  const diff = minutes + (tomorrow ? 1440 : 0) - now
  if (diff < 0) return ''
  if (diff === 0) return 'now'
  if (diff < 60) return `in ${diff} min`
  const h = Math.floor(diff / 60)
  const m = diff % 60
  return m ? `in ${h}h ${m}m` : `in ${h}h`
}
