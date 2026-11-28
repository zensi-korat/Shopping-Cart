# LEARN 11: virtualisation (step 10a)

Files: `src/features/shop/products/components/ProductList.tsx`, `src/features/shop/products/products.ts` (new),
`src/features/shop/products/__tests__/products.test.ts` (new), `package.json` (`@tanstack/react-virtual`).

The catalogue looks the same as before. The difference is under the hood: only the rows near the screen are in
the page. Open DevTools → Elements, scroll, and watch the number of row `div`s stay small.

---

## 1. The problem: too many elements

Before this step, `ProductList` drew **every** loaded product:

```tsx
{products.map((product) => <ProductCard key={product.id} product={product} />)}
```

One card is about 15 DOM elements (link, card, image, texts, star…). 200 products ≈ 3,000 elements;
10,000 products ≈ 150,000. Every element costs memory and makes scrolling and re-rendering slower.
But the screen only **shows** 8–12 cards at a time.

## 2. The idea

> Draw only what the user can see, plus a few rows above and below. Keep the empty space so the scrollbar
> still looks right.

```
 ┌───────────────────────┐
 │   empty space         │  ← not drawn; only its height counts
 ├───────────────────────┤
 │ row 5  (overscan)     │  ← drawn, just above the screen
 ╞═══════════════════════╡ ← top of the screen
 │ row 6 · row 7 · row 8 │  ← drawn, visible
 ╞═══════════════════════╡ ← bottom of the screen
 │ row 9  (overscan)     │  ← drawn, just below the screen
 ├───────────────────────┤
 │   empty space         │  ← not drawn
 └───────────────────────┘
```

Three numbers make it work:

1. **Total height** of all rows → given to one big empty box, so the scrollbar is the right size.
2. **Scroll position** (`window.scrollY`) → which rows are on screen now.
3. **Each row's start** (its distance from the top) → where to move the drawn row with `translateY`.

## 3. Virtualisation vs infinite scroll

They solve different problems, and we use both:

| | Infinite scroll (step 5) | Virtualisation (this step) |
|---|---|---|
| Question | *When* do we fetch more data? | *How many* cards do we draw? |
| Tool | `useInfiniteQuery` | `useWindowVirtualizer` |
| Without it | All products downloaded at once | All loaded products in the DOM |

They also work **together**: the virtualizer knows which rows are drawn, so it tells TanStack Query when to load
the next page. That replaced the `IntersectionObserver` sentinel from step 5 (part 20).

## 4. TanStack Virtual

`@tanstack/react-virtual` is from the same family as TanStack Query. It is **headless**: it only does the
math and gives you numbers. You draw the rows yourself, so our shadcn cards stay as they are.

There are two hooks:

- `useVirtualizer`: the list scrolls **inside a box** with its own scrollbar (`overflow: auto`).
- `useWindowVirtualizer`: the **whole page** scrolls. That's our catalogue, so we use this one.

## 5. Rows, not cards

The grid shows 2, 3 or 4 cards side by side. A virtualizer works with a list of rows, so we cut the products into
rows first:

```tsx
const products = data?.pages.flatMap((page) => page.products) ?? []
const rows = Array.from({ length: Math.ceil(products.length / columns) }, (_, index) =>
  products.slice(index * columns, (index + 1) * columns),
)
```

With 4 columns and 10 products: `Math.ceil(10 / 4) = 3` rows → `[p0 p1 p2 p3]`, `[p4 p5 p6 p7]`, `[p8 p9]`.
`slice` stops at the end of the array, so the last row is just shorter.

`?? []`: while the first page loads, `data` is `undefined`. An empty list gives 0 rows, which is fine.

## 6. The hook

```tsx
const virtualizer = useWindowVirtualizer({
  count: rows.length,
  estimateSize: () => 420,
  overscan: 2,
  // The list starts below the banner, not at the top of the page.
  scrollMargin: listRef.current?.offsetTop ?? 0,
})
```

| Option | Meaning |
|---|---|
| `count` | How many rows exist |
| `estimateSize` | A **guess** of one row's height in px, used until the row is measured (part 8) |
| `overscan` | Extra rows drawn above and below the screen, so fast scrolling doesn't show blank space |
| `scrollMargin` | How far down the page the list starts |

**Why `scrollMargin`?** `useWindowVirtualizer` measures from the top of the **page**, but our list starts below
the welcome banner and the "All products" heading. Without it, the virtualizer would think row 0 sits at the very
top and draw the wrong rows. `offsetTop` is the element's distance from the top of the page.

