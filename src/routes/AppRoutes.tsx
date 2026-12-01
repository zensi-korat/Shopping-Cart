import { lazy } from 'react'
import { Route, Routes } from 'react-router'
import { ROUTES } from '@/constants/routes'
import { ShopLayout } from '@/layouts/ShopLayout'
import { HomePage } from '@/pages/HomePage'
import { NotFoundPage } from '@/pages/NotFoundPage'

// Loaded only when first opened. lazy() needs a default export; our pages use named ones.
const ProductPage = lazy(() => import('@/pages/ProductPage').then((m) => ({ default: m.ProductPage })))
const CartPage = lazy(() => import('@/pages/CartPage').then((m) => ({ default: m.CartPage })))
const CheckoutPage = lazy(() => import('@/pages/CheckoutPage').then((m) => ({ default: m.CheckoutPage })))
const CheckoutSuccessPage = lazy(() =>
  import('@/pages/CheckoutSuccessPage').then((m) => ({ default: m.CheckoutSuccessPage })),
)
const AdminProductsPage = lazy(() =>
  import('@/pages/admin/AdminProductsPage').then((m) => ({ default: m.AdminProductsPage })),
)
const AdminNewProductPage = lazy(() =>
  import('@/pages/admin/AdminNewProductPage').then((m) => ({ default: m.AdminNewProductPage })),
)
const AdminEditProductPage = lazy(() =>
  import('@/pages/admin/AdminEditProductPage').then((m) => ({ default: m.AdminEditProductPage })),
)

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<ShopLayout />}>
        <Route path={ROUTES.home} element={<HomePage />} />
        <Route path={ROUTES.product} element={<ProductPage />} />
        <Route path={ROUTES.cart} element={<CartPage />} />
        <Route path={ROUTES.checkout} element={<CheckoutPage />} />
        <Route path={ROUTES.checkoutSuccess} element={<CheckoutSuccessPage />} />

        <Route path={ROUTES.admin.products} element={<AdminProductsPage />} />
        <Route path={ROUTES.admin.newProduct} element={<AdminNewProductPage />} />
        <Route path={ROUTES.admin.editProduct} element={<AdminEditProductPage />} />

        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
