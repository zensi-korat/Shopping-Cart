import { z } from 'zod'
import { STORAGE_KEYS } from '@/constants/storageKeys'

const cartItemSchema = z.object({
  id: z.number(),
  title: z.string(),
  price: z.number(),
  thumbnail: z.string(),
  stock: z.number(),
  quantity: z.number().int().positive(),
})

export type CartItem = z.infer<typeof cartItemSchema>
// pendingIds: items waiting for the server's stock check. Never saved: after a reload nothing is waiting.
export type CartState = { items: CartItem[]; pendingIds: number[] }

// localStorage may hold anything (an old shape, hand-edited data), so it's checked like an API response.
export function loadCart(): CartState {
  try {
    const items = z.array(cartItemSchema).parse(JSON.parse(localStorage.getItem(STORAGE_KEYS.cart) ?? '[]'))
    return { items, pendingIds: [] }
  } catch {
    return { items: [], pendingIds: [] }
  }
}

export function saveCart(cart: CartState) {
  try {
    localStorage.setItem(STORAGE_KEYS.cart, JSON.stringify(cart.items))
  } catch {
    // Storage full or blocked (private mode): the cart still works, it just won't survive a refresh.
  }
}
