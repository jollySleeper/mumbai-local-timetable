import type { FavRoute } from './favourites'
import { lineShortName, titleCase } from './format'
import type { Departure, LineInfo } from './types'

// Unified stations: merge line-stations by raw station name so Andheri is one
// station with W/H/MM1 instances. Weekday/weekend variant datasets (MM1WD/MM1WE
// etc.) stay separate on disk (spec §2.3.3), with the active variant for the
// current IST day picked for display.

export interface StationInstance {
  lineCode: string
  lineName: string
  stationIndex: number
  firstIndex: number
  lastIndex: number
  headerA: string
  headerB: string
  terminalA: string
  terminalB: string
  badge: string
  /** Station name -> index on this line (shared by every instance of the line). */
  stationsByName: ReadonlyMap<string, number>
}

export interface UnifiedStation {
  name: string
  instances: StationInstance[]
  badges: string[]
}

const VARIANTS: Record<string, { family: string; kind: 'WD' | 'WE' }> = {
  MM1WD: { family: 'MM1', kind: 'WD' },
  MM1WE: { family: 'MM1', kind: 'WE' },
  MM3WD: { family: 'MM3', kind: 'WD' },
  MM3WE: { family: 'MM3', kind: 'WE' },
  MONO1: { family: 'MONO', kind: 'WD' },
  MONO1WE: { family: 'MONO', kind: 'WE' },
}

export function badgeFor(lineCode: string): string {
  return VARIANTS[lineCode]?.family ?? lineCode
}

/** Metro and monorail lines: no train numbers and no live running status. */
export function isMetroLine(lineCode: string): boolean {
  return /^(MM|MONO|NMM)/.test(lineCode)
}

/** IST weekend (Sat/Sun) via Intl, never device-local day for schedule choice. */
export function isWeekendIST(now: Date = new Date()): boolean {
  const wd = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Kolkata', weekday: 'short' }).format(now)
  return wd === 'Sat' || wd === 'Sun'
}

function activeInstances(instances: StationInstance[], weekend: boolean): StationInstance[] {
  const byFamily = new Map<string, StationInstance[]>()
  const passthrough: StationInstance[] = []
  for (const inst of instances) {
    const v = VARIANTS[inst.lineCode]
    if (!v) {
      passthrough.push(inst)
    } else {
      const arr = byFamily.get(v.family) ?? []
      arr.push(inst)
      byFamily.set(v.family, arr)
    }
  }
  const picked: StationInstance[] = []
  for (const [, arr] of byFamily) {
    const want = weekend ? 'WE' : 'WD'
    picked.push(arr.find((i) => VARIANTS[i.lineCode].kind === want) ?? arr[0])
  }
  return [...passthrough, ...picked]
}

export function mergeStations(lines: LineInfo[], weekend: boolean = isWeekendIST()): UnifiedStation[] {
  const map = new Map<string, StationInstance[]>()
  for (const line of lines) {
    const firstSt = line.stations[0]
    const lastSt = line.stations[line.stations.length - 1]
    const termA = firstSt?.name ?? ''
    const termB = lastSt?.name ?? ''
    const firstIndex = firstSt?.index ?? 0
    const lastIndex = lastSt?.index ?? Math.max(0, line.stations.length - 1)
    const stationsByName = new Map(line.stations.map((s) => [s.name, s.index]))
    for (const st of line.stations) {
      const inst: StationInstance = {
        lineCode: line.code,
        lineName: line.name,
        stationIndex: st.index,
        firstIndex,
        lastIndex,
        headerA: line.headerA,
        headerB: line.headerB,
        terminalA: termA,
        terminalB: termB,
        badge: badgeFor(line.code),
        stationsByName,
      }
      const arr = map.get(st.name) ?? []
      arr.push(inst)
      map.set(st.name, arr)
    }
  }
  return [...map.entries()]
    .map(([name, instances]) => {
      const active = activeInstances(instances, weekend)
      return { name, instances: active, badges: [...new Set(active.map((i) => i.badge))] }
    })
    .sort((a, b) => a.name.localeCompare(b.name))
}

