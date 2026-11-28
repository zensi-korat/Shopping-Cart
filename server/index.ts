import express, { type NextFunction, type Request, type Response } from 'express'
import { z } from 'zod'
import { PORT } from './constants.ts'

const productSchema = z.object({
  id: z.number(),
  title: z.string(),
  description: z.string(),
  category: z.string(),
  price: z.number(),
  stock: z.number(),
  rating: z.number(),
  thumbnail: z.string(),
})

type Product = z.infer<typeof productSchema>

const productInputSchema = z.object({
  title: z.string().trim().min(1, 'Title is required'),
  description: z.string().trim(),
  category: z.string().trim().min(1, 'Category is required'),
  price: z.number().positive('Price must be more than 0'),
  stock: z.number().int().min(0, 'Stock cannot be negative'),
  thumbnail: z.url('Thumbnail must be a URL'),
})

// No database: the data lives in this array until the server restarts.
let products: Product[] = await loadProducts()

async function loadProducts() {
  const response = await fetch('https://dummyjson.com/products?limit=0')
  const data = (await response.json()) as { products: unknown }
  // Zod also drops the DummyJSON fields we don't list.
  return z.array(productSchema).parse(data.products)
}

function findIndex(id: string) {
  return products.findIndex((product) => product.id === Number(id))
}

const app = express()
app.use(express.json())
// Fake network delay: our server answers in ~1 ms, too fast to see loading states.
app.use((_req, _res, next) => setTimeout(next, 500))

app.get('/api/products', (req, res) => {
  const limit = Number(req.query.limit) || 20
  const skip = Number(req.query.skip) || 0
  res.json({ products: products.slice(skip, skip + limit), total: products.length, skip, limit })
})

app.get('/api/products/:id', (req, res) => {
  const product = products[findIndex(req.params.id)]
  if (!product) return res.status(404).json({ message: 'Product not found' })
  res.json(product)
})

app.post('/api/products', (req, res) => {
  const result = productInputSchema.safeParse(req.body)
  if (!result.success) return res.status(400).json({ message: z.prettifyError(result.error) })

  const id = Math.max(0, ...products.map((product) => product.id)) + 1
  const product = { id, rating: 0, ...result.data }
  products.push(product)
  res.status(201).json(product)
})

app.put('/api/products/:id', (req, res) => {
  const index = findIndex(req.params.id)
  if (index === -1) return res.status(404).json({ message: 'Product not found' })

  const result = productInputSchema.safeParse(req.body)
  if (!result.success) return res.status(400).json({ message: z.prettifyError(result.error) })

  products[index] = { id: products[index].id, rating: products[index].rating, ...result.data }
  res.json(products[index])
})

app.patch('/api/products/:id', (req, res) => {
  const index = findIndex(req.params.id)
  if (index === -1) return res.status(404).json({ message: 'Product not found' })

  const result = productInputSchema.partial().safeParse(req.body)
  if (!result.success) return res.status(400).json({ message: z.prettifyError(result.error) })

  products[index] = { ...products[index], ...result.data }
  res.json(products[index])
})

app.delete('/api/products/:id', (req, res) => {
  const index = findIndex(req.params.id)
  if (index === -1) return res.status(404).json({ message: 'Product not found' })

  products = products.filter((_, i) => i !== index)
  res.status(204).end()
})

// Express's default error page is HTML; the app expects { message } like every other error.
app.use((error: Error & { status?: number }, _req: Request, res: Response, _next: NextFunction) => {
  res.status(error.status ?? 500).json({ message: error.message })
})

app.listen(PORT, () => console.log(`API ready on http://localhost:${PORT} (${products.length} products)`))
