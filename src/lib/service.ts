import { titleCase } from './format'

// Reading the free-text train note into what a rider needs: which days the
// train runs, whether it is AC or a Ladies Special on a given day, and the
// details worth a line of text. Rules consume the text they match so the
// leftover (express names, "From Thane") can be shown as written.

/** 0 Sunday … 6 Saturday, as Date#getDay. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6

const ALL_DAYS: Weekday[] = [0, 1, 2, 3, 4, 5, 6]
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const DAY_INDEX: Record<string, Weekday> = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 }

const DAY = String.raw`(?:mon|tues|wednes|thurs|fri|satur|sun)day|holidays?`
const DAY_LIST = String.raw`((?:${DAY})(?:\s*(?:,|&|and)\s*(?:${DAY}))*)`

export interface ServiceNote {
  ac: boolean
  ladiesSpecial: boolean
  /** Days an AC rake or Ladies Special runs as an ordinary train. */
  generalOn: Weekday[]
  /** Days the train runs; all seven when the note sets no rule. */
  runsOn: Weekday[]
  notOnHolidays: boolean
  cars: string | null
  /** e.g. "3 ladies coaches at Thane end" */
  ladiesCoaches: string | null
  /** Platforms at other stations, e.g. "BO PF2": useful on the train page, noise on a board. */
  otherPlatforms: string[]
  /** Text no rule recognised, e.g. "Vasai - Diva Memu" or "From Thane". */
  extra: string | null
}

function parseDays(list: string): { days: Weekday[]; holidays: boolean } {
  const days: Weekday[] = []
  let holidays = false
  for (const m of list.toLowerCase().matchAll(new RegExp(DAY, 'g'))) {
    if (m[0].startsWith('holiday')) holidays = true
    else days.push(DAY_INDEX[m[0].slice(0, 3)])
  }
  return { days, holidays }
}

export function parseNote(note: string): ServiceNote {
  let rest = ` ${note || ''} `
  const take = (re: RegExp): RegExpMatchArray[] => {
    const found = [...rest.matchAll(re)]
    rest = rest.replace(re, ' ')
    return found
  }

  const otherPlatforms = take(/\(?\b([A-Z]{2,4})\s*PF\s*(\d+[A-Z]?)\)?/g).map((m) => `${m[1]} PF${m[2]}`)

  const coaches = take(/(\d+)\s*coaches\s+for\s+ladies\s+from\s+([a-z ]+?)\s+end\b\.?/gi)[0]
  const ladiesCoaches = coaches ? `${coaches[1]} ladies coaches at ${titleCase(coaches[2].trim().toUpperCase())} end` : null

  const ladiesSpecial = take(/\bladies\s*sp(?:l|ecial)\b\.?/gi).length > 0

  const generalOn = new Set<Weekday>()
  for (const m of [
    ...take(new RegExp(String.raw`\bgeneral\s+on\s+${DAY_LIST}`, 'gi')),
    ...take(new RegExp(String.raw`${DAY_LIST}\s+general\b`, 'gi')),
  ]) {
    for (const d of parseDays(m[1]).days) generalOn.add(d)
  }

  let runsOn = new Set<Weekday>(ALL_DAYS)
  let notOnHolidays = false
  for (const m of take(new RegExp(String.raw`\bnot\s+on\s+${DAY_LIST}\.?`, 'gi'))) {
    const { days, holidays } = parseDays(m[1])
    for (const d of days) runsOn.delete(d)
    notOnHolidays ||= holidays
  }
  for (const m of [
    ...take(new RegExp(String.raw`\bonly\s+on\s+${DAY_LIST}`, 'gi')),
    ...take(new RegExp(String.raw`${DAY_LIST}\s+only\b`, 'gi')),
  ]) {
    const only = new Set(parseDays(m[1]).days)
    runsOn = new Set([...runsOn].filter((d) => only.has(d)))
  }

  const ac = take(/\bac\b/gi).length > 0
  const car = take(/\b(\d{2})\s*car\b/gi)[0]
  take(/\bharbour\b/gi)

  const extra = rest
    .split(',')
    .map((s) => s.replace(/^[\s.&]+|[\s.&]+$/g, '').replace(/\s+/g, ' '))
    .filter((s) => s.length > 1)
    .join(', ')

  return {
    ac,
    ladiesSpecial,
    generalOn: [...generalOn].sort(),
    runsOn: [...runsOn].sort(),
    notOnHolidays,
    cars: car ? `${car[1]}-car` : null,
    ladiesCoaches,
    otherPlatforms,
    extra: extra || null,
  }
}

