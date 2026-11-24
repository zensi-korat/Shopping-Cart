import type { ReactNode } from 'react'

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
