import { describe, expect, it } from 'vitest'
import { linesLabel } from './format'

describe('linesLabel', () => {
  it('names lines in full', () => {
    expect(linesLabel(['C'])).toBe('Central line')
    expect(linesLabel(['W', 'H'])).toBe('Western · Harbour lines')
    expect(linesLabel(['MM1'])).toBe('Metro 1')
    expect(linesLabel(['W', 'MM1'])).toBe('Western line · Metro 1')
    expect(linesLabel(['MMAD', 'MMAD2'])).toBe('Metro')
    expect(linesLabel(['P'])).toBe('Pune–Lonavla')
  })
})
