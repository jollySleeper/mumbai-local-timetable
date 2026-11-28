import { describe, expect, it } from 'vitest'
import {
  clusterOf,
  departureCluster,
  directionGroups,
  findReturnRoute,
  mergeStations,
  type StationDeparture,
} from './stations'
import type { LineInfo } from './types'

// Real station indexes from the generated data (subset of each line).
const lines: LineInfo[] = [
  {
    code: 'W', name: 'Western', headerA: 'CHURCHGATE', headerB: 'VIRAR, DAHANU',
    stations: [
      { index: 0, name: 'CHURCHGATE' }, { index: 10, name: 'MAHIM JN' }, { index: 11, name: 'BANDRA' },
      { index: 14, name: 'VILE PARLE' }, { index: 15, name: 'ANDHERI' }, { index: 16, name: 'JOGESHWARI' },
      { index: 18, name: 'GOREGAON' }, { index: 21, name: 'BORIVALI' }, { index: 28, name: 'VIRAR' },
      { index: 36, name: 'DAHANU ROAD' },
    ],
  },
  {
    code: 'H', name: 'Harbour', headerA: 'CSMT', headerB: 'PANVEL, ANDHERI/GOREGAON',
    stations: [
      { index: 0, name: 'CSMT' }, { index: 9, name: 'MAHIM JN' }, { index: 10, name: 'BANDRA' },
      { index: 13, name: 'VILE PARLE' }, { index: 14, name: 'ANDHERI' }, { index: 15, name: 'JOGESHWARI' },
      { index: 17, name: 'GOREGAON' }, { index: 20, name: 'KURLA' }, { index: 25, name: 'VASHI' },
      { index: 27, name: 'JUINAGAR' }, { index: 34, name: 'PANVEL' },
    ],
  },
  {
    code: 'T', name: 'Trans-Harbour', headerA: 'THANE', headerB: 'VASHI, NERUL, PANVEL',
    stations: [{ index: 0, name: 'THANE' }, { index: 8, name: 'VASHI' }, { index: 9, name: 'JUINAGAR' }, { index: 16, name: 'PANVEL' }],
  },
  {
    code: 'MM1WD', name: 'Metro 1 — Weekday', headerA: 'VERSOVA', headerB: 'GHATKOPAR',
    stations: [{ index: 0, name: 'VERSOVA' }, { index: 3, name: 'ANDHERI' }, { index: 11, name: 'GHATKOPAR' }],
  },
  {
    code: 'MM1WE', name: 'Metro 1 — Weekend', headerA: 'VERSOVA', headerB: 'GHATKOPAR',
    stations: [{ index: 0, name: 'VERSOVA' }, { index: 3, name: 'ANDHERI' }, { index: 11, name: 'GHATKOPAR' }],
  },
]

const all = mergeStations(lines, false)
const station = (name: string) => all.find((s) => s.name === name)!

function dep(lineCode: string, destination: string, destinationIndex: number, nextIndex: number | null, minutes = 480): StationDeparture {
  return {
    minutes,
    trainId: `${lineCode}:${minutes}`,
    trainNumber: lineCode.startsWith('MM') ? null : String(90000 + minutes),
    destination,
    destinationIndex,
    destinationDisplay: destination,
    origin: 'X',
    pattern: 'S',
    note: '',
    platform: '',
    side: '',
    nextIndex,
    arrivalMinutes: null,
    stopsAhead: null,
    fromPreviousDay: false,
    lineCode,
    instanceIndex: 0,
  }
}

describe('mergeStations', () => {
  it('merges Andheri across lines and picks one metro variant', () => {
    const andheri = station('ANDHERI')
    expect(andheri.instances.map((i) => i.lineCode).sort()).toEqual(['H', 'MM1WD', 'W'])
    expect(andheri.badges.sort()).toEqual(['H', 'MM1', 'W'])
    const weekend = mergeStations(lines, true).find((s) => s.name === 'ANDHERI')!
    expect(weekend.instances.map((i) => i.lineCode)).toContain('MM1WE')
  })
})

