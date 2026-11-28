import { describe, expect, it } from 'vitest'
import { getColumns } from '../products'

describe('getColumns', () => {
  it('matches the grid breakpoints', () => {
    expect(getColumns(375)).toBe(2)
    expect(getColumns(639)).toBe(2)
    expect(getColumns(640)).toBe(3)
    expect(getColumns(1023)).toBe(3)
    expect(getColumns(1024)).toBe(4)
    expect(getColumns(1440)).toBe(4)
  })
})
