import { z } from 'zod'
import { CART_MESSAGES } from '@/constants/messages'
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

type StockCheck = { title: string; quantity: number; stock: number }

// What to tell the shopper once the server's stock is applied; null when nothing was taken away.
export function getStockNotice({ title, quantity, stock }: StockCheck) {
  if (stock === 0) return CART_MESSAGES.removed(title)
  if (quantity > stock) return CART_MESSAGES.lowered(title, stock)
  return null
}