describe('departureCluster', () => {
  const andheri = station('ANDHERI')

  it('files Harbour trains to Goregaon with Western trains towards Virar', () => {
    expect(departureCluster(andheri, dep('H', 'GOREGAON', 17, 15))).toBe('VIRAR')
  })

  it('uses the next stop, so Andheri -> Panvel (via Bandra) is southbound', () => {
    expect(departureCluster(andheri, dep('H', 'PANVEL', 34, 13))).toBe('SOUTH')
    expect(departureCluster(andheri, dep('H', 'CSMT', 0, 13))).toBe('SOUTH')
  })

  it('keeps Western and metro trains on their own corridors', () => {
    expect(departureCluster(andheri, dep('W', 'CHURCHGATE', 0, 14))).toBe('SOUTH')
    expect(departureCluster(andheri, dep('W', 'BORIVALI', 21, 16))).toBe('VIRAR')
    expect(departureCluster(andheri, dep('MM1WD', 'GHATKOPAR', 11, 4))).toBe('GHATKOPAR')
  })

  it('merges Trans-Harbour trains to Panvel into Harbour but keeps Thane separate at Vashi', () => {
    const vashi = station('VASHI')
    expect(departureCluster(vashi, dep('T', 'PANVEL', 16, 9))).toBe('PANVEL')
    expect(departureCluster(vashi, dep('T', 'THANE', 0, 7))).toBe('THANE')
  })

  it('returns null for trains terminating at the station', () => {
    expect(departureCluster(andheri, dep('H', 'ANDHERI', 14, null))).toBeNull()
  })
})

describe('directionGroups', () => {
  const andheri = station('ANDHERI')
  const deps = [
    ...Array.from({ length: 10 }, (_, i) => dep('W', 'CHURCHGATE', 0, 14, 400 + i)),
    dep('H', 'CSMT', 0, 13, 420),
    dep('H', 'PANVEL', 34, 13, 421),
    dep('W', 'MAHIM JN', 10, 14, 422),
    ...Array.from({ length: 4 }, (_, i) => dep('W', 'BORIVALI', 21, 16, 430 + i)),
    ...Array.from({ length: 3 }, (_, i) => dep('W', 'VIRAR', 28, 16, 440 + i)),
    dep('H', 'GOREGAON', 17, 15, 450),
    dep('MM1WD', 'GHATKOPAR', 11, 4, 460),
  ]
  const groups = directionGroups(andheri, deps)

  it('drops directions with no departures and keeps the busiest corridor first', () => {
    expect(groups.map((g) => g.slug)).toEqual(['south', 'virar', 'ghatkopar'])
  })

  it('labels groups from the destinations actually served, terminals included', () => {
    const south = groups.find((g) => g.slug === 'south')!
    expect(south.label).toBe('Churchgate · CSMT · Panvel')
    expect(south.title).toBe('Towards Churchgate · CSMT · Panvel')
    expect(south.departures).toHaveLength(13)
    const virar = groups.find((g) => g.slug === 'virar')!
    expect(virar.label).toBe('Borivali · Virar · Goregaon')
    expect(virar.badges.sort()).toEqual(['H', 'W'])
    expect(clusterOf('VIRAR, DAHANU')).toBe('VIRAR')
  })

  it('titles metro-only groups by line', () => {
    const metro = groups.find((g) => g.slug === 'ghatkopar')!
    expect(metro.metroOnly).toBe(true)
    expect(metro.title).toBe('Metro 1 → Ghatkopar')
  })
})

describe('findReturnRoute', () => {
  const fav = { stationName: 'ANDHERI', cluster: 'SOUTH', slug: 'south', label: 'Churchgate · CSMT · Panvel' }

  it('boards at the most frequent destination heading back to the saved station', () => {
    expect(findReturnRoute(all, fav, { topDestination: 'CHURCHGATE', lineCodes: ['W', 'H'] })).toEqual({
      stationName: 'CHURCHGATE',
      slug: 'virar',
    })
  })

  it('stays on the metro for metro routes', () => {
    const metroFav = { ...fav, cluster: 'GHATKOPAR', slug: 'ghatkopar', label: 'Ghatkopar' }
    expect(findReturnRoute(all, metroFav, { topDestination: 'GHATKOPAR', lineCodes: ['MM1WD'] })).toEqual({
      stationName: 'GHATKOPAR',
      slug: 'versova',
    })
  })

  it('returns null when there is no other station to return from', () => {
    expect(findReturnRoute(all, fav, { topDestination: '', lineCodes: ['W'] })).toBeNull()
  })
})
