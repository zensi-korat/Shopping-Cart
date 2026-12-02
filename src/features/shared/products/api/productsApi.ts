import { api } from '@/services/api'
import { categoriesSchema, productSchema, productsPageSchema } from './productsSchema'

// No category = every product. axios leaves `undefined` params out of the URL.
export type ProductsParams = { skip: number; limit: number; category?: string }

export function getProducts(params: ProductsParams, signal?: AbortSignal) {
  return api('/api/products', { params, signal, schema: productsPageSchema })
}

export function getProduct(id: number, signal?: AbortSignal) {
  return api(`/api/products/${id}`, { signal, schema: productSchema })
}

export function getCategories(signal?: AbortSignal) {
  return api('/api/categories', { signal, schema: categoriesSchema })
}
