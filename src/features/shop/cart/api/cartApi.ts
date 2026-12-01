import { api } from '@/services/api'
import { cartCheckSchema } from './cartSchema'

// The title is only for the server's message, in case the product was deleted.
export type CartCheckInput = { id: number; title: string; quantity: number }

export function checkCart(items: CartCheckInput[]) {
  return api('/api/cart/check', { method: 'POST', body: { items }, schema: cartCheckSchema })
}
