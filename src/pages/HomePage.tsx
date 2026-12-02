import { useSearchParams } from 'react-router'
import { env } from '@/config/env'
import { CATEGORY_PARAM } from '@/constants/products'
import { AddToCartButton } from '@/features/shop/cart/components/AddToCartButton'
import { CategoryChips } from '@/features/shop/products/components/CategoryChips'
import { ProductList } from '@/features/shop/products/components/ProductList'
import { formatCategory } from '@/lib/format'

export function HomePage() {
  const [searchParams] = useSearchParams()
  const category = searchParams.get(CATEGORY_PARAM)

  return (
    <>
      <section className="flex flex-col gap-3 rounded-3xl bg-secondary px-5 py-7 text-secondary-foreground sm:px-10 sm:py-14">
        <h1 className="max-w-2xl text-3xl font-semibold tracking-tight sm:text-5xl">Welcome to {env.appName}</h1>
        <p className="max-w-xl text-base text-muted-foreground sm:text-lg">
          Beauty, fragrances, furniture, groceries and more, all in one place. Pick what you like and fill your basket.
        </p>
      </section>

      <section aria-labelledby="all-products" className="flex flex-col gap-4">
        <h2 id="all-products" className="text-2xl font-semibold tracking-tight">
          {category ? formatCategory(category) : 'All products'}
        </h2>
        <CategoryChips category={category} />
        <ProductList category={category} actions={(product) => <AddToCartButton product={product} />} />
      </section>
    </>
  )
}
