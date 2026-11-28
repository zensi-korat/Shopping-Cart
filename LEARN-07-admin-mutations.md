# LEARN 07: admin, forms and mutations (step 8)

Files: `features/admin/products/` (`api/adminSchema.ts`, `api/adminApi.ts`, `admin.ts`, `hooks/use*.ts`,
`components/ProductForm.tsx`, `components/AdminProductTable.tsx`, `__tests__/admin.test.ts`),
`src/components/form.tsx`, `src/pages/admin/*`, `src/App.tsx` (`Toaster`), `src/constants/routes.ts`.

## 1. Queries read, mutations write

| | `useQuery` / `useInfiniteQuery` | `useMutation` |
|---|---|---|
| For | **reading** (GET) | **changing** (POST, PUT, PATCH, DELETE) |
| Runs | by itself, when the component mounts | only when **you** call `mutate(…)` |
| Cached | yes, under a key | no: it's an action, not data |
| Result | `data`, `isPending`, `error`… | `mutate`, `isPending`, `isError`, `error`… |

```ts
export function useCreateProduct() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: createProduct,                                                       // the request
    onSettled: () => queryClient.invalidateQueries({ queryKey: QUERY_KEYS.products.all }),
  })
}

// in a component
const createProduct = useCreateProduct()
createProduct.mutate(body, { onSuccess: () => done('Product added') })
```

- `mutationFn` receives **one** argument (what you pass to `mutate`). For two values, pass an object:
  `({ id, body }) => updateProduct(id, body)`.
- Each component gets its **own** mutation state: every table row has its own `deleteProduct.isPending`.

## 2. Invalidation: keeping the cache honest

After a change on the server, the cached copies are **out of date**. `invalidateQueries` marks them **stale**,
and every one that's on screen is **refetched** right away; the others refetch when they're next used.

```ts
queryClient.invalidateQueries({ queryKey: QUERY_KEYS.products.all })   // ['products']
```

Thanks to **prefix matching** (LEARN 04, §8), `['products']` covers the list **and** every
`['products', 'detail', id]`. That's why the keys were built general → specific.

**`onSettled`** runs after success **and** after failure. A failed request may still have changed something
(or the data was already stale), so refreshing either way is the safe choice.

## 3. Two places for callbacks

```ts
useMutation({ onSettled: … })                   // in the hook: ALWAYS needed (cache rules)
mutate(body, { onSuccess: …, onError: … })      // per call: what THIS screen does (toast, navigate)
```

The hook knows about the **cache**; the component knows about the **UI**. The same `useDeleteProduct` could be
used on another page with a different message.

## 4. PUT vs PATCH in practice

- **Form "Save changes" → PUT**: the form has every field, so it sends the **whole** product.
- **Stock −/+ → PATCH `{ stock }`**: only one field changes; sending the whole product would also overwrite
  anything another admin changed in the meantime.
- **Delete → DELETE** answers `204` with no body; `api()` returns `undefined` for that.

## 5. Optimistic updates (`useUpdateStock`)

Normally: click → wait for the server (here 500 ms) → see the new number. **Optimistic**: show the new number
**immediately**, assuming the server will agree, and undo it if it doesn't.

```ts
useMutation({
  mutationFn: ({ id, stock }) => patchProduct(id, { stock }),

  onMutate: async ({ id, stock }) => {                       // ① runs BEFORE the request
    await queryClient.cancelQueries({ queryKey: QUERY_KEYS.products.list })
    const previous = queryClient.getQueryData<ProductList>(QUERY_KEYS.products.list)
    queryClient.setQueryData<ProductList>(QUERY_KEYS.products.list, (old) => old && setStockInList(old, id, stock))
    return { previous }                                       // → becomes `context`
  },

  onError: (_error, _variables, context) => {                 // ② the server said no: undo
    queryClient.setQueryData(QUERY_KEYS.products.list, context?.previous)
  },

  onSettled: () => queryClient.invalidateQueries({ queryKey: QUERY_KEYS.products.all }),  // ③ get the truth
})
```

1. **`cancelQueries`**: if a refetch of the list is in flight, its (old) answer would arrive **after** our edit and
   overwrite it. Cancel it first.
2. **`getQueryData`**: take a **snapshot** of the current list, for undoing.
3. **`setQueryData`**: write the new stock **into the cache**. Every component using that key re-renders at once.
   The updater must return a **new** object (`setStockInList` copies the pages and the changed product), exactly
   like a Redux reducer: TanStack Query, like React, notices changes by "is it a new object?".
4. **`return { previous }`**: whatever `onMutate` returns is handed to `onError` / `onSettled` as `context`.
5. **`onError`**: put the snapshot back (**rollback**). The row also shows a toast with the server's message.
6. **`onSettled`**: refetch, so the screen ends up showing what the server **really** has.

Measured in the test: with the server stopped, the cell showed **90 at 36 ms** (optimistic) and **89 at 59 ms**
(rolled back), plus the toast "Can't reach the server…".

**When to use it:** small, very likely-to-succeed changes where waiting feels slow (a like, a counter, a
checkbox). **Not** for things the user must be sure of (payments, deletes): show a spinner and wait.

## 6. TanStack Form (`ProductForm.tsx`)

