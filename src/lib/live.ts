import { isMetroLine } from './stations'

/**
 * Whether a run can carry live running status once it is connected: numbered
 * suburban trains only. Metro and monorail runs stay timetable-only.
 */
export function isLiveTrackable(lineCode: string, trainNumber: string | null): boolean {
  return !!trainNumber && !isMetroLine(lineCode)
}

export type UntrackedMode = 'Metro' | 'Monorail'

/** The timetable-only mode a set of lines belongs to, or null if any is suburban rail. */
export function untrackedMode(lineCodes: string[]): UntrackedMode | null {
  if (lineCodes.length === 0 || !lineCodes.every(isMetroLine)) return null
  return lineCodes.every((c) => c.startsWith('MONO')) ? 'Monorail' : 'Metro'
}
