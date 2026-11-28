import { describe, expect, it } from 'vitest'
import { pickTheme } from '../theme'

describe('pickTheme', () => {
  it('uses the saved theme', () => {
    expect(pickTheme('dark', false)).toBe('dark')
    expect(pickTheme('light', true)).toBe('light')
  })

  it('follows the computer when nothing valid is saved', () => {
    expect(pickTheme(null, true)).toBe('dark')
    expect(pickTheme(null, false)).toBe('light')
    expect(pickTheme('purple', true)).toBe('dark')
  })
})