```ts
const form = useForm({
  defaultValues: product ? toProductFormValues(product) : EMPTY_PRODUCT_FORM,
  validationLogic: revalidateLogic(),
  validators: { onDynamic: productFormSchema },
  onSubmit: ({ value }) => {
    const body = toProductBody(productFormSchema.parse(value))
    if (product) updateProduct.mutate({ id: product.id, body }, { onSuccess: () => done('Product updated') })
    else createProduct.mutate(body, { onSuccess: () => done('Product added') })
  },
})
```

- **The form owns the field values** (no `useState` per field). Each field re-renders on its own when it changes.
- **`validators: { onDynamic: productFormSchema }`**: the Zod schema is the validator; each issue lands on the
  field with the same name.
- **`revalidateLogic()`**: no red errors while the user is still typing the first time. Errors appear on the
  **first submit**, then update on **every change**, so they disappear as soon as a field is fixed.
- **`onSubmit` only runs when the schema passes.** `productFormSchema.parse(value)` then gives the **cleaned**
  values (trimmed), and `toProductBody` converts them for the server.

A field:

```tsx
<form.Field name="title">
  {(field) => (
    <LabeledField name={field.name} label="Title" errors={field.state.meta.errors}>
      <Input
        id={field.name}                                              // label's htmlFor points here
        value={field.state.value}                                    // controlled input
        onChange={(event) => field.handleChange(event.target.value)}
        onBlur={field.handleBlur}                                    // marks the field "touched"
        aria-invalid={!field.state.meta.isValid}                     // red border + screen readers
      />
    </LabeledField>
  )}
</form.Field>
```

- `name="title"` is **type-checked** against `defaultValues`: a typo is an error.
- `{(field) => …}` is a **render prop**: a function as children; TanStack Form calls it with the field's state.
- **Controlled input**: React (here the form) holds the value; the input only shows it and reports changes.
- `<form noValidate onSubmit={(e) => { e.preventDefault(); void form.handleSubmit() }}>`: `noValidate` turns off
  the browser's own popups (we show our own messages); `preventDefault` stops the browser's full-page submit.

### Number fields stay strings

An `<input>` always gives a **string**. If the form stored numbers, an empty field would be `NaN` or `0` and
"12." while typing would break. So `price` and `stock` are strings in the form, checked with a regex
(`/^\d+(\.\d{1,2})?$/`), and turned into numbers once, in `toProductBody`. `inputMode="decimal"` shows a number
keyboard on phones without the quirks of `type="number"`.

### Server errors

The server checks everything again (never trust the browser). If it refuses, `save.error.message` (the server's own
text) is shown in `FormAlert` above the fields. `save` is whichever mutation this form uses (create or update).

### Edit: load first, then the form

`defaultValues` are read **once**, when the form is created. So `EditProductForm` waits for the product
(`useProduct`, the same hook as the shop page, so the cache is shared) and only then renders `ProductForm`.

## 7. The form's Zod schema vs the server's

| | Client `productFormSchema` | Server `productInputSchema` |
|---|---|---|
| Purpose | friendly messages while typing | protect the data |
| price / stock | strings + regex | numbers |
| Can be skipped? | yes (anyone can call the API directly) | **no** |

Both exist on purpose: the client one is for **UX**, the server one is for **safety**.

## 8. Confirm before deleting (`AlertDialog`)

```tsx
<AlertDialog>
  <AlertDialogTrigger asChild><Button aria-label={`Delete ${product.title}`}>…</Button></AlertDialogTrigger>
  <AlertDialogContent>
    <AlertDialogTitle>Delete "{product.title}"?</AlertDialogTitle>
    …
    <AlertDialogCancel>Cancel</AlertDialogCancel>
    <AlertDialogAction variant="destructive" onClick={remove}>Delete</AlertDialogAction>
  </AlertDialogContent>
</AlertDialog>
```

An **alert dialog** (unlike a normal dialog) can't be closed by clicking outside: the user must choose. Radix
handles focus (it moves into the dialog and back to the trigger), the Escape key, and screen readers. Both
buttons close it; the action also runs `remove`.

## 9. Toasts (Sonner)

`<Toaster position="top-right" />` once in `App.tsx`; then anywhere: `toast.success('Product added')`,
`toast.error(error.message)`. Good for short feedback after an action, especially after navigating away
(the form page is gone, but the toast stays visible on the list).

## 10. Other things in this step

- **"Load more" button** instead of infinite scroll: the **same** `useProducts` hook, just triggered by a click.
  Tables are often better with a button (the footer stays reachable). Since step 10a (LEARN-11, part 20) the
  table scrolls inside its own box and loads the next page by itself, so the footer stays reachable anyway.
- **`useNavigate()`**: navigating from code, after a successful save: `navigate(ROUTES.admin.products)`.
- **`end={item.to === ROUTES.home}`**: now only "Products" needs `end`; "Admin" stays highlighted on
  `/admin/products/new` and `/admin/products/5/edit`.
- **`sr-only`**: the "Actions" column header is invisible but still read by screen readers.
- **Labels with the product name** (`Delete Mug`): a screen reader user tabbing through 20 rows hears which one.
- **Tests** for the pure parts: form values ↔ body, the schema's messages, and `setStockInList` (only the
  matching product changes, the old data isn't touched).

## 11. Limits to know about

- **Every invalidation refetches every loaded page** of the infinite list, one after another (each with the
  500 ms fake delay). Fine for a learning shop; a big app might update the cache directly instead.
- **A deleted product can still be in someone's cart** (Redux). Checkout (step 9) must handle that.
- **No login**: anyone can open `/admin`. A real shop would protect these routes and the server endpoints.
