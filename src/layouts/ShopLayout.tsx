import { ShoppingBasket, ShoppingCart } from 'lucide-react'
import { useEffect } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigationType } from 'react-router'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { env } from '@/config/env'
import { ROUTES } from '@/constants/routes'
import { selectCartCount } from '@/features/shop/cart/cartSlice'
import { useAppSelector } from '@/store/hooks'

export function ShopLayout() {
  const { pathname } = useLocation()
  const navigationType = useNavigationType()
  const cartCount = useAppSelector(selectCartCount)

  // A new page starts at the top. Back/forward ('POP') keeps the browser's own scroll position.
  useEffect(() => {
    if (navigationType !== 'POP') window.scrollTo(0, 0)
  }, [pathname, navigationType])

  return (
    <div className="flex min-h-svh flex-col">
      <header className="sticky top-0 z-10 border-b bg-background">
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3">
          <Link
            to={ROUTES.home}
            className="flex items-center gap-2 rounded-lg font-heading text-xl font-semibold tracking-tight"
          >
            <ShoppingBasket className="size-6 text-primary" />
            {env.appName}
          </Link>

          <nav aria-label="Main" className="flex flex-1 items-center justify-end gap-1">
            <Button variant="ghost" asChild className="h-10 px-3 aria-[current=page]:bg-accent">
              {/* `end`: "/" is only active on the home page, not on every path that starts with "/". */}
              <NavLink to={ROUTES.home} end>
                Shop
              </NavLink>
            </Button>

            <Button variant="outline" asChild className="relative h-10 px-3 aria-[current=page]:bg-accent">
              <NavLink to={ROUTES.cart} aria-label={`Cart, ${cartCount} items`}>
                <ShoppingCart data-icon="inline-start" />
                <span className="hidden sm:inline">Cart</span>
                {cartCount > 0 && (
                  <Badge className="absolute -top-2 -right-2 h-5 min-w-5 px-1 tabular-nums">{cartCount}</Badge>
                )}
              </NavLink>
            </Button>
          </nav>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 px-4 py-8">
        <Outlet />
      </main>

      <footer className="border-t bg-secondary text-secondary-foreground">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-1">
            <p className="flex items-center gap-2 font-heading text-base font-semibold">
              <ShoppingBasket className="size-5 text-primary" />
              {env.appName}
            </p>
            <p className="text-muted-foreground">
              A learning project: prices are in US dollars, and no real orders or payments are made.
            </p>
          </div>
          <Link to={ROUTES.admin.products} className="self-start underline underline-offset-4 sm:self-auto">
            Store admin
          </Link>
        </div>
      </footer>
    </div>
  )
}
