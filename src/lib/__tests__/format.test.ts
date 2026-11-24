import { describe, expect, it } from 'vitest'
import { formatCategory, formatPrice } from '../format'

describe('formatPrice', () => {
  it('shows dollars with two decimals', () => {
    expect(formatPrice(9.5)).toBe('$9.50')
  })

  it('adds a thousands separator', () => {
    expect(formatPrice(1234)).toBe('$1,234.00')
  })
})

describe('formatCategory', () => {
  it('turns a slug into words with a capital first letter', () => {
    expect(formatCategory('womens-watches')).toBe('Womens watches')
  })

  it('leaves a one-word category readable', () => {
    expect(formatCategory('beauty')).toBe('Beauty')
  })
})
