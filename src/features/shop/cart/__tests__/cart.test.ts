import { describe, expect, it } from 'vitest'
import { getStockNotice } from '../cart'

describe('getStockNotice', () => {
  it('says when an item left the cart', () => {
    expect(getStockNotice({ title: 'Mug', quantity: 2, stock: 0 })).toBe(
      '"Mug" is no longer available and was removed from your cart.',
    )
  })

  it('says when the quantity was lowered to the stock', () => {
    expect(getStockNotice({ title: 'Mug', quantity: 8, stock: 3 })).toBe(
      'Only 3 of "Mug" left, so your cart now has 3.',
    )
  })

  it('says nothing when nothing was taken away', () => {
    expect(getStockNotice({ title: 'Mug', quantity: 2, stock: 16 })).toBeNull()
  })
})
