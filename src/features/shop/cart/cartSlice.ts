import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit'
import { getProduct } from '@/features/shared/products/api/productsApi'
import { ApiError, getErrorMessage } from '@/services/api'
import type { CartItem, CartState } from './cart'

const initialState: CartState = { items: [], pendingIds: [] }

// A product deleted in Admin answers 404. For the cart that's the same as sold out: the item leaves the cart.
async function getStock(id: number) {
  try {
    return (await getProduct(id)).stock
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return 0
    throw error
  }
}

// The stock saved in the cart may be old (an admin can change it), so the server is asked before every change.
export const changeQuantity = createAsyncThunk.withTypes<{ rejectValue: string }>()(
  'cart/changeQuantity',
  async ({ id, quantity }: { id: number; quantity: number }, { rejectWithValue }) => {
    try {
      return { id, quantity, stock: await getStock(id) }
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
    try {
      const items = getState().cart.items
      const stocks = await Promise.all(items.map((item) => getStock(item.id)))
      // The old quantity and title go along, so the page can tell the shopper what changed.
      return items.map((item, index) => ({
        id: item.id,
        title: item.title,
        quantity: item.quantity,
        stock: stocks[index],
      }))
    } catch (error) {
      return rejectWithValue(getErrorMessage(error))
    }
  },
)

// The quantity never goes above the server's stock, and a sold-out item leaves the cart
// (a quantity of 0 isn't valid, and loadCart would throw the whole saved cart away).
function applyStock(state: CartState, id: number, stock: number, quantity?: number) {
  const item = state.items.find((cartItem) => cartItem.id === id)
  if (!item) return
  if (stock === 0) {
    state.items = state.items.filter((cartItem) => cartItem.id !== id)
    return
  }
  item.stock = stock
  item.quantity = Math.min(Math.max(quantity ?? item.quantity, 1), stock)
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
        const { id, quantity, stock } = action.payload
        state.pendingIds = state.pendingIds.filter((pendingId) => pendingId !== id)
        applyStock(state, id, stock, quantity)
      })
      .addCase(changeQuantity.rejected, (state, action) => {
        state.pendingIds = state.pendingIds.filter((pendingId) => pendingId !== action.meta.arg.id)
      })
      .addCase(refreshCart.fulfilled, (state, action) => {
        for (const { id, stock } of action.payload) applyStock(state, id, stock)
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
