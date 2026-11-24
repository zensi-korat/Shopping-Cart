import { Route, Routes } from 'react-router'
import { ROUTES } from '@/constants/routes'
import { ShopLayout } from '@/layouts/ShopLayout'
import { AdminEditProductPage } from '@/pages/admin/AdminEditProductPage'
import { AdminNewProductPage } from '@/pages/admin/AdminNewProductPage'
import { AdminProductsPage } from '@/pages/admin/AdminProductsPage'
import { CartPage } from '@/pages/CartPage'
import { HomePage } from '@/pages/HomePage'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { ProductPage } from '@/pages/ProductPage'

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<ShopLayout />}>
        <Route path={ROUTES.home} element={<HomePage />} />
        <Route path={ROUTES.product} element={<ProductPage />} />
        <Route path={ROUTES.cart} element={<CartPage />} />

        <Route path={ROUTES.admin.products} element={<AdminProductsPage />} />
        <Route path={ROUTES.admin.newProduct} element={<AdminNewProductPage />} />
        <Route path={ROUTES.admin.editProduct} element={<AdminEditProductPage />} />

        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
