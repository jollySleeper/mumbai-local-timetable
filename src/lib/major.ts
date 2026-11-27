// Major stations highlighted in emerald in the train timeline, mirroring the
// familiar commuter emphasis on principal junctions and hubs. Display only.
export const MAJOR_STATIONS = new Set([
  'CHURCHGATE', 'MUMBAI CENTRAL', 'DADAR', 'BANDRA', 'ANDHERI', 'BORIVALI',
  'VASAI ROAD', 'BHAYANDAR', 'VIRAR', 'DAHANU ROAD', 'CSMT', 'KURLA',
  'GHATKOPAR', 'THANE', 'KALYAN', 'DOMBIVLI', 'PANVEL', 'VASHI', 'NERUL',
  'BELAPUR CBD', 'KHARGHAR', 'PUNE JUNCTION', 'PUNE', 'LONAVLA', 'DIVA JN', 'ROHA',
])

/** Curated top hubs in commuter priority order for the default Popular tab. */
export const POPULAR_HUB_ORDER = [
  'ANDHERI',
  'DADAR',
  'CSMT',
  'CHURCHGATE',
  'BORIVALI',
  'THANE',
  'BANDRA',
  'KURLA',
  'GHATKOPAR',
  'KALYAN',
  'VIRAR',
  'PANVEL',
  'MUMBAI CENTRAL',
  'VASAI ROAD',
  'DOMBIVLI',
  'VASHI',
]

export function sideLabel(side: string): string {
  if (side === 'L') return 'LEFT'
  if (side === 'R') return 'RIGHT'
  if (side === 'B') return 'BOTH'
  return side
}

export function sideShort(side: string): string {
  if (side === 'L') return 'Left'
  if (side === 'R') return 'Right'
  if (side === 'B') return 'Both'
  return side
}
