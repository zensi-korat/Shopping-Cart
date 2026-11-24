import type { InfiniteData } from '@tanstack/react-query'
import type { Product, ProductsPage } from '@/features/shared/products/api/productsSchema'
import type { ProductBody, ProductFormValues } from './api/productsSchema'

export const EMPTY_PRODUCT_FORM: ProductFormValues = {
  title: '',
  description: '',
  category: '',
  price: '',
  stock: '',
  thumbnail: '',
}

export function toProductFormValues(product: Product): ProductFormValues {
  return {
    title: product.title,
    description: product.description,
    category: product.category,
    price: String(product.price),
    stock: String(product.stock),
    thumbnail: product.thumbnail,
  }
}

export function toProductBody(values: ProductFormValues): ProductBody {
  return { ...values, price: Number(values.price), stock: Number(values.stock) }
}

// The cached product list with one product's stock changed (a new object; the old one is untouched).
export function setStockInList(data: InfiniteData<ProductsPage>, id: number, stock: number) {
  return {
    ...data,
    pages: data.pages.map((page) => ({
      ...page,
      products: page.products.map((product) => (product.id === id ? { ...product, stock } : product)),
    })),
  }
}
