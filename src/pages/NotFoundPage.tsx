import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { ROUTES } from '@/constants/routes'

export function NotFoundPage() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
      <p className="font-heading text-6xl font-semibold tracking-tight text-primary">404</p>
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold">Page not found</h1>
        <p className="text-sm text-muted-foreground">This page doesn't exist or has moved.</p>
      </div>
      <Button asChild>
        <Link to={ROUTES.home}>Back to products</Link>
      </Button>
    </div>
  )
}
