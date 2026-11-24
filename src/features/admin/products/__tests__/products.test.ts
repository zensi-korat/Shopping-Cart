import { describe, expect, it } from 'vitest'
import type { Product } from '@/features/shared/products/api/productsSchema'
import { setStockInList, toProductBody, toProductFormValues } from '../products'
import { productFormSchema } from '../api/productsSchema'

const mug: Product = {
  id: 1,
  title: 'Mug',
  description: 'A mug',
  category: 'kitchen',
  price: 9.5,
  stock: 3,
  rating: 4,
  thumbnail: 'https://example.com/mug.png',
}
const pen: Product = { ...mug, id: 2, title: 'Pen' }

describe('product form', () => {
  it('turns a product into form values and back into a body', () => {
    const values = toProductFormValues(mug)
    expect(values.price).toBe('9.5')
    expect(toProductBody(values)).toEqual({
      title: 'Mug',
      description: 'A mug',
      category: 'kitchen',
      price: 9.5,
      stock: 3,
      thumbnail: 'https://example.com/mug.png',
    })
  })

  it('trims text and accepts a valid product', () => {
    const result = productFormSchema.parse({ ...toProductFormValues(mug), title: '  Mug  ' })
    expect(result.title).toBe('Mug')
  })

  it('explains what is wrong', () => {
    const result = productFormSchema.safeParse({
      title: ' ',
      description: '',
      category: 'kitchen',
      price: '0',
      stock: '2.5',
      thumbnail: 'not a url',
    })
    expect(result.success).toBe(false)
    const messages = result.error?.issues.map((issue) => issue.message)
    expect(messages).toEqual([
      'Enter a title',
      'The price must be more than 0',
      'Enter a whole number like 0 or 25',
      'Enter an image URL, like https://…',
    ])
  })
})

describe('setStockInList', () => {
  const data = {
    pages: [{ products: [mug, pen], total: 2, skip: 0, limit: 20 }],
    pageParams: [0],
  }

  it('changes only the matching product', () => {
    const next = setStockInList(data, 2, 7)
    expect(next.pages[0].products.map((product) => product.stock)).toEqual([3, 7])
  })

  it('does not change the old data', () => {
    setStockInList(data, 2, 7)
    expect(pen.stock).toBe(3)
  })
})