On the very first render `listRef.current` is still `null` (React hasn't put the box in the page yet), so it falls
back to `0`. The next render (as soon as rows are measured) has the real value.

**Why above the `if (isPending) return …`?** React hooks must run on **every** render, in the same order. A
hook below an early `return` would be skipped on some renders, and React would throw an error. That's why
`products` moved up too: the hook needs `rows.length`.

**The `oxlint-disable` comment:** oxlint warns that the virtualizer doesn't work with the **React Compiler**
(a build tool that memoizes components automatically). This project doesn't use the React Compiler, so the
warning doesn't apply, and the comment says so.

## 7. The JSX

```tsx
<div ref={listRef} className="relative w-full" style={{ height: virtualizer.getTotalSize() }}>
  {virtualizer.getVirtualItems().map((virtualRow) => (
    <div
      key={virtualRow.key}
      ref={virtualizer.measureElement}
      data-index={virtualRow.index}
      className={cn(PRODUCT_GRID, 'absolute top-0 left-0 w-full pb-4')}
      style={{ transform: `translateY(${virtualRow.start - virtualizer.options.scrollMargin}px)` }}
    >
      {rows[virtualRow.index].map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  ))}
</div>
```

- **Outer box:** `relative` and `height: getTotalSize()`, the sum of all row heights. It's mostly empty space.
- **`getVirtualItems()`** returns only the rows to draw now. Each has `index` (which row), `start` (its distance
  from the top of the page), and `key`.
- **Each row** is `absolute top-0` (stacked at the top of the box), then moved down to its place with
  `translateY`. `start` counts from the top of the page, so we subtract `scrollMargin` to count from the top of
  the box.
- **`pb-4`** makes the gap between rows. `gap-4` (inside `PRODUCT_GRID`) only spaces the cards *within* one row.
- `rows[virtualRow.index]` gets that row's products. The cards inside keep `key={product.id}` as before.

**Why inline `style` here?** The project rule is "Tailwind only". But these numbers change on every scroll
(`1234px`, `1240px`…). Tailwind turns class names into CSS at **build** time, so it can't produce values that only
exist while the page runs. Every virtualisation library uses inline styles for this, and the comment in the code
says so.

**Why `transform` and not `top`?** Moving with `translateY` doesn't make the browser recalculate the page
layout, so it's cheaper. Both would work.

## 8. Measuring real heights

`estimateSize` is only a guess. Real rows differ: a long title takes two lines, and a narrower screen means
smaller, shorter cards. Two attributes fix it:

- `ref={virtualizer.measureElement}`: React passes the row's DOM element to the virtualizer, which measures its
  height (padding included, so `pb-4` counts).
- `data-index={virtualRow.index}`: tells it *which* row that element is, so the height is saved in the right
  place.

After measuring, it recalculates every `start` below and the total height. It keeps watching drawn rows with a
`ResizeObserver` and measures again when one changes size.

**The row has no `height` on purpose.** It grows to fit its cards, and that natural height is what gets measured.
A fixed `height` would always be measured as that same fixed value.

A good estimate still matters: rows that haven't been drawn yet use it, so a bad guess makes the scrollbar
size jump as you scroll.

## 9. Columns that follow the screen

The rows are built in JavaScript, so JS needs the column count. CSS breakpoints (`sm:`, `lg:`) can't tell
JavaScript anything. A small pure function in the module's helper file (`products.ts`) mirrors them:

```ts
// Same breakpoints as the grid classes: 2 columns, 3 from `sm` (640px), 4 from `lg` (1024px).
export function getColumns(width: number) {
  if (width >= 1024) return 4
  if (width >= 640) return 3
  return 2
}
```

And `ProductList` keeps the count up to date:

```tsx
const [columns, setColumns] = useState(() => getColumns(window.innerWidth))

useEffect(() => {
  const onResize = () => setColumns(getColumns(window.innerWidth))
  window.addEventListener('resize', onResize)
  return () => window.removeEventListener('resize', onResize)
}, [])
```

- `useState(() => …)` is a **lazy initial value**: the function runs only on the first render.
- The `resize` listener is "something outside React", so it lives in a `useEffect` with a cleanup, the same
  pattern as the `IntersectionObserver` (LEARN-04, part 14). `[]` means "set it up once".
- `resize` fires many times while you drag the window, but `setColumns(3)` when it's already `3` makes React
  **skip** the re-render. The list only re-renders when a breakpoint is crossed.

**JS and CSS must agree.** JS groups products into rows of `columns`, and CSS (`PRODUCT_GRID`:
`grid-cols-2 sm:grid-cols-3 lg:grid-cols-4`) decides how many fit side by side. Both use 640 / 1024 px. If one
changed without the other, a row of 4 products would wrap inside a 3-column grid. The comment in `products.ts`
is the reminder.

**The test** (`__tests__/products.test.ts`) checks the values on both sides of each breakpoint (639 / 640,
1023 / 1024). Off-by-one mistakes (`>` instead of `>=`) live exactly there.

## 10. Coming back with the Back button

`ShopLayout` lets the browser keep its own scroll position on Back/Forward (`navigationType === 'POP'`). Two
things help:

- The products are still in the **TanStack Query cache**, so the list is drawn right away at full length.
- The virtualizer reads `window.scrollY` and draws the rows for that position.

**Limit:** when you leave the page, `ProductList` unmounts and the virtualizer forgets the **measured** heights.
Coming back, rows use the 420px guess again until they're drawn. If real rows are taller or shorter, the total
height differs a little from before, and you can land a short distance away from the card you left. The closer
`estimateSize` is to the real height, the smaller that shift.

## 11. Gotchas

- **Hooks before early returns.** Otherwise: "Rendered more hooks than during the previous render".
- **`data-index` is required** with `measureElement`; without it the virtualizer can't tell which row it measured.
- **Use `virtualRow.key` as the row key**, and keep `product.id` as the key for cards inside the row.
- **`window.innerWidth` and CSS media queries both include the scrollbar**, which is why `getColumns` and the
  `sm:` / `lg:` classes switch at the same width.

## 12. Limits (the price you pay)

- **Ctrl+F** only finds cards that are drawn.
- **Screen readers** only see the drawn rows, so they can't tell how long the list is.
- **More code** in `ProductList`. With about 200 DummyJSON products it isn't really needed; real shops with
  thousands of items do need it. That's why it's here: to learn it on something small.

---

## Part 2: a list inside a box, `useVirtualizer` (the admin table)

File: `src/features/admin/products/components/AdminProductTable.tsx`.

The admin products table now scrolls **inside its own box**. The page title and the "Showing X of Y" line stay
put, the table header stays on top while the rows scroll under it, and new pages load by themselves when you scroll
near the bottom of the box (part 20).

### 13. Window vs container

| | `useWindowVirtualizer` (catalogue) | `useVirtualizer` (admin table) |
|---|---|---|
| Who scrolls | the whole page | one box (`getScrollElement`) |
| The box needs | nothing | a height limit + `overflow-auto` |
| `scrollMargin` | yes, the list starts below the banner | no, the list starts at the top of its box |

Pick the window version when the list **is** the page (catalogue, feed). Pick the container version when the list
is **one part** of the page (a table on a dashboard, chat messages, a long dropdown, a panel or dialog).

### 14. The hook

```tsx
const scrollRef = useRef<HTMLDivElement>(null)

const virtualizer = useVirtualizer({
  count: products.length,
  getScrollElement: () => scrollRef.current,
  estimateSize: () => ADMIN_PRODUCT_ROW_HEIGHT,
  overscan: 5,
})
```

- **`getScrollElement` is a function**, not `scrollRef.current`. On the first render the box doesn't exist yet
  (`null`); a function lets the virtualizer ask again later, when it does.
- **One product per row**, so `count` is just `products.length`. No `getColumns` here.
- **`overscan: 5`**: rows are short (57px), so a few more extra rows cost little and hide blank flashes.
- Like before, the hook sits **above** the early `return` (the error alert), so `products` moved up with it.

### 15. The box

```tsx
<div
  ref={scrollRef}
  className="max-h-[70vh] overflow-auto rounded-xl border *:data-[slot=table-container]:overflow-visible"
>
```

- **`max-h-[70vh]`**: at most 70% of the screen height. The box must be **smaller than its content**, or it
  never scrolls: the page would scroll instead, and the virtualizer would only ever draw the first rows. `max-h`
  (not `h`) lets the box shrink when there are only a few products.
- **`overflow-auto`**: the scrollbar appears only when needed, for both directions (wide tables on phones too).
- **`*:data-[slot=table-container]:overflow-visible`**: shadcn's `<Table>` wraps the `<table>` in its own `div`
  with `overflow-x-auto`. A `sticky` element sticks to its **nearest** scrolling ancestor, and that wrapper
  would be it, even though it never scrolls up and down. This class targets that wrapper (`*:` = direct children,
  `data-[slot=…]` = with that attribute; the wrapper has `data-slot="table-container"`) and turns its overflow
  off, so the header sticks to **our** box.

The header: `<TableHeader className="sticky top-0 z-10 bg-background">`. `bg-background` hides the rows sliding
under it; `z-10` keeps it above them.

### 16. Spacer rows instead of `translateY`

A table lines up its columns by looking at its rows. A `<tr>` moved with `absolute` + `translateY` (the catalogue's
trick) leaves the table layout and the columns stop lining up. So tables use two **invisible spacer rows**:

```tsx
const virtualRows = virtualizer.getVirtualItems()
const paddingTop = virtualRows[0]?.start ?? 0
const paddingBottom = virtualizer.getTotalSize() - (virtualRows.at(-1)?.end ?? 0)
```

```
<tbody>
  <tr> height = paddingTop    </tr>   all rows above the drawn ones
  <ProductRow />  …  <ProductRow />   only the drawn rows, in normal table flow
  <tr> height = paddingBottom </tr>   all rows below the drawn ones
</tbody>
```

- `start` = where the first drawn row begins; `end` = where the last drawn row ends.
- `getTotalSize() - end` = everything after the last drawn row.
- `?.` and `?? 0`: with no rows, there is no first or last item.
- The spacers are plain `<tr><td>` on purpose: shadcn's `TableRow` / `TableCell` add a border, padding and a hover
  colour, which would make the spacers taller than `paddingTop` and visible.
- `colSpan={4}`: the spacer cell spans all four columns.

### 17. No measuring this time

Every admin row is the same height: the 40px thumbnail is the tallest thing, plus 8px cell padding above and below,
plus a 1px border = **57px**. Cells use `whitespace-nowrap` (from shadcn), so text never wraps onto a second line.
When every row is the same height, `estimateSize` is **exact**, and `measureElement` + `data-index` aren't needed.

The number lives in `src/constants/products.ts` as `ADMIN_PRODUCT_ROW_HEIGHT`, with that sum as its comment.

If a row's height ever changed (bigger image, two-line titles), `ADMIN_PRODUCT_ROW_HEIGHT` would be wrong: the spacers would be
off and rows would jump a little while scrolling. Then you'd add `measureElement` like in part 8, or update the
number.

### 18. Keys: `product.id`, not `virtualRow.key`

```tsx
{virtualRows.map((virtualRow) => {
  const product = products[virtualRow.index]
  return <ProductRow key={product.id} product={product} />
})}
```

Each `ProductRow` keeps its own state: its delete and stock mutations (`deleteProduct.isPending` fades the row).
`virtualRow.key` is the row's **position**. If a product above were deleted, positions would shift, and the "being
deleted" state would jump to the wrong product. `product.id` keeps state with the right product.

### 19. Limits of the container version

- **The header height isn't counted.** The virtualizer measures from the top of the box, but the rows start below
  the 40px header. Its idea of "visible" is off by less than one row, which `overscan: 5` easily covers.
- **Scroll position isn't kept** when you leave and come back: the browser restores the window's scroll, not a
  box's.
- **Two scroll areas on a phone:** a swipe inside the box scrolls the box; the page only scrolls once the box hits
  its end.

### 20. Loading the next page from the virtualizer (both lists)

Both lists load more pages the same way, with **no `IntersectionObserver`** and no sentinel element. The
virtualizer already knows which rows are drawn, so we ask it:

> Is the **last drawn row** the **last loaded row**? Then load the next page.

```tsx
const virtualRows = virtualizer.getVirtualItems()
const lastRowIndex = virtualRows.at(-1)?.index ?? -1

useEffect(() => {
  // Load once the last loaded row is drawn. Not while a page is loading, and not after a failed page
  // (it would retry in a loop).
  if (lastRowIndex < rows.length - 1 || !hasNextPage || isFetchingNextPage || isFetchNextPageError) return
  void fetchNextPage()
}, [lastRowIndex, rows.length, hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage])
```

(The admin table uses `products.length` in place of `rows.length`: one product per row.)

- **`lastRowIndex`**: the index of the last row the virtualizer draws right now. `-1` when nothing is drawn.
- **`rows.length - 1`**: the index of the last **loaded** row. When the two meet, you've scrolled to the end of
  what's loaded.
- **`overscan` starts loading early.** Overscan rows are drawn *before* they're on screen (2 rows ≈ 840px in the
  catalogue, 5 rows ≈ 285px in the table), so the next page is requested a little before you reach the end.
- **Why a `useEffect`?** Fetching is a side effect, and side effects don't belong in the render itself. The effect
  re-runs whenever `lastRowIndex` changes (you scrolled) or a page finishes loading. There's nothing to clean up
  (no observer), so no `return () => …`.
- **The guards** are the same as before: `hasNextPage` (no more pages → stop), `isFetchingNextPage` (one page at a
  time), `isFetchNextPageError` (a failed page shows the server's error and a **Retry** button; only Retry tries
  again, so it can't loop).
- **It works for window and box alike.** Which element scrolls only matters to the virtualizer; the effect only
  compares two numbers. With the old observer, the box needed `root: scrollRef.current`, and its sentinel had to sit
  inside the box.
- The status `div` under each list stays: spinner, error + Retry, and (catalogue) "That's all N products". It just
  has no `ref` any more.
- **The hooks sit above the early `return`s**, so `getVirtualItems()` moved up too.

Compared with the `IntersectionObserver` (LEARN-04, part 12): fewer lines, one pattern for both lists, and no
extra element to watch. The cost: it only works where the list is virtualised. A plain, non-virtual list still
needs an observer (or a button) to know when you reach the end.
