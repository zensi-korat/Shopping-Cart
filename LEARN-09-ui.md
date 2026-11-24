# LEARN 09: the Basket & Co. redesign (step 8c, UI only)

Files: `src/index.css` (theme), `index.html` + `public/favicon.svg` (name, tab icon), `src/layouts/ShopLayout.tsx`
(header, footer), `src/pages/HomePage.tsx`, `features/shop/products/components/ProductList.tsx` + `ProductDetails.tsx`,
`features/shop/cart/components/CartView.tsx` + `AddToCartButton.tsx`, `src/pages/CartPage.tsx`, admin pages,
`src/lib/format.ts` (`formatCategory`), `PRODUCT.md` (brand decisions).

No new React concepts and no new features: the same components and data, with a new **look**, better
**accessibility**, and the store's real **name**.

---

## 1. How we worked: Impeccable

[Impeccable](https://impeccable.style/docs/) is a design skill for AI coding tools. We installed it with
`npx impeccable install --providers=claude --project`. It added:

| Where | What |
|---|---|
| `.claude/skills/impeccable/` | the skill and its commands |
| `.claude/settings.local.json` | hooks: a design check after every edit of a UI file |
| `PRODUCT.md` | product context (`/impeccable init`): who uses the store, the brand, the rules |
| `.impeccable/critique/` | saved critiques, so later passes know what to fix |

The process was **critique, then fix, then audit**:

1. `critique` the home page. Two separate reviewers worked in isolation: a design review that scored the
   10 usability heuristics, and an automated detector with 62 "AI slop" rules. The score was **22/40**: it worked
   well but looked generic.
2. Fix the 5 priority issues (below).
3. `audit`: the detector found **0 issues** in all source files and on the live page at desktop (1440px) and
   phone (390px) widths. `npm run check` passes.

## 2. Theme tokens: one place changes every component

shadcn components never hard-code colours. They use **semantic tokens** like `bg-primary` and
`text-muted-foreground`. Those are CSS variables defined once in `src/index.css`:

```css
:root {
    --background: oklch(0.984 0.009 75);   /* warm cream */
    --foreground: oklch(0.27 0.035 45);    /* dark brown text */
    --primary: oklch(0.55 0.135 42);       /* terracotta: buttons, links, the star, focus ring */
    --secondary: oklch(0.945 0.026 68);    /* sand: image areas, welcome box, footer */
    --radius: 0.875rem;                    /* rounder corners (was 0.625rem) */
}
.dark { --background: oklch(0.205 0.016 50); /* warm espresso */ … }
```

We changed **only these values**. Every `Button`, `Card` and `Badge` picked up the new look automatically, and
`src/components/ui/` was not touched. That's the point of tokens: the brand lives in one file.

## 3. Why `oklch(L C H)`?

| Part | Meaning | Example |
|---|---|---|
| **L** lightness | 0 = black, 1 = white | `0.55`: mid-dark |
| **C** chroma | 0 = gray, higher = more colourful | `0.135`: clearly coloured, not neon |
| **H** hue | angle on the colour wheel | `42`: orange-red (terracotta) |

The old theme was all `oklch(L 0 0)`: chroma 0, so pure gray. In OKLCH, the same L **looks** equally
light across hues, so you can change the hue and keep the contrast predictable. That's harder in `#hex` or `hsl`.

## 4. Contrast (WCAG AA)

Text must stand out from its background by a minimum **contrast ratio**:

| What | Minimum |
|---|---|
| normal text | **4.5 : 1** |
| large text (24px+, or 19px bold) | 3 : 1 |
| focus rings, icons, control borders | 3 : 1 |

Every pair was checked with a small script. The tightest one is the white text on a terracotta button, at
**4.92 : 1**. Gray text on cream is 5.79. Every dark-mode pair is above 6.

## 5. Fonts

```css
@import "@fontsource-variable/fraunces/soft.css";   /* headings: a soft, rounded serif */
@import "@fontsource-variable/figtree";             /* body text: friendly and easy to read */
```

- They are **self-hosted** npm packages (no Google request at runtime), the same way Geist was loaded. Geist was
  removed: Impeccable flags it as an overused "default AI" font.
- In `@theme inline`, `--font-heading` and `--font-sans` point to them, so the classes `font-heading` and
  `font-sans` work.
- In `@layer base`, `h1, h2, h3` get the heading font, `'SOFT' 100` (Fraunces' "softness" axis, which rounds
  the letter shapes), and `text-wrap: balance` (no single word alone on the last line).
- Product names (`h3` in the cards) use `font-sans` instead, because a serif at 14px is harder to read.

## 6. Accessibility fixes

| Problem (critique) | Fix | Where |
|---|---|---|
| The focus outline was `outline-ring/50` (half-transparent gray, about 1.5:1) | `outline-ring`, now full terracotta (4.9:1) | `index.css` base layer |
| The product card link had no focus style of its own | `focus-visible:ring-3 ring-ring ring-offset-2` | `ProductList.tsx` |
| Card titles were `<div>`s, so screen-reader users had no headings to jump between | `<h3>` inside `CardTitle`; the home page has `h1` (welcome) and `h2` (All products) | `ProductList.tsx`, `HomePage.tsx` |
| The rating was read as just "2.6" | the star and number are `aria-hidden`, plus `<span className="sr-only">Rated 2.6 out of 5</span>` | product card + product page |
| "Loading more…" was silent for screen readers | `role="status"` on the sentinel: changes inside it are announced | `ProductList.tsx` |
| Small tap targets on phones | header buttons `h-10` (40px), cart quantity buttons `size="icon"` | `ShopLayout.tsx`, `CartView.tsx` |

**`focus-visible` vs `focus`:** `focus-visible` shows the ring only for keyboard users, not when you click with a
mouse. **`sr-only`** hides text visually but keeps it for screen readers.

## 7. Layout and copy changes

- **Header:** the basket icon and "Basket & Co." in the heading font. Nav: **Shop** and **Cart** (the text
  "Cart" is hidden on phones). **Admin moved to the footer** ("Store admin"), so shoppers don't land on a page
  that deletes products.
- **Footer:** the name and an honest line: *"A learning project: prices are in US dollars, and no real orders or
  payments are made."* PRODUCT.md forbids invented claims, reviews or sales numbers.
- **Home:** a welcome box with only real facts, then "All products".
- **Product card:**
  - Image on a sand background with padding.
  - Category in plain words.
  - Title on up to 2 lines (`line-clamp-2`, where it used to be cut off after one).
  - A bigger price.
  - A small zoom on hover, only when the user allows motion (`motion-safe:`).
- **Skeleton:** it now has the same shape as the real card (`pt-0`, price and rating placeholders), so nothing
  jumps when products arrive.
- **End of list:** "That's all 194 products." plus a **Back to top** button. **Next-page error:** a title,
  "Couldn't load more products.", before the server's message.
- **Product page:** a bigger image area, a 3xl price, and a 44px **Add to cart** button.
- **Cart:**
  - Controls sit **under** the product name, so the name isn't cut off on phones.
  - "Remove" is now a word, not just an icon.
  - The empty state is warmer.
  - "Order summary" is a real heading.
- **Browser details:** the tab title is `Basket & Co.`, the favicon is a terracotta basket, and text selection,
  the text cursor and checkboxes use the brand colour (`::selection`, `caret-color`, `accent-color`).

## 8. `formatCategory`: a new pure helper

```ts
// DummyJSON categories are slugs: 'womens-watches' → 'Womens watches'.
export function formatCategory(slug: string) {
  const words = slug.replaceAll('-', ' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}
```

Before, CSS `capitalize` turned `womens-watches` into "Womens-Watches". It lives in `src/lib/format.ts` because
three places use it (the card, the product page and the admin table), and it has two tests in
`src/lib/__tests__/format.test.ts`.

## Gotchas

- **Dark mode is ready but not switched on.** The `.dark` tokens exist and were checked in screenshots, but nothing
  adds the `.dark` class yet. That's the theme Context in step 10.
- **The tools now ignore Impeccable's own files.** `.prettierignore` and `.oxlintrc.json` (`ignorePatterns`) skip
  `.claude/skills/impeccable`, `.claude/agents` and `.impeccable`, because they're vendored, not our code.
- **The hooks are in `.claude/settings.local.json`**, a personal file. A teammate who wants the design checks runs
  `npx impeccable install` too.
- **Don't override component colours in pages** (`className="bg-orange-600"`). Change the token, or the next
  re-theme misses that spot.
- **Terracotta and the destructive red are close in hue** (42 vs 22). Destructive actions also carry an icon and the
  word "Delete", so meaning never depends on colour alone.

## Limits / next

- There is still **no search, category filter or sort**. Those are features, not UI, so they get their own step.
- The default order is DummyJSON's (it opens with a 2.6-star mascara).
- Re-run `/impeccable critique` on the home page to compare with the first score (22/40).
