import { CircleAlert, RotateCcw } from 'lucide-react'
import type { ReactNode } from 'react'
import type { FallbackProps } from 'react-error-boundary'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { getErrorMessage } from '@/services/api'

type PageHeaderProps = Readonly<{
  title: string
  children?: ReactNode
}>

export function PageHeader({ title, children }: PageHeaderProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
      {children}
    </div>
  )
}

// Shown by the ErrorBoundary in ShopLayout when a page crashes while drawing.
export function PageError({ error, resetErrorBoundary }: Readonly<FallbackProps>) {
  return (
    <Alert variant="destructive">
      <CircleAlert />
      <AlertTitle>This page couldn't be shown</AlertTitle>
      <AlertDescription>{getErrorMessage(error)} The rest of the shop still works.</AlertDescription>
      <AlertAction>
        <Button variant="outline" size="sm" onClick={resetErrorBoundary}>
          <RotateCcw data-icon="inline-start" />
          Try again
        </Button>
      </AlertAction>
    </Alert>
  )
}
