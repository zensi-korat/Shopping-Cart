import { createSlice, type PayloadAction } from '@reduxjs/toolkit'
import type { CartItem, CartState } from './cart'

const initialState: CartState = { items: [] }

export const cartSlice = createSlice({
  name: 'cart',
  initialState,
  reducers: {
    // Takes a whole product; only the fields the cart needs are kept.
    addToCart(state, action: PayloadAction<Omit<CartItem, 'quantity'>>) {
      const { id, title, price, thumbnail, stock } = action.payload
      const item = state.items.find((cartItem) => cartItem.id === id)
      if (item) {
        item.quantity = Math.min(item.quantity + 1, item.stock)
      } else if (stock > 0) {
        state.items.push({ id, title, price, thumbnail, stock, quantity: 1 })
      }
    },
    setQuantity(state, action: PayloadAction<{ id: number; quantity: number }>) {
      const item = state.items.find((cartItem) => cartItem.id === action.payload.id)
      if (item) item.quantity = Math.min(Math.max(action.payload.quantity, 1), item.stock)
    },
    removeFromCart(state, action: PayloadAction<number>) {
      state.items = state.items.filter((item) => item.id !== action.payload)
    },
    clearCart(state) {
      state.items = []
    },
  },
  selectors: {
    selectCartItems: (state) => state.items,
    selectCartCount: (state) => state.items.reduce((count, item) => count + item.quantity, 0),
    selectCartTotal: (state) => state.items.reduce((total, item) => total + item.price * item.quantity, 0),
  },
})

export const { addToCart, setQuantity, removeFromCart, clearCart } = cartSlice.actions
export const { selectCartItems, selectCartCount, selectCartTotal } = cartSlice.selectors
