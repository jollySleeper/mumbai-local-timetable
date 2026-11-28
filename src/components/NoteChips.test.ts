import { describe, expect, it } from 'vitest'
import { noteChips } from './NoteChips'

const labels = (note: string) => noteChips(note).map((c) => c.label)

describe('noteChips', () => {
  it('reads weekend AC notes as non-AC at weekends, not weekend-only', () => {
    expect(labels('AC, General on Saturday and Sunday, (VR PF1)')).toEqual(['AC', 'Non-AC on Sat & Sun', 'Virar PF 1'])
    expect(labels('AC, General on Sunday')).toEqual(['AC', 'Non-AC on Sundays'])
  })

  it('does not split day phrases into contradictory chips', () => {
    expect(labels('Not on Saturday and Sunday')).toEqual(['Weekdays only'])
    expect(labels('Only on Saturday and Sunday')).toEqual(['Sat & Sun only'])
    expect(labels('Not on Sunday & Holiday.')).toEqual(['Not on Sundays & holidays'])
    expect(labels('15 CAR, Not on Sunday')).toEqual(['Not on Sundays', '15-car'])
  })

  it('labels every Ladies Special spelling, and keeps ladies coaches apart', () => {
    expect(labels('Ladies Spl. Sunday General')).toEqual(['Ladies Special', 'General on Sundays'])
    expect(labels('Ladies Spl., General on Sunday')).toEqual(['Ladies Special', 'General on Sundays'])
    expect(labels('Ladies Special, Not on Sunday')).toEqual(['Ladies Special', 'Not on Sundays'])
    expect(labels('3 Coaches for Ladies from Thane end')).toEqual(['3 ladies coaches at Thane end'])
  })

  it('keeps unrecognised text and unknown station codes as written', () => {
    expect(labels('Vasai - Diva Memu')).toEqual(['Vasai - Diva Memu'])
    expect(labels('Sunday Only, (XY PF2)')).toEqual(['Sundays only', 'XY PF2'])
    expect(labels('HARBOUR')).toEqual([])
  })
})
