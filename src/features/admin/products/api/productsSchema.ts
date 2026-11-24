import { z } from 'zod'

// The product form (new and edit). Number fields stay strings while typing; toProductBody converts them.
// The server checks everything again.
export const productFormSchema = z.object({
  title: z.string().trim().min(1, 'Enter a title'),
  description: z.string().trim(),
  category: z.string().trim().min(1, 'Enter a category'),
  price: z
    .string()
    .trim()
    .regex(/^\d+(\.\d{1,2})?$/, 'Enter a price like 9 or 9.99')
    .refine((price) => Number(price) > 0, 'The price must be more than 0'),
  stock: z.string().trim().regex(/^\d+$/, 'Enter a whole number like 0 or 25'),
  thumbnail: z.string().trim().pipe(z.url('Enter an image URL, like https://…')),
})

export type ProductFormValues = z.infer<typeof productFormSchema>

// POST /api/products and PUT /api/products/:id body.
export type ProductBody = Omit<ProductFormValues, 'price' | 'stock'> & { price: number; stock: number }
