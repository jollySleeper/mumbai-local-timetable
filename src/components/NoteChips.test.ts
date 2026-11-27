import { describe, expect, it } from 'vitest'
import { noteLabels } from './NoteChips'

describe('noteLabels', () => {
  it('reads weekend AC notes as non-AC at weekends, not weekend-only', () => {
    expect(noteLabels('AC, General on Saturday and Sunday, (VR PF1)')).toEqual(['❄ AC', 'Non-AC on Sat & Sun'])
    expect(noteLabels('AC, General on Sunday')).toEqual(['❄ AC', 'Non-AC on Sunday'])
  })

  it('does not split day phrases into contradictory chips', () => {
    expect(noteLabels('Not on Saturday and Sunday')).toEqual(['Weekdays only'])
    expect(noteLabels('Only on Saturday and Sunday')).toEqual(['Sat & Sun only'])
    expect(noteLabels('Not on Sunday & Holiday.')).toEqual(['Not on Sun & holidays'])
    expect(noteLabels('15 CAR, Not on Sunday')).toEqual(['15 Car', 'Not on Sunday'])
  })

  it('labels ladies specials', () => {
    expect(noteLabels('Ladies Spl. Sunday General')).toEqual(['Ladies special', 'General on Sunday'])
  })
})
