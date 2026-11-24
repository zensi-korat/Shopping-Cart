import { PageHeader } from '@/components/page'
import { ProductForm } from '@/features/admin/products/components/ProductForm'

export function AdminNewProductPage() {
  return (
    <>
      <PageHeader title="New product" />
      <ProductForm />
    </>
  )
}
