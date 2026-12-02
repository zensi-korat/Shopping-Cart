import { z } from 'zod'

export const productSchema = z.object({
  id: z.number(),
  title: z.string(),
  description: z.string(),
  category: z.string(),
  price: z.number(),
  stock: z.number(),
  rating: z.number(),
  thumbnail: z.string(),
})

export const productsPageSchema = z.object({
  products: z.array(productSchema),
  total: z.number(),
  skip: z.number(),
  limit: z.number(),
})

export type Product = z.infer<typeof productSchema>
export type ProductsPage = z.infer<typeof productsPageSchema>

// slug: e.g. 'home-decoration' (formatCategory() makes the label). Biggest category first.
export const categoriesSchema = z.array(z.object({ slug: z.string(), count: z.number() }))

export type Category = z.infer<typeof categoriesSchema>[number]
