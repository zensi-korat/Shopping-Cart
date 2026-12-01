import { z } from 'zod'

// The server's answer per item: quantity 0 = it leaves the cart; message is set only when something changed.
export const cartCheckSchema = z.object({
  items: z.array(
    z.object({
      id: z.number(),
      quantity: z.number().int().min(0),
      stock: z.number(),
      message: z.string().nullable(),
    }),
  ),
})

export type CartCheckItem = z.infer<typeof cartCheckSchema>['items'][number]