// --- Direction clusters -------------------------------------------------
// Churchgate and CSMT are both the south Mumbai terminal cluster.

const CLUSTER_ALIASES: Record<string, string> = {
  CHURCHGATE: 'SOUTH',
  CSMT: 'SOUTH',
}

export function clusterOf(header: string): string {
  const first = (header || '').split(',')[0].trim().toUpperCase()
  return CLUSTER_ALIASES[first] ?? (first || 'OTHER')
}

export function clusterSlug(cluster: string): string {
  return cluster.toLowerCase().replace(/[^a-z0-9]+/g, '-')
}

// A suburban train whose destination is also on a busier line at this station
// travels with that line's direction: a Harbour train from Andheri to Goregaon
// belongs with Western trains towards Virar, not under Harbour's "Panvel" side.
// DVP before DPR so Panvel shows one Diva side and one Roha side, not two each.
const LINE_PRIORITY = ['W', 'C', 'H', 'T', 'DVP', 'DPR']

function linePriority(lineCode: string): number {
  const i = LINE_PRIORITY.indexOf(lineCode)
  return i === -1 ? LINE_PRIORITY.length : i
}

function byLinePriority(a: StationInstance, b: StationInstance): number {
  return linePriority(a.lineCode) - linePriority(b.lineCode)
}

function headerFor(instance: StationInstance, dir: 'A' | 'B'): string {
  return dir === 'A' ? instance.headerA : instance.headerB
}

/** Cluster for travelling from `instance` towards the station at `index` on the same line. */
function clusterTowards(instance: StationInstance, index: number): string {
  return clusterOf(headerFor(instance, index < instance.stationIndex ? 'A' : 'B'))
}

export interface StationDeparture extends Departure {
  lineCode: string
  instanceIndex: number
}

type ClusterInput = Pick<StationDeparture, 'lineCode' | 'destination' | 'destinationIndex' | 'nextIndex'>

/**
 * Direction cluster of a departure at this station, or null if it terminates
 * here. Travel direction comes from the next stop rather than the destination
 * index: Harbour lists Goregaon (17) between Andheri (14) and Kurla (20), so a
 * destination-index comparison files Andheri -> Goregaon trains under Panvel.
 */
export function departureCluster(station: UnifiedStation, dep: ClusterInput): string | null {
  const own = station.instances.find((i) => i.lineCode === dep.lineCode)
  if (!own || dep.destination === station.name) return null
  let cluster = clusterTowards(own, dep.nextIndex ?? dep.destinationIndex)
  if (isMetroLine(own.lineCode)) return cluster
  let best = linePriority(own.lineCode)
  for (const other of station.instances) {
    if (other.lineCode === own.lineCode || isMetroLine(other.lineCode)) continue
    const destIndex = other.stationsByName.get(dep.destination)
    if (destIndex === undefined || linePriority(other.lineCode) >= best) continue
    best = linePriority(other.lineCode)
    cluster = clusterTowards(other, destIndex)
  }
  return cluster
}

export interface DirectionGroup {
  cluster: string
  slug: string
  /** Main destinations actually served, e.g. "Churchgate · CSMT · Panvel". */
  label: string
  /** Tab and list title: "Towards …", or "Metro 1 → Ghatkopar" for metro-only groups. */
  title: string
  badges: string[]
  lineCodes: string[]
  metroOnly: boolean
  /** Most frequent destination; the return-trip station when flipping a saved route. */
  topDestination: string
  departures: StationDeparture[]
}

const LABEL_MIN_SHARE = 0.15
const LABEL_MAX_NAMES = 3

function headerNames(header: string): string[] {
  return header
    .split(/[,/]/)
    .map((p) => p.replace(/\.$/, '').trim().toUpperCase())
    .filter(Boolean)
}

