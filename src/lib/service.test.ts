import { describe, expect, it } from 'vitest'
import { generalDaysLabel, parseNote, runningDaysLabel, serviceDay, serviceOn, weekdayIST } from './service'

const SUN = 0
const SAT = 6
const MON = 1

describe('parseNote', () => {
  it('reads Ladies Specials in every spelling the timetable uses', () => {
    for (const note of [
      'Ladies Spl. Sunday General',
      'Ladies Spl., Sunday General',
      'Sunday General, Ladies Spl',
      'Ladies Spl., General on Sunday',
    ]) {
      const n = parseNote(note)
      expect(n.ladiesSpecial).toBe(true)
      expect(n.ac).toBe(false)
      expect(n.generalOn).toEqual([SUN])
      expect(n.extra).toBeNull()
      expect(generalDaysLabel(n)).toBe('General on Sundays')
    }
    const notSunday = parseNote('Ladies Special, Not on Sunday')
    expect(notSunday.ladiesSpecial).toBe(true)
    expect(runningDaysLabel(notSunday)).toBe('Not on Sundays')
  })

  it('keeps extra ladies coaches apart from Ladies Specials', () => {
    const n = parseNote('3 Coaches for Ladies from Kalyan end , (KYN PF1A)')
    expect(n.ladiesSpecial).toBe(false)
    expect(n.ladiesCoaches).toBe('3 ladies coaches at Kalyan end')
    expect(n.otherPlatforms).toEqual(['KYN PF1A'])
    expect(n.extra).toBeNull()
  })

  it('reads AC rakes that run as general trains at weekends', () => {
    const n = parseNote('AC, General on Saturday and Sunday, (VR PF1)')
    expect(n.ac).toBe(true)
    expect(n.generalOn).toEqual([SUN, SAT])
    expect(n.runsOn).toHaveLength(7)
    expect(n.otherPlatforms).toEqual(['VR PF1'])
    expect(generalDaysLabel(n)).toBe('Non-AC on Sat & Sun')
    expect(generalDaysLabel(parseNote('AC, General on Sunday'))).toBe('Non-AC on Sundays')
  })

  it('does not read "coaches" as AC', () => {
    expect(parseNote('3 Coaches for Ladies from Thane end').ac).toBe(false)
  })

  it('turns day rules into running days', () => {
    const label = (note: string) => runningDaysLabel(parseNote(note))
    expect(label('Not on Sunday')).toBe('Not on Sundays')
    expect(label('Not on Sunday & Holiday.')).toBe('Not on Sundays & holidays')
    expect(label('Not on Sunday and Holidays, (BO PF1)')).toBe('Not on Sundays & holidays')
    expect(label('Not on Saturday and Sunday')).toBe('Weekdays only')
    expect(label('Only on Saturday and Sunday')).toBe('Sat & Sun only')
    expect(label('Sunday Only, (BO PF2)')).toBe('Sundays only')
    expect(label('Not on Friday & Saturday, Bandra T - Udhna Passenger')).toBe('Not on Fridays & Saturdays')
    expect(label('HARBOUR, Borivali Train, Not on Saturday')).toBe('Not on Saturdays')
    expect(label('15 CAR')).toBeNull()
  })

  it('keeps unrecognised text as written', () => {
    expect(parseNote('Diva - Pen Memu, Not on Saturday and Sunday').extra).toBe('Diva - Pen Memu')
    expect(parseNote('Not on Friday & Saturday, Bandra T - Udhna Passenger').extra).toBe('Bandra T - Udhna Passenger')
    expect(parseNote('HARBOUR, Borivali Train, Not on Saturday').extra).toBe('Borivali Train')
    expect(parseNote('Flying Ranee (Only Pass Holders Allowed)').extra).toBe('Flying Ranee (Only Pass Holders Allowed)')
    expect(parseNote('From Thane, 3 Coaches for Ladies from CSMT end').extra).toBe('From Thane')
    expect(parseNote('HARBOUR').extra).toBeNull()
  })

  it('separates car counts and platforms at other stations', () => {
    const n = parseNote('15 CAR, Not on Sunday, (VR PF1)')
    expect(n.cars).toBe('15-car')
    expect(n.otherPlatforms).toEqual(['VR PF1'])
    expect(n.extra).toBeNull()
    expect(parseNote('AC, BHY PF3').otherPlatforms).toEqual(['BHY PF3'])
    expect(parseNote('15 CAR (VR PF1)').cars).toBe('15-car')
  })
})

describe('serviceOn', () => {
  it('drops Ladies and AC status on their general days', () => {
    const ladies = parseNote('Ladies Spl. Sunday General')
    expect(serviceOn(ladies, MON)).toEqual({ runs: true, ac: false, ladies: true, general: false })
    expect(serviceOn(ladies, SUN)).toEqual({ runs: true, ac: false, ladies: false, general: true })
    const ac = parseNote('AC, General on Saturday and Sunday')
    expect(serviceOn(ac, SAT)).toEqual({ runs: true, ac: false, ladies: false, general: true })
    expect(serviceOn(ac, MON).ac).toBe(true)
  })

  it('marks trains that do not run that day', () => {
    expect(serviceOn(parseNote('Not on Sunday'), SUN).runs).toBe(false)
    expect(serviceOn(parseNote('Not on Sunday'), SAT).runs).toBe(true)
  })
})

describe('serviceDay', () => {
  it('follows the origin date across midnight', () => {
    expect(serviceDay(SAT, false, false)).toBe(SAT)
    expect(serviceDay(SAT, true, false)).toBe(SUN)
    expect(serviceDay(SAT, true, true)).toBe(SAT)
    expect(serviceDay(SUN, false, true)).toBe(SAT)
  })
})

describe('weekdayIST', () => {
  it('uses the IST date, not the device date', () => {
    // 20:00 UTC on Saturday 28 Nov 2026 is 01:30 on Sunday in Mumbai.
    expect(weekdayIST(new Date('2026-11-28T20:00:00Z'))).toBe(SUN)
    expect(weekdayIST(new Date('2026-11-28T18:00:00Z'))).toBe(SAT)
  })
})
