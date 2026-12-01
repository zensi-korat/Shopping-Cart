import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit'
import { getErrorMessage } from '@/services/api'
import { checkCart, type CartCheckInput } from './api/cartApi'
import type { CartCheckItem } from './api/cartSchema'
import type { CartItem, CartState } from './cart'

const initialState: CartState = { items: [], pendingIds: [] }

// The stock saved in the cart may be old (an admin can change it), so the server decides every change.
export const changeQuantity = createAsyncThunk.withTypes<{ rejectValue: string }>()(
  'cart/changeQuantity',
  async (item: CartCheckInput, { rejectWithValue }) => {
    try {
      const { items } = await checkCart([item])
      return items[0]
    } catch (error) {
      // An action may only carry plain data, not the ApiError itself, so we pass on its message.
      return rejectWithValue(getErrorMessage(error))
    }
  },
)

// Used when the cart page opens: an admin may have changed any item's stock since it was added.
export const refreshCart = createAsyncThunk.withTypes<{ state: { cart: CartState }; rejectValue: string }>()(
  'cart/refreshCart',
  async (_: void, { getState, rejectWithValue }) => {
    const items = getState().cart.items
    if (items.length === 0) return []
    try {
      const result = await checkCart(items.map(({ id, title, quantity }) => ({ id, title, quantity })))
      return result.items
    } catch (error) {
      return rejectWithValue(getErrorMessage(error))
    }
  },
)

// The server has decided. Quantity 0 means the item leaves the cart (0 isn't a valid quantity, and loadCart would
// throw the whole saved cart away).
function applyCheck(state: CartState, { id, quantity, stock }: CartCheckItem) {
  if (quantity === 0) {
    state.items = state.items.filter((cartItem) => cartItem.id !== id)
    return
  }
  const item = state.items.find((cartItem) => cartItem.id === id)
  if (!item) return
  item.quantity = quantity
  item.stock = stock
}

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
    removeFromCart(state, action: PayloadAction<number>) {
      state.items = state.items.filter((item) => item.id !== action.payload)
    },
    clearCart(state) {
      state.items = []
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(changeQuantity.pending, (state, action) => {
        state.pendingIds.push(action.meta.arg.id)
      })
      .addCase(changeQuantity.fulfilled, (state, action) => {
        state.pendingIds = state.pendingIds.filter((pendingId) => pendingId !== action.payload.id)
        applyCheck(state, action.payload)
      })
      .addCase(changeQuantity.rejected, (state, action) => {
        state.pendingIds = state.pendingIds.filter((pendingId) => pendingId !== action.meta.arg.id)
      })
      .addCase(refreshCart.fulfilled, (state, action) => {
        for (const check of action.payload) applyCheck(state, check)
      })
  },
  selectors: {
    selectCartItems: (state) => state.items,
    selectCartCount: (state) => state.items.reduce((count, item) => count + item.quantity, 0),
    selectCartTotal: (state) => state.items.reduce((total, item) => total + item.price * item.quantity, 0),
    selectIsUpdating: (state, id: number) => state.pendingIds.includes(id),
  },
})

export const { addToCart, removeFromCart, clearCart } = cartSlice.actions
export const { selectCartItems, selectCartCount, selectCartTotal, selectIsUpdating } = cartSlice.selectors
