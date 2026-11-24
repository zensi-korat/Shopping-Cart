import { configureStore, createListenerMiddleware } from '@reduxjs/toolkit'
import { loadCart, saveCart } from '@/features/shop/cart/cart'
import { cartSlice } from '@/features/shop/cart/cartSlice'

const listenerMiddleware = createListenerMiddleware()

export const store = configureStore({
  reducer: { cart: cartSlice.reducer },
  preloadedState: { cart: loadCart() },
  middleware: (getDefaultMiddleware) => getDefaultMiddleware().prepend(listenerMiddleware.middleware),
})

export type RootState = ReturnType<typeof store.getState>
export type AppDispatch = typeof store.dispatch

// Save the cart after any action that changed it (a reducer returns a new object only when something changed).
listenerMiddleware.startListening.withTypes<RootState, AppDispatch>()({
  predicate: (_action, currentState, previousState) => currentState.cart !== previousState.cart,
  effect: (_action, listenerApi) => saveCart(listenerApi.getState().cart),
})
