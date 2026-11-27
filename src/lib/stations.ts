import type { FavRoute } from './favourites'
import { titleCase } from './format'
import type { LineInfo } from './types'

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

export interface DirectionGroup {
  cluster: string
  slug: string
  label: string
  directions: { instance: StationInstance; dir: 'A' | 'B' }[]
}

/**
 * Clean human label parts for a header string, excluding `excludeStation` so
 * Andheri never says "Towards Panvel / Andheri / Goregaon".
 */
function headerParts(header: string, excludeStation: string): string[] {
  const ex = excludeStation.trim().toUpperCase()
  const raw = header
    .split(/[,/]/)
    .map((p) => p.replace(/\.$/, '').trim())
    .filter(Boolean)
  const filtered = raw.filter((p) => p.toUpperCase() !== ex)
  const use = filtered.length > 0 ? filtered : raw
  return use.map((p) => titleCase(p))
}

/** Destination groups for a station, merged by terminal cluster. */
export function directionGroups(station: UnifiedStation): DirectionGroup[] {
  const groups = new Map<string, DirectionGroup>()
  const partsMap = new Map<string, Set<string>>()

  const add = (instance: StationInstance, dir: 'A' | 'B') => {
    const header = dir === 'A' ? instance.headerA : instance.headerB
    const cluster = clusterOf(header)
    const slug = clusterSlug(cluster)
    let set = partsMap.get(slug)
    if (!set) {
      set = new Set<string>()
      partsMap.set(slug, set)
    }
    for (const part of headerParts(header, station.name)) {
      set.add(part)
    }
    const label = [...set].join(' & ')
    const existing = groups.get(slug)
    if (!existing) {
      groups.set(slug, { cluster, slug, label, directions: [{ instance, dir }] })
    } else {
      existing.label = label
      existing.directions.push({ instance, dir })
    }
  }

  for (const inst of station.instances) {
    if (inst.stationIndex > inst.firstIndex) add(inst, 'A')
    if (inst.stationIndex < inst.lastIndex) add(inst, 'B')
  }
  return [...groups.values()]
}

/** Cluster a departure belongs to from one station instance, or null if it terminates there. */
export function departureCluster(instance: StationInstance, destIndex: number): string | null {
  if (destIndex === instance.stationIndex) return null
  const header = destIndex < instance.stationIndex ? instance.headerA : instance.headerB
  return clusterOf(header)
}

/**
 * Compute a sensible return commute target for a saved route:
 * e.g. Andheri -> CSMT & Churchgate flips to Churchgate (or CSMT) heading back
 * along the opposite corridor; Virar -> Churchgate flips to Churchgate -> Virar.
 */
export function findReturnRoute(
  unified: UnifiedStation[],
  fav: FavRoute,
): { stationName: string; slug: string; label: string } | null {
  const originSt = unified.find((s) => s.name === fav.stationName)
  if (!originSt) return null
  const group = directionGroups(originSt).find((g) => g.slug === fav.slug)
  if (!group || group.directions.length === 0) return null

  const primary = group.directions[0]
  const termName = primary.dir === 'A' ? primary.instance.terminalA : primary.instance.terminalB
  const termStation = unified.find((s) => s.name === termName)
  if (termStation && termStation.name !== fav.stationName) {
    const termGroups = directionGroups(termStation)
    const back =
      termGroups.find((tg) =>
        tg.directions.some(
          (d) => d.instance.lineCode === primary.instance.lineCode && d.dir !== primary.dir,
        ),
      ) ?? termGroups[0]
    if (back) {
      return { stationName: termStation.name, slug: back.slug, label: back.label }
    }
  }

  const other = directionGroups(originSt).find((g) => g.slug !== fav.slug)
  return other ? { stationName: originSt.name, slug: other.slug, label: other.label } : null
}
