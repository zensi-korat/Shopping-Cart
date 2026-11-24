# LEARN 02: the Express server (no database) — step 3

File: `server/index.ts`. Run it with `npm run server` (port 3001).

## 1. Why we need our own server

- **DummyJSON** has products and supports paging, but it only *pretends* to save changes: a POST answers
  "created" and then the product is gone. We want POST / PUT / PATCH / DELETE to really change the data.
- **Stripe** (step 9) needs a **secret key**. Anything in the browser can be read by anyone, so the secret key
  must live on a server. The browser asks our server, our server asks Stripe.

## 2. "Database" = an array in memory

```ts
let products: Product[] = await loadProducts()
```

- When the server starts, it downloads all 194 DummyJSON products **once** and keeps them in this array.
- Every request reads or changes the array. To the browser this looks exactly like a real API with a database.
- A restart resets the array. Good for learning: you always start from clean data.
- `let` (not `const`) because DELETE replaces the array with a filtered copy.
- `await` at the top of the file ("top-level await") works because the file is an ES module (`"type": "module"`).

## 3. Express in five lines

```ts
const app = express()
app.use(express.json())                         // turn a JSON request body into req.body
app.get('/api/products/:id', (req, res) => {    // method + path → handler
  res.json(product)                             // send JSON back (status 200 by default)
})
app.listen(3001)
```

- `req` = the request: `req.params.id` (from `:id` in the path), `req.query.limit` (from `?limit=20`), `req.body`.
- `res` = the response: `res.status(404).json({...})`, `res.status(204).end()`.
- `return res.status(...)...` stops the handler early, like an early `return` in any function.
- `req.params` and `req.query` values are always **strings**: that's why we use `Number(...)`.

## 4. The HTTP methods and status codes

| Method | Path | Meaning | Success | Errors |
|---|---|---|---|---|
| GET | `/api/products?limit=20&skip=0` | read one page | 200 `{ products, total, skip, limit }` | |
| GET | `/api/products/:id` | read one | 200 | 404 |
| POST | `/api/products` | **create** | **201** Created + the new product | 400 |
| PUT | `/api/products/:id` | **replace** the whole product | 200 | 400, 404 |
| PATCH | `/api/products/:id` | **change some** fields | 200 | 400, 404 |
| DELETE | `/api/products/:id` | remove | **204** No Content (empty body) | 404 |

- **400** Bad Request = the body is wrong (the client's fault, fix the input).
- **404** Not Found = no product with that id.
- **500** = the server broke (our fault).

### PUT vs PATCH: one word of difference

```ts
productInputSchema.safeParse(req.body)            // PUT: every field required
productInputSchema.partial().safeParse(req.body)  // PATCH: every field optional
```

- PUT `{ "title": "Mug" }` → 400, because price, stock, … are missing. PUT means "here is the **whole** new product".
- PATCH `{ "stock": 3 }` → 200, only stock changes: `{ ...products[index], ...result.data }`
  (spread the old product, then overwrite with the new fields).

### Paging (for infinite scroll)

```ts
products.slice(skip, skip + limit)
```

`?limit=20&skip=40` → products 41–60. The frontend keeps asking for the next `skip` until it has `total` items.

## 5. Zod on the server

- `productSchema` describes a product. `z.array(productSchema).parse(data.products)` both **checks** DummyJSON's
  data and **drops** the fields we don't list (DummyJSON sends ~25 fields; we keep 8).
- `productInputSchema` describes what a client may send. `.trim()`, `.min(1, 'Title is required')`,
  `.positive()`, `z.url()` are the rules.
- `safeParse` doesn't throw: it returns `{ success: true, data }` or `{ success: false, error }`.
- `z.prettifyError(error)` turns the error into readable text; the frontend will show it as-is.
- `type Product = z.infer<typeof productSchema>`: the TypeScript type comes **from** the schema, never typed twice.

## 6. Middleware and the error handler

A **middleware** is a function that runs on requests before (or instead of) the route handler.

- `app.use(express.json())` is a middleware: it reads the body and fills `req.body`.
- The **error handler** has **four** parameters `(error, req, res, next)`; that's how Express recognises it.
  It catches errors (e.g. broken JSON) and answers `{ message }` instead of Express's default HTML page
  (which also leaked a stack trace). Now every error has the same shape.

## 7. Running TypeScript without a build step

- `node --watch server/index.ts`: Node 23 runs `.ts` files directly by **stripping the types** (the notice
  "Type Stripping is an experimental feature" is harmless). That's why only "erasable" TypeScript is allowed
  (`erasableSyntaxOnly`): no `enum`, no `namespace`.
- `--watch` restarts the server when you save a file.
- `--use-system-ca` makes Node trust the Mac's certificates (the office network inspects HTTPS; without it
  the DummyJSON download fails with "unable to get local issuer certificate").
- `tsconfig.server.json` lets `npm run check` type-check the server too.

## 8. The Vite proxy

```ts
server: { proxy: { '/api': 'http://localhost:3001' } }
```

The browser only talks to Vite (port 5173). Vite forwards every `/api/...` request to our server. So the
frontend calls `/api/products`, never `http://localhost:3001/...`, and there are no CORS problems
(both look like the same origin to the browser).

## 9. Try it yourself with curl

```bash
curl "localhost:3001/api/products?limit=2&skip=20"
curl -X PATCH -H 'Content-Type: application/json' -d '{"stock":3}' localhost:3001/api/products/1
curl -X DELETE -w '%{http_code}\n' localhost:3001/api/products/1
```

Without `-H 'Content-Type: application/json'`, `express.json()` ignores the body and Zod answers
"expected object, received undefined".
