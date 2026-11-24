import { useParams } from 'react-router'
import { PageHeader } from '@/components/page'
import { EditProductForm } from '@/features/admin/products/components/ProductForm'

export function AdminEditProductPage() {
  const { id } = useParams()

  return (
    <>
      <PageHeader title="Edit product" />
      <EditProductForm id={Number(id)} />
    </>
  )
}
