import { useState } from 'react'
import { createSearchParams, Link, type To } from 'react-router'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { CATEGORY_CHIP_LIMIT, CATEGORY_PARAM } from '@/constants/products'
import { ROUTES } from '@/constants/routes'
import { useCategories } from '@/features/shared/products/hooks/useCategories'
import { formatCategory } from '@/lib/format'
import { cn } from '@/lib/utils'
import { getErrorMessage } from '@/services/api'

type CategoryChipsProps = Readonly<{
  // The chosen category from the URL; null = every product.
  category: string | null
}>

export function CategoryChips({ category }: CategoryChipsProps) {
  const { data: categories, error, isPending, refetch } = useCategories()
  const [showAll, setShowAll] = useState(false)

  if (isPending) {
    return (
      <div className="flex flex-wrap gap-2">
        {Array.from({ length: 8 }, (_, index) => (
          <Skeleton key={index} className="h-9 w-28 rounded-full" />
        ))}
      </div>
    )
  }

  if (!categories) {
    return (
      <div role="status" className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
        <span>
          <span className="font-medium text-foreground">Couldn't load categories.</span> {getErrorMessage(error)}
        </span>
        <Button variant="outline" size="sm" onClick={() => void refetch()}>
          Retry
        </Button>
      </div>
    )
  }

  const total = categories.reduce((sum, { count }) => sum + count, 0)
  // The chosen chip always shows, even when it's past the limit (e.g. opened from a link).
  const visible = categories.filter(({ slug }, index) => showAll || index < CATEGORY_CHIP_LIMIT || slug === category)

  return (
    <nav aria-label="Categories">
      <ul className="flex flex-wrap gap-2">
        <li>
          <CategoryChip to={ROUTES.home} label="All" count={total} active={category === null} />
        </li>
        {visible.map(({ slug, count }) => (
          <li key={slug}>
            <CategoryChip
              to={{ pathname: ROUTES.home, search: createSearchParams({ [CATEGORY_PARAM]: slug }).toString() }}
              label={formatCategory(slug)}
              count={count}
              active={slug === category}
            />
          </li>
        ))}
        {categories.length > CATEGORY_CHIP_LIMIT && (
          <li>
            <Button
              variant="ghost"
              size="lg"
              className="rounded-full px-4"
              aria-expanded={showAll}
              onClick={() => setShowAll((value) => !value)}
            >
              {showAll ? 'Show fewer' : `+${categories.length - visible.length} more`}
            </Button>
          </li>
        )}
      </ul>
    </nav>
  )
}

type CategoryChipProps = Readonly<{
  to: To
  label: string
  count: number
  active: boolean
}>

function CategoryChip({ to, label, count, active }: CategoryChipProps) {
  return (
    <Button asChild variant={active ? 'default' : 'outline'} size="lg" className="rounded-full px-4">
      <Link to={to} aria-current={active ? 'page' : undefined}>
        {label}
        <span className={cn('tabular-nums', !active && 'text-muted-foreground')}>{count}</span>
      </Link>
    </Button>
  )
}
