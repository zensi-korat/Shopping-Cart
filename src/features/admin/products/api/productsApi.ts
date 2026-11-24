import { productSchema } from '@/features/shared/products/api/productsSchema'
import { api } from '@/services/api'
import type { ProductBody } from './productsSchema'

export function createProduct(body: ProductBody) {
  return api('/api/products', { method: 'POST', body, schema: productSchema })
}

export function updateProduct(id: number, body: ProductBody) {
  return api(`/api/products/${id}`, { method: 'PUT', body, schema: productSchema })
}

export function patchProduct(id: number, body: Partial<ProductBody>) {
  return api(`/api/products/${id}`, { method: 'PATCH', body, schema: productSchema })
}

export function deleteProduct(id: number) {
  return api(`/api/products/${id}`, { method: 'DELETE' })
}