const parsed = new Map<string, ServiceNote>()

/** parseNote, remembered: a board reads the same few dozen notes on every row. */
export function noteInfo(note: string): ServiceNote {
  let n = parsed.get(note)
  if (!n) {
    n = parseNote(note)
    parsed.set(note, n)
  }
  return n
}

/** IST weekday, never the device's own day. */
export function weekdayIST(now: Date = new Date()): Weekday {
  const wd = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Kolkata', weekday: 'short' }).format(now)
  return DAY_INDEX[wd.slice(0, 3).toLowerCase()]
}

/**
 * The day whose running rules apply to a departure row: the board's day,
 * moved on for tomorrow's rows and back when the run left its origin before
 * midnight (a "Not on Sunday" train leaving at 23:34 on Saturday still runs
 * through 00:02 on Sunday).
 */
export function serviceDay(today: Weekday, tomorrow: boolean, fromPreviousDay: boolean): Weekday {
  return ((today + (tomorrow ? 1 : 0) - (fromPreviousDay ? 1 : 0) + 7) % 7) as Weekday
}

export interface ServiceOnDay {
  runs: boolean
  /** Air-conditioned on that day (an AC rake running as general is not). */
  ac: boolean
  ladies: boolean
  /** An AC rake or Ladies Special running as an ordinary train that day. */
  general: boolean
}

export function serviceOn(n: ServiceNote, day: Weekday): ServiceOnDay {
  const general = (n.ac || n.ladiesSpecial) && n.generalOn.includes(day)
  return {
    runs: n.runsOn.includes(day),
    ac: n.ac && !general,
    ladies: n.ladiesSpecial && !general,
    general,
  }
}

export interface DepartureService extends ServiceOnDay {
  note: ServiceNote
}

/** How a board row's train runs on its own service day (see serviceDay). */
export function departureService(
  dep: { note: string; tomorrow?: boolean; fromPreviousDay?: boolean },
  today: Weekday,
): DepartureService {
  const note = noteInfo(dep.note)
  return { note, ...serviceOn(note, serviceDay(today, dep.tomorrow ?? false, dep.fromPreviousDay ?? false)) }
}

function joinDays(days: Weekday[], plural: boolean): string {
  if (days.length === 2 && days.includes(0) && days.includes(6)) return 'Sat & Sun'
  const names = days.map((d) => DAY_NAMES[d] + (plural ? 's' : ''))
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} & ${names[names.length - 1]}` : (names[0] ?? '')
}

/** Monday-first week so "Fri & Sat" and "Sat & Sun" read in order. */
function weekOrder(days: Weekday[]): Weekday[] {
  return [...days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7))
}

/** The running-days rule as a short phrase, e.g. "Not on Sundays & holidays"; null when it runs daily. */
export function runningDaysLabel(n: ServiceNote): string | null {
  const excluded = ALL_DAYS.filter((d) => !n.runsOn.includes(d))
  let label: string | null
  if (excluded.length === 0) label = null
  else if (excluded.length === 2 && excluded.includes(0) && excluded.includes(6)) label = 'Weekdays only'
  else if (excluded.length <= 3) label = `Not on ${joinDays(weekOrder(excluded), true)}`
  else label = `${joinDays(weekOrder(n.runsOn), true)} only`
  if (!n.notOnHolidays) return label
  if (!label) return 'Not on holidays'
  return label.startsWith('Not on') ? `${label} & holidays` : `${label}, not on holidays`
}

/** e.g. "General on Sundays" for a Ladies Special, "Non-AC on Sat & Sun" for an AC rake. */
export function generalDaysLabel(n: ServiceNote): string | null {
  if (n.generalOn.length === 0 || !(n.ac || n.ladiesSpecial)) return null
  const days = joinDays(weekOrder(n.generalOn), true)
  return n.ac ? `Non-AC on ${days}` : `General on ${days}`
}
