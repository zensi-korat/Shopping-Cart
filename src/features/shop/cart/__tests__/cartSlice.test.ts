import { describe, expect, it } from 'vitest'
import type { CartState } from '../cart'
import {
  addToCart,
  cartSlice,
  clearCart,
  removeFromCart,
  selectCartCount,
  selectCartTotal,
  setQuantity,
} from '../cartSlice'

const reducer = cartSlice.reducer
const mug = { id: 1, title: 'Mug', price: 10, thumbnail: 'mug.png', stock: 3 }
const pen = { id: 2, title: 'Pen', price: 2.5, thumbnail: 'pen.png', stock: 10 }
const empty: CartState = { items: [] }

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

  it('keeps a set quantity between 1 and the stock', () => {
    const start = reducer(empty, addToCart(mug))
    expect(reducer(start, setQuantity({ id: 1, quantity: 99 })).items[0].quantity).toBe(3)
    expect(reducer(start, setQuantity({ id: 1, quantity: 0 })).items[0].quantity).toBe(1)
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

  it('counts items and adds up the total', () => {
    let cart = reducer(empty, addToCart(mug))
    cart = reducer(cart, addToCart(mug))
    cart = reducer(cart, addToCart(pen))
    expect(selectCartCount({ cart })).toBe(3)
    expect(selectCartTotal({ cart })).toBe(22.5)
  })
})