/**
 * Destinations worth naming in a group label, most frequent first: those with
 * a meaningful share of departures, plus line terminals and header names even
 * when rare (Andheri's south group names CSMT and Panvel, not only Churchgate).
 */
function labelDestinations(station: UnifiedStation, deps: StationDeparture[]): string[] {
  const counts = new Map<string, number>()
  for (const d of deps) counts.set(d.destination, (counts.get(d.destination) ?? 0) + 1)
  const lineCodes = new Set(deps.map((d) => d.lineCode))
  const terminals = new Set<string>()
  for (const inst of station.instances) {
    if (!lineCodes.has(inst.lineCode)) continue
    for (const name of [...headerNames(inst.headerA), ...headerNames(inst.headerB), inst.terminalA, inst.terminalB]) {
      terminals.add(name)
    }
  }
  const ranked = [...counts.entries()]
    .filter(([name]) => name !== station.name)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  const named = ranked.filter(([name, n]) => n / deps.length >= LABEL_MIN_SHARE || terminals.has(name))
  return (named.length > 0 ? named : ranked).slice(0, LABEL_MAX_NAMES).map(([name]) => name)
}

/**
 * Destination groups for a station, built from the departures it actually
 * has (boardable, deduped). Groups with no departures are dropped; order
 * follows the station's lines, busiest corridor first.
 */
export function directionGroups(station: UnifiedStation, deps: StationDeparture[]): DirectionGroup[] {
  const order: string[] = []
  for (const inst of [...station.instances].sort(byLinePriority)) {
    if (inst.stationIndex > inst.firstIndex) order.push(clusterOf(inst.headerA))
    if (inst.stationIndex < inst.lastIndex) order.push(clusterOf(inst.headerB))
  }

  const byCluster = new Map<string, StationDeparture[]>()
  for (const d of deps) {
    const cluster = departureCluster(station, d)
    if (!cluster) continue
    const list = byCluster.get(cluster)
    if (list) list.push(d)
    else byCluster.set(cluster, [d])
  }

  return [...new Set([...order, ...byCluster.keys()])]
    .filter((cluster) => byCluster.has(cluster))
    .map((cluster) => {
      const departures = byCluster.get(cluster) ?? []
      const destinations = labelDestinations(station, departures)
      const label = destinations.map((d) => titleCase(d)).join(' · ')
      const lineCodes = [...new Set(departures.map((d) => d.lineCode))]
      const metroOnly = lineCodes.every(isMetroLine)
      const metroNames = [...new Set(lineCodes.map(lineShortName))]
      const title = metroOnly && metroNames.length === 1 ? `${metroNames[0]} → ${label}` : `Towards ${label}`
      return {
        cluster,
        slug: clusterSlug(cluster),
        label,
        title,
        badges: [...new Set(lineCodes.map(badgeFor))],
        lineCodes,
        metroOnly,
        topDestination: destinations[0] ?? '',
        departures,
      }
    })
}

/**
 * Return trip for a saved route: board at the group's most frequent
 * destination, heading back towards the saved station on the same kind of
 * line (Andheri → Churchgate flips to Churchgate towards Andheri).
 */
export function findReturnRoute(
  unified: UnifiedStation[],
  fav: FavRoute,
  group: Pick<DirectionGroup, 'topDestination' | 'lineCodes'>,
): { stationName: string; slug: string } | null {
  if (!group.topDestination || group.topDestination === fav.stationName) return null
  const target = unified.find((s) => s.name === group.topDestination)
  if (!target) return null
  const sameLine = (i: StationInstance) => (group.lineCodes.includes(i.lineCode) ? 0 : 1)
  const line = target.instances
    .filter((i) => i.stationsByName.has(fav.stationName))
    .sort((a, b) => sameLine(a) - sameLine(b) || byLinePriority(a, b))[0]
  const originIndex = line?.stationsByName.get(fav.stationName)
  if (!line || originIndex === undefined) return null
  return { stationName: target.name, slug: clusterSlug(clusterTowards(line, originIndex)) }
}
