# LEARN 21: API docs with OpenAPI + Swagger UI

**What changed:** the server has a docs page at **http://localhost:3001/api/docs** (it also works through Vite at
http://localhost:5173/api/docs). It lists every route, what to send, what comes back, every error message, and lets
you send real requests from the browser.

Files: new `server/openapi.ts`, `server/index.ts` (3 lines), `server/constants.ts` (`DOCS_PATH`), `package.json`
(`swagger-ui-express`, `@types/swagger-ui-express`).

---

## 1. Three words: OpenAPI, Swagger, Swagger UI

- **OpenAPI** is a **standard format** for describing a REST API: the routes, the parameters, the body, the answers.
  It's just a big JSON (or YAML) object. Tools on every platform can read it.
- **Swagger** is the old name of that format (OpenAPI 2 was "Swagger 2"). People still say "a swagger" for the docs.
- **Swagger UI** is a web page that **reads** an OpenAPI description and draws it as clickable docs.

So we write the description (`openapi.ts`), and Swagger UI turns it into a page.

## 2. Serving it (`server/index.ts`)

```ts
import swaggerUi from 'swagger-ui-express'
import { openApiDocument } from './openapi.ts'
...
app.use(express.json())
// The API docs page (Swagger UI). Before the fake delay, so the page itself loads fast.
app.use(DOCS_PATH, swaggerUi.serve, swaggerUi.setup(openApiDocument))
// Fake network delay …
app.use((_req, _res, next) => setTimeout(next, 500))
```

- **`app.use(path, a, b)`**: for every URL starting with `/api/docs`, run `a` then `b`.
  `swaggerUi.serve` sends Swagger UI's own files (its JavaScript and CSS); `swaggerUi.setup(doc)` sends the HTML page
  with our description inside.
- **Order matters in Express:** middleware runs top to bottom. The docs come **before** the 500 ms delay, so opening
  the docs is quick. Requests you send with "Try it out" go to the real routes **below** the delay, so they still wait
  like the app's requests do.
- The path lives in `server/constants.ts` as `DOCS_PATH`, like every other constant.
- It starts with `/api`, so the Vite proxy forwards it too (that's why `localhost:5173/api/docs` works).

## 3. The shape of `openapi.ts`

```ts
export const openApiDocument = {
  openapi: '3.1.0',            // which version of the format
  info: { title, version, description },
  servers: [{ url: 'http://localhost:3001' }],   // where "Try it out" sends requests
  tags: [ { name: 'Products', … }, { name: 'Cart', … }, { name: 'Checkout', … } ],  // the page's sections
  paths: { '/api/products': { get: {…}, post: {…} }, … },  // every route
  components: { schemas: { Product: {…}, … } },             // shapes used by several routes
}
```

One route looks like this:

```ts
'/api/checkout/quote': {
  post: {
    tags: ['Checkout'],
    summary: 'Work out what the order costs',          // the one-line title on the page
    description: '…',                                  // the longer text (Markdown works)
    requestBody: { content: { 'application/json': { schema: { $ref: '#/components/schemas/CheckoutOrder' }, example: {…} } } },
    responses: {
      200: { description: '…', content: { 'application/json': { schema: …, example: {…} } } },
      409: errorResponse('Not enough in stock.', 'Only 99 of "Essence Mascara Lash Princess" left'),
    },
  },
},
```

- **Paths use `{id}`**, not Express's `:id`. `/api/products/{id}` in OpenAPI is `/api/products/:id` in Express.
- **`$ref: '#/components/schemas/Product'`** means "the shape described under `components.schemas.Product`". Write a
  shape once, point to it from many routes, like importing a type.
- **`schema`** describes the shape with **JSON Schema** (`type`, `required`, `properties`, `enum`, `minimum`…).
  `type: ['string', 'null']` = "a string or null", what Zod calls `.nullable()`.
- **`example`** fills the "Try it out" box and the sample answers. Every example in the file was checked against the
  real server's answers (e.g. the real Stripe 404 starts with a request id: `[req_…] No such checkout.session: nope`).
- **`errorResponse(description, message)`** is a small helper at the top: every error in this API is
  `{ message }`, so it builds that answer from two strings instead of repeating ten lines each time.

## 4. Using the page

1. Open http://localhost:3001/api/docs. Three sections: **Products**, **Cart**, **Checkout**.
2. Click a route, e.g. **POST /api/checkout/quote**. You see the description, the body with an example, and every
   possible answer with its status code.
3. Click **Try it out** → change the example (e.g. `"shippingMethod": "standard"`) → **Execute**.
   You get the real answer, the status, and the matching `curl` command.
4. At the bottom, **Schemas** lists the shapes (Product, CheckoutQuote…). Click one to expand it.

**Careful:** "Try it out" sends **real** requests. A DELETE really deletes the product (until the server restarts),
and POST /api/checkout really creates a Stripe test session.

## 5. Gotcha: written by hand = can get out of date

The description isn't generated from the code. If a route changes in `index.ts` and nobody updates `openapi.ts`, the
docs lie. That's why the file starts with a reminder comment. Bigger projects generate the description from their
Zod schemas (e.g. `zod-openapi`, or Zod 4's built-in `z.toJSONSchema()`), so the docs and the checks can't drift
apart. For a small learning server, a hand-written file is easier to read.

## 6. Limits

- Only for development: there's no login, so a real shop wouldn't publish the admin routes like this.
- The docs come from the server, not from the client's Zod schemas. The client still checks every answer itself.
