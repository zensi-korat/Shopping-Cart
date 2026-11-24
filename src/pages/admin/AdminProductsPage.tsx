import { Plus } from 'lucide-react'
import { Link } from 'react-router'
import { PageHeader } from '@/components/page'
import { Button } from '@/components/ui/button'
import { ROUTES } from '@/constants/routes'
import { AdminProductTable } from '@/features/admin/products/components/AdminProductTable'

export function AdminProductsPage() {
  return (
    <>
      <PageHeader title="Manage products">
        <Button asChild>
          <Link to={ROUTES.admin.newProduct}>
            <Plus data-icon="inline-start" />
            New product
          </Link>
        </Button>
      </PageHeader>
      <AdminProductTable />
    </>
  )
}
