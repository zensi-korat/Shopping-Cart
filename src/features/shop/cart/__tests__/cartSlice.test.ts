import { describe, expect, it } from 'vitest'
import type { CartState } from '../cart'
import {
  addToCart,
  cartSlice,
  changeQuantity,
  clearCart,
  refreshCart,
  removeFromCart,
  selectCartCount,
  selectCartTotal,
  selectIsUpdating,
} from '../cartSlice'

const reducer = cartSlice.reducer
const mug = { id: 1, title: 'Mug', price: 10, thumbnail: 'mug.png', stock: 3 }
const pen = { id: 2, title: 'Pen', price: 2.5, thumbnail: 'pen.png', stock: 10 }
const empty: CartState = { items: [], pendingIds: [] }

describe('cartSlice', () => {
  it('adds a new product with quantity 1', () => {
    const state = reducer(empty, addToCart(mug))
    expect(state.items).toEqual([{ ...mug, quantity: 1 }])
  })

  it('keeps only the cart fields of a full product', () => {
    const state = reducer(empty, addToCart({ ...mug, description: 'Not needed' } as typeof mug))
    expect(state.items[0]).not.toHaveProperty('description')
  })

  it('adds 1 to the quantity of a product already in the cart', () => {
    const state = reducer(reducer(empty, addToCart(mug)), addToCart(mug))
    expect(state.items).toHaveLength(1)
    expect(state.items[0].quantity).toBe(2)
  })

  it('never goes above the stock', () => {
    let state = empty
    for (let i = 0; i < 5; i++) state = reducer(state, addToCart(mug))
    expect(state.items[0].quantity).toBe(3)
  })

  it('does not add an out-of-stock product', () => {
    const state = reducer(empty, addToCart({ ...mug, stock: 0 }))
    expect(state.items).toEqual([])
  })

  it('marks an item as updating while the server is asked', () => {
    const start = reducer(empty, addToCart(mug))
    const waiting = reducer(start, changeQuantity.pending('request-1', { id: 1, quantity: 2 }))
    expect(selectIsUpdating({ cart: waiting }, 1)).toBe(true)
    const failed = reducer(waiting, changeQuantity.rejected(null, 'request-1', { id: 1, quantity: 2 }))
    expect(selectIsUpdating({ cart: failed }, 1)).toBe(false)
    expect(failed.items[0].quantity).toBe(1)
  })

  it('keeps a changed quantity between 1 and the stock from the server', () => {
    const start = reducer(empty, addToCart(mug))
    const set = (quantity: number, stock: number) =>
      reducer(start, changeQuantity.fulfilled({ id: 1, quantity, stock }, 'request-1', { id: 1, quantity })).items[0]
    expect(set(2, 3)).toMatchObject({ quantity: 2, stock: 3 })
    expect(set(3, 2)).toMatchObject({ quantity: 2, stock: 2 })
    expect(set(0, 3).quantity).toBe(1)
  })

  it('removes an item the server says is sold out', () => {
    const start = reducer(empty, addToCart(mug))
    const state = reducer(
      start,
      changeQuantity.fulfilled({ id: 1, quantity: 2, stock: 0 }, 'request-1', { id: 1, quantity: 2 }),
    )
    expect(state.items).toEqual([])
  })

  it('removes one product and can clear the cart', () => {
    const start = reducer(reducer(empty, addToCart(mug)), addToCart(pen))
    expect(reducer(start, removeFromCart(1)).items.map((item) => item.id)).toEqual([2])
    expect(reducer(start, clearCart()).items).toEqual([])
  })

  it('does not change the old state (a new object is returned)', () => {
    const next = reducer(empty, addToCart(mug))
    expect(empty.items).toEqual([])
    expect(next).not.toBe(empty)
  })

  it('applies fresh stock to every item when the cart is refreshed', () => {
    const start = reducer(reducer(reducer(empty, addToCart(mug)), addToCart(mug)), addToCart(pen))
    const stocks = [
      { id: 1, title: 'Mug', quantity: 2, stock: 1 },
      { id: 2, title: 'Pen', quantity: 1, stock: 0 },
    ]
    const state = reducer(start, refreshCart.fulfilled(stocks, 'request-1'))
    expect(state.items).toEqual([{ ...mug, stock: 1, quantity: 1 }])
  })

  it('counts items and adds up the total', () => {
    let cart = reducer(empty, addToCart(mug))
    cart = reducer(cart, addToCart(mug))
    cart = reducer(cart, addToCart(pen))
    expect(selectCartCount({ cart })).toBe(3)
    expect(selectCartTotal({ cart })).toBe(22.5)
  })
})
