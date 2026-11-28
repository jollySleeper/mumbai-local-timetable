// Display formatting helpers (BUILD_SPEC §2.3.6–2.3.8, §6, Commit 6).

const TITLE_EXCEPTIONS: Record<string, string> = {
  BKC: 'BKC',
  CBD: 'CBD',
  CSMT: 'CSMT',
  GTB: 'GTB',
  JB: 'JB',
  JVLR: 'JVLR',
  RBI: 'RBI',
}

function titleWord(word: string): string {
  const upper = word.replace(/[()]/g, '').toUpperCase()
  if (TITLE_EXCEPTIONS[upper]) {
    return word.startsWith('(') ? `(${TITLE_EXCEPTIONS[upper]})` : TITLE_EXCEPTIONS[upper]
  }
  const lower = word.toLowerCase()
  // "(west)" -> "(West)", "jn" -> "Jn", "road" -> "Road"
  return lower.replace(/\(?([a-z])/, (c) => c.toUpperCase())
}

/** Title-case a raw uppercase station name for display only. Never use for lookups. */
export function titleCase(raw: string): string {
  if (!raw) return ''
  return raw.split(' ').map(titleWord).join(' ')
}

/** Normalise messy service_pattern for display (§2.3.6). Always keep raw for detail. */
export function patternLabel(pattern: string): string {
  const p = (pattern || '').trim()
  if (!p) return ''
  if (p.startsWith('SF')) return 'Fast'
  if (p.startsWith('S')) return 'Slow'
  if (p.startsWith('F')) return 'Fast'
  return p
}

const LINE_SHORT: Record<string, string> = {
  W: 'Western',
  C: 'Central',
  H: 'Harbour',
  T: 'Trans-Harbour',
  U: 'Uran',
  DVP: 'Diva–Dahanu / Panvel',
  DPR: 'Diva–Panvel–Roha',
  P: 'Pune–Lonavla',
  NM: 'Neral–Matheran',
  MM1WD: 'Metro 1',
  MM1WE: 'Metro 1',
  MM3WD: 'Metro 3',
  MM3WE: 'Metro 3',
  MMAD: 'Metro',
  MMAD2: 'Metro',
  MMAD3: 'Metro',
  NMM1: 'Navi Mumbai Metro',
  NMM1_2: 'Navi Mumbai Metro',
  MONO1: 'Monorail',
  MONO1WE: 'Monorail',
}

/** Short line name for qualifiers and metro tab titles, e.g. "Harbour", "Metro 1". */
export function lineShortName(code: string): string {
  return LINE_SHORT[code] ?? code
}

// Station badges group weekday/weekend metro variants under one family code.
const FAMILY_NAMES: Record<string, string> = { MM1: 'Metro 1', MM3: 'Metro 3', MONO: 'Monorail' }
const SUBURBAN_LINES = new Set(['W', 'C', 'H', 'T', 'U'])

/** Lines in full for a direction or route, e.g. "Central line", "Western · Harbour lines". */
export function linesLabel(badges: string[]): string {
  const suburban = [...new Set(badges.filter((b) => SUBURBAN_LINES.has(b)).map(lineShortName))]
  const others = [...new Set(badges.filter((b) => !SUBURBAN_LINES.has(b)).map((b) => FAMILY_NAMES[b] ?? lineShortName(b)))]
  const parts = suburban.length ? [`${suburban.join(' · ')} ${suburban.length > 1 ? 'lines' : 'line'}`] : []
  return [...parts, ...others].join(' · ')
}

/** Platform display (§2.3.7): "" -> "", "3|4" -> "PF 3/4", "6" -> "PF 6". */
export function platformLabel(pf: string): string {
  if (!pf) return ''
  return `PF ${pf.replace(/\|/g, '/')}`
}
