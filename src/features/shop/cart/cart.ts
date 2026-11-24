import { z } from 'zod'

const STORAGE_KEY = 'shop-cart'

const cartItemSchema = z.object({
  id: z.number(),
  title: z.string(),
  price: z.number(),
  thumbnail: z.string(),
  stock: z.number(),
  quantity: z.number().int().positive(),
})

export type CartItem = z.infer<typeof cartItemSchema>
export type CartState = { items: CartItem[] }

// localStorage may hold anything (an old shape, hand-edited data), so it's checked like an API response.
export function loadCart(): CartState {
  try {
    const items = z.array(cartItemSchema).parse(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]'))
    return { items }
  } catch {
    return { items: [] }
  }
}

export function saveCart(cart: CartState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cart.items))
  } catch {
    // Storage full or blocked (private mode): the cart still works, it just won't survive a refresh.
  }
}
