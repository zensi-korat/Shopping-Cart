import { api } from '@/services/api'
import { productSchema, productsPageSchema } from './productsSchema'

export type ProductsParams = { skip: number; limit: number }

export function getProducts(params: ProductsParams, signal?: AbortSignal) {
  return api('/api/products', { params, signal, schema: productsPageSchema })
}

export function getProduct(id: number, signal?: AbortSignal) {
  return api(`/api/products/${id}`, { signal, schema: productSchema })
}
